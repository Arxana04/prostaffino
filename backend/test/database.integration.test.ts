import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { localDatabaseUrl } from '../src/config.js';

type Client = pg.Client;
const prefix = 'prostaffino_';

async function asRole<T>(role: string, action: (client: Client) => Promise<T>) {
  const url = localDatabaseUrl(prefix + role).parse(process.env['DATABASE_URL_' + role.toUpperCase()]);
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 2000 });
  try {
    await client.connect();
    return await action(client);
  } finally {
    await client.end();
  }
}

async function assertRejected(client: Client, statement: string, code: string, values: unknown[] = []) {
  await client.query('SAVEPOINT before_rejected_statement');
  try {
    await expect(client.query(statement, values)).rejects.toMatchObject({ code });
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT before_rejected_statement');
    await client.query('RELEASE SAVEPOINT before_rejected_statement');
  }
}

async function insertCandidate(client: Client) {
  const result = await client.query<{id: string}>(`
    INSERT INTO recruitment.candidates (full_name, email, phone, location, experience_years, preferred_role, retention_due_at)
    VALUES ('Synthetic Applicant', 'applicant@example.test', '+910000000000', 'Test City', 2.5, 'Test Role', now() + interval '1 day')
    RETURNING id
  `);
  const candidate = result.rows[0];
  if (!candidate) throw new Error('Candidate insert returned no ID.');
  return candidate.id;
}

