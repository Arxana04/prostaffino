import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { expect } from 'vitest';

export async function verifyStoragePolicies(connectionString: string) {
  const db = new pg.Client({ connectionString });
  const [intake, download, worker, other] = Array.from({ length: 4 }, randomUUID) as [string, string, string, string];
  const key = randomUUID() + '.pdf';
  const binaries = process.env.PG_BIN ?? execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  await db.connect();
  try {
    await db.query(`CREATE SCHEMA storage; CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog AS
        $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      CREATE TABLE storage.objects (bucket_id text REFERENCES storage.buckets(id), name text, PRIMARY KEY (bucket_id, name));
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage, auth TO anon, authenticated;
      GRANT ALL ON storage.objects TO anon, authenticated;
      CREATE POLICY unrelated_broad_policy ON storage.objects FOR ALL TO PUBLIC USING (true) WITH CHECK (true);`);
    await db.query('INSERT INTO auth.users SELECT unnest($1::uuid[])', [[intake, download, worker, other]]);
    const script = fileURLToPath(new URL('../../supabase/storage-policies.sql', import.meta.url));
    const apply = () => execFileSync(join(binaries, 'psql'), ['-Xq', connectionString, '-f', script,
      '-v', `intake_uid=${intake}`, '-v', `download_uid=${download}`, '-v', `worker_uid=${worker}`], { timeout: 10_000, stdio: 'pipe' });
    apply();
    apply();
    expect((await db.query('SELECT public, file_size_limit::int AS cap FROM storage.buckets')).rows)
      .toEqual(Array.from({ length: 2 }, () => ({ public: false, cap: 5000000 })));

    async function withIdentity(actor: string | null, action: () => Promise<void>) {
      await db.query('BEGIN');
      try {
        await db.query(actor ? 'SET LOCAL ROLE authenticated' : 'SET LOCAL ROLE anon');
        await db.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [actor ?? '']);
        await action();
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
    }
    const insert = (bucket: string) => db.query('INSERT INTO storage.objects VALUES ($1,$2)', [bucket, key]);
    const visible = async () => (await db.query('SELECT bucket_id FROM storage.objects ORDER BY bucket_id')).rows;
    await withIdentity(intake, async () => { await insert('resume-quarantine'); expect(await visible()).toEqual([]); });
    await expect(withIdentity(intake, async () => { await insert('resume-approved'); })).rejects.toMatchObject({ code: '42501' });
    await withIdentity(worker, async () => {
      expect(await visible()).toEqual([{ bucket_id: 'resume-quarantine' }]);
      await insert('resume-approved');
      expect(await visible()).toHaveLength(2);
      expect((await db.query('UPDATE storage.objects SET name = $1', [randomUUID() + '.pdf'])).rowCount).toBe(0);
    });
    await withIdentity(download, async () => {
      expect(await visible()).toEqual([{ bucket_id: 'resume-approved' }]);
      expect((await db.query('DELETE FROM storage.objects')).rowCount).toBe(0);
    });
    for (const actor of [null, other]) await withIdentity(actor, async () => { expect(await visible()).toEqual([]); });
    await withIdentity(worker, async () => { expect((await db.query('DELETE FROM storage.objects')).rowCount).toBe(2); });
  } finally { await db.end(); }
}