describe.skipIf(!process.env.DATABASE_URL_MIGRATOR)('local PostgreSQL migrations and access boundaries', () => {
  it('applies all migrations and keeps the journal and recruitment schema private', async () => {
    await asRole('migrator', async (client) => {
      const count = await client.query(`SELECT count(*)::int AS total FROM prostaffino_migrations.__drizzle_migrations`);
      const tables = await client.query(`SELECT count(*)::int AS total FROM information_schema.tables
        WHERE table_schema = 'recruitment' AND table_type = 'BASE TABLE'`);
      expect(count.rows[0]).toEqual({ total: 11 });
      expect(tables.rows[0]).toEqual({ total: 27 });
      const publicAccess = await client.query(`
        SELECT rolname, has_schema_privilege(rolname, 'recruitment', 'USAGE') AS access,
          has_table_privilege(rolname, 'recruitment.candidates', 'SELECT') AS candidates,
          has_table_privilege(rolname, 'recruitment.resume_objects', 'SELECT') AS resumes
        FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') ORDER BY rolname
      `);
      expect(publicAccess.rows).toEqual(['anon', 'authenticated', 'service_role'].map(rolname => ({
        rolname, access: false, candidates: false, resumes: false,
      })));

      const roles = await client.query(`
        SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles
        WHERE rolname IN ('prostaffino_health', 'prostaffino_intake', 'prostaffino_auth', 'prostaffino_admin',
          'prostaffino_worker', 'prostaffino_purge', 'prostaffino_audit_read', 'prostaffino_migrator')
      `);
      expect(roles.rowCount).toBe(8);
      for (const role of roles.rows) {
        expect(role).toMatchObject({ rolsuper: false, rolbypassrls: false, rolcreaterole: false, rolcreatedb: false });
      }
    });
  });

  it('limits health access to the schema readiness marker', async () => {
    await asRole('health', async (client) => {
      const { rows } = await client.query('SELECT id, version FROM recruitment.schema_metadata');
      expect(rows).toEqual([{ id: 1, version: 5 }]);
      await expect(client.query('SELECT email FROM recruitment.candidates')).rejects.toMatchObject({ code: '42501' });
      await expect(client.query('SELECT id FROM prostaffino_migrations.__drizzle_migrations')).rejects.toMatchObject({ code: '42501' });
      await expect(client.query('CREATE TABLE recruitment.disallowed (id integer)')).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('permits intake writes without candidate discovery or résumé approval', async () => {
    await asRole('intake', async (client) => {
      await client.query('BEGIN');
      try {
        const first = await insertCandidate(client);
        const second = await insertCandidate(client);
        expect(first).not.toEqual(second);
        const { rows } = await client.query<{id: string}>(`
          INSERT INTO recruitment.resume_objects (candidate_id, quarantine_key, sha256, size_bytes)
          VALUES ($1, $2, $3, 100) RETURNING id
        `, [first, randomUUID(), 'a'.repeat(64)]);
        const record = rows[0];
        if (!record) throw new Error('Résumé object insert returned no ID.');
        await client.query('INSERT INTO recruitment.resumes (candidate_id, object_id, version) VALUES ($1, $2, 1)', [first, record.id]);
        await assertRejected(client, 'SELECT email FROM recruitment.candidates', '42501');
        await assertRejected(client, `UPDATE recruitment.resume_objects SET state = 'approved' WHERE id = $1`, '42501', [record.id]);
        await assertRejected(client, `INSERT INTO recruitment.resume_objects (candidate_id, state) VALUES ($1, 'approved')`, '42501', [first]);
        await assertRejected(client, `INSERT INTO recruitment.resumes (candidate_id, object_id, version) VALUES ($1, $2, 1)`, '23503', [second, record.id]);
      } finally {
        await client.query('ROLLBACK');
      }
    });
  });

  it('enforces queue leases and one idempotency reservation per operation', async () => {
    await asRole('migrator', async (client) => {
      await client.query('BEGIN');
      try {
        await assertRejected(client, `
          INSERT INTO recruitment.background_jobs (kind, dedupe_key, state)
          VALUES ('resume_scan', 'synthetic-job', 'running')
        `, '23514');
        const params = ['b'.repeat(64), 'c'.repeat(64), randomUUID()];
        const statement = `
          INSERT INTO recruitment.submission_requests (operation, key_digest, fingerprint, state, lease_token, lease_expires_at, expires_at)
          VALUES ('candidate', $1, $2, 'reserved', $3, now() + interval '30 seconds', now() + interval '2 days')
        `;
        await client.query(statement, params);
        await assertRejected(client, statement, '23505', params);
        await assertRejected(client, `
          INSERT INTO recruitment.submission_requests (operation, key_digest, fingerprint, state, expires_at)
          VALUES ('candidate', $1, $2, 'accepted', now() + interval '1 day')
        `, '23514', ['d'.repeat(64), 'e'.repeat(64)]);
      } finally {
        await client.query('ROLLBACK');
      }
    });
  });

  it('erases expired staff session credentials without handing the worker access to session rows', async () => {
    const expired = 'e' + randomUUID().replaceAll('-', '').padStart(63, '0');
    const active = 'a' + randomUUID().replaceAll('-', '').padStart(63, '0');
    const old = 'f' + randomUUID().replaceAll('-', '').padStart(63, '0');
    await asRole('migrator', async client => {
      try {
        await client.query(`INSERT INTO recruitment.staff_sessions
          (session_identifier, stage, encrypted_provider_tokens, csrf_token_digest,
            created_at, idle_expires_at, absolute_expires_at)
          SELECT identifier, 'pre_auth', 'synthetic encrypted text', repeat('a',64),
            now() - interval '9 days', now() + lifetime, now() + lifetime
          FROM (VALUES ($1::text, interval '-5 minutes'), ($2::text, interval '5 minutes'),
            ($3::text, interval '-8 days')) AS fixtures(identifier, lifetime)`, [expired, active, old]);
        await asRole('worker', async worker => {
          await expect(worker.query('SELECT id FROM recruitment.staff_sessions')).rejects.toMatchObject({ code: '42501' });
          await worker.query('SELECT recruitment.trim_local_staff_sessions()');
        });
        const rows = await client.query(`SELECT session_identifier AS id, encrypted_provider_tokens IS NULL AS cleared,
          revoked_at IS NOT NULL AS revoked FROM recruitment.staff_sessions
          WHERE session_identifier = ANY($1::text[])`, [[expired, active, old]]);
        expect(rows.rows).toHaveLength(2);
        expect(rows.rows).toEqual(expect.arrayContaining([
          { id: expired, cleared: true, revoked: true },
          { id: active, cleared: false, revoked: false },
        ]));
      } finally {
        await client.query('DELETE FROM recruitment.staff_sessions WHERE session_identifier = ANY($1::text[])', [[expired, active, old]]);
      }
    });
    await asRole('admin', async client => {
      await expect(client.query('SELECT recruitment.trim_local_staff_sessions()')).rejects.toMatchObject({ code: '42501' });
    });
  });

  it('separates recruiter access, audit writes and audit reads', async () => {
    await asRole('admin', async (client) => {
      await client.query('BEGIN');
      try {
        await client.query(`
          INSERT INTO recruitment.audit_logs (system_actor, action, resource_type, outcome, request_id)
          VALUES ('synthetic-test', 'test.event', 'test', 'success', $1)
        `, [randomUUID()]);
        await assertRejected(client, 'SELECT quarantine_key FROM recruitment.resume_objects', '42501');
        await assertRejected(client, 'SELECT * FROM recruitment.staff_sessions', '42501');
        await assertRejected(client, 'SELECT * FROM recruitment.audit_logs', '42501');
        await assertRejected(client, 'DELETE FROM recruitment.audit_logs', '42501');
      } finally {
        await client.query('ROLLBACK');
      }
    });
    await asRole('audit_read', async (client) => {
      expect((await client.query('SELECT id FROM recruitment.audit_logs LIMIT 0')).rowCount).toBe(0);
      await expect(client.query('UPDATE recruitment.audit_logs SET action = $1', ['synthetic-change'])).rejects.toMatchObject({ code: '42501' });
    });
  });
});
