import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { approved, createResumeStorage } from '../dist/intake/storage.js';
import { createMaintenance } from '../dist/privacy/maintenance.js';

process.umask(0o077);
const binaries = process.env.PG_BIN ?? execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
const root = mkdtempSync(join(tmpdir(), 'ps-restore-'));
const data = join(root, 'data');
const archive = join(root, 'synthetic.pg');
const encryptedArchive = join(root, 'synthetic.pg.enc');
const encryptionKey = randomBytes(32);
const socket = join(root, 'socket');
const migrator = 'prostaffino_migrator';
const source = 'prostaffino';
const target = 'prostaffino_restored';
const migrationsFolder = fileURLToPath(new URL('../drizzle/', import.meta.url));
const runtimeRoles = ['health', 'intake', 'auth', 'admin', 'worker', 'purge', 'audit_read'];
let started = false;

function run(tool, args) {
  return execFileSync(join(binaries, tool), args, { encoding: 'utf8', timeout: 60_000 });
}

async function useDatabase(database, user, callback) {
  const client = new pg.Client({ host: socket, port: 5432, database, user,
    connectionTimeoutMillis: 4000, statement_timeout: 15000 });
  await client.connect();
  try { return await callback(client); } finally { await client.end(); }
}

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function seal(bytes, context) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, nonce, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]);
}

function unseal(envelope, context) {
  if (envelope.length < 28) throw new Error('The synthetic backup envelope is incomplete.');
  const cipher = createDecipheriv('aes-256-gcm', encryptionKey, envelope.subarray(0, 12), { authTagLength: 16 });
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(envelope.subarray(12, 28));
  return Buffer.concat([cipher.update(envelope.subarray(28)), cipher.final()]);
}

try {
  mkdirSync(socket, { mode: 0o700 });
  run('initdb', ['-D', data, '-U', 'drill_bootstrap', '-A', 'trust', '--encoding=UTF8', '--locale=C']);
  run('pg_ctl', ['-D', data, '-l', join(root, 'postgres.log'), '-w', 'start', '-o',
    "-c listen_addresses='' -c unix_socket_directories='" + socket + "' -c unix_socket_permissions=0700"]);
  started = true;

  await useDatabase('postgres', 'drill_bootstrap', async client => {
    await client.query('CREATE ROLE prostaffino_migrator LOGIN');
    for (const role of runtimeRoles) await client.query('CREATE ROLE prostaffino_' + role + ' LOGIN');
    await client.query('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS');
    for (const name of [source, target]) {
      await client.query('CREATE DATABASE ' + name + ' OWNER ' + migrator);
      await client.query('REVOKE ALL ON DATABASE ' + name + ' FROM PUBLIC');
      if (name === target) {
        await client.query('GRANT CONNECT ON DATABASE ' + target + ' TO prostaffino_worker, prostaffino_purge');
        await client.query("ALTER DATABASE " + target + " SET timezone TO 'UTC'");
      }
    }
  });

  const privateBackup = join(root, 'private-backup');
  const restoredObjects = join(root, 'restored-objects');
  const restoredApproved = join(restoredObjects, approved);
  mkdirSync(privateBackup, { mode: 0o700 });
  mkdirSync(restoredObjects, { mode: 0o700 });
  mkdirSync(restoredApproved, { mode: 0o700 });

  const fixtures = await useDatabase(source, migrator, async client => {
    await migrate(drizzle(client), { migrationsFolder, migrationsSchema: 'prostaffino_migrations' });
    const records = [];
    for (const name of ['retained', 'deleted-later']) {
      const bytes = Buffer.from('Synthetic private attachment for ' + name + '\n');
      const key = randomUUID() + '.pdf';
      writeFileSync(join(privateBackup, key + '.enc'), seal(bytes, key), { mode: 0o600 });
      const { rows: [candidate] } = await client.query(`INSERT INTO recruitment.candidates
        (full_name,email,phone,location,experience_years,preferred_role,retention_due_at)
        VALUES ('Synthetic Restore Applicant',$1,'+910000000000','Test City',1,'Test Role',now() + interval '1 day') RETURNING id`,
      [name + '@example.test']);
      const { rows: [object] } = await client.query(`INSERT INTO recruitment.resume_objects
        (candidate_id,approved_key,sha256,size_bytes,state,verdict_at,scan_version)
        VALUES ($1,$2,$3,$4,'approved',now(),'synthetic-fixture') RETURNING id`, [candidate.id, key, digest(bytes), bytes.length]);
      await client.query('INSERT INTO recruitment.resumes (candidate_id,object_id,version) VALUES ($1,$2,1)', [candidate.id, object.id]);
      await client.query(`INSERT INTO recruitment.resume_extractions (object_id,source_sha256,parser_version,state,skills)
        VALUES ($1,$2,'synthetic-fixture','indexed',ARRAY['postgresql'])`, [object.id, digest(bytes)]);
      records.push({ id: candidate.id, key, bytes, objectId: object.id });
    }
    return records;
  });

  run('pg_dump', ['-h', socket, '-U', migrator, '-Fc', '-f', archive, source]);
  writeFileSync(encryptedArchive, seal(readFileSync(archive), 'postgres-archive'), { mode: 0o600 });
  rmSync(archive);
  const encrypted = readFileSync(encryptedArchive);
  assert.throws(() => unseal(encrypted.subarray(0, -1), 'postgres-archive'));
  assert.throws(() => unseal(encrypted, 'different-backup-object'));

  const [retained, removed] = fixtures;
  const ledger = await useDatabase(source, migrator, async client => {
    const { rows } = await client.query(`INSERT INTO recruitment.deletion_markers (candidate_id,purged_at,retain_until)
      VALUES ($1,now(),now() + interval '90 days') RETURNING candidate_id,purged_at,retain_until`, [removed.id]);
    return seal(Buffer.from(JSON.stringify(rows)), 'latest-deletion-markers');
  });
  const ledgerPath = join(privateBackup, 'latest-deletion-markers.enc');
  writeFileSync(ledgerPath, ledger, { mode: 0o600 });

  writeFileSync(archive, unseal(encrypted, 'postgres-archive'), { mode: 0o600 });
  run('pg_restore', ['-h', socket, '-U', 'drill_bootstrap', '-d', target, '--exit-on-error', '--single-transaction', archive]);
  rmSync(archive);
  for (const { key } of fixtures) {
    const bytes = unseal(readFileSync(join(privateBackup, key + '.enc')), key);
    writeFileSync(join(restoredApproved, key), bytes, { mode: 0o600 });
  }
  const journal = JSON.parse(readFileSync(join(migrationsFolder, 'meta', '_journal.json'), 'utf8'));
  await useDatabase(target, migrator, async client => {
    const { rows: [history] } = await client.query('SELECT count(*)::int AS count FROM prostaffino_migrations.__drizzle_migrations');
    assert.equal(history.count, journal.entries.length);
    for (const { id, key } of fixtures) {
      const { rows: [record] } = await client.query(`SELECT o.approved_key,o.sha256,o.size_bytes
        FROM recruitment.resumes r JOIN recruitment.resume_objects o ON o.id=r.object_id
        WHERE r.candidate_id=$1 AND o.state='approved'`, [id]);
      assert.equal(record.approved_key, key);
      const restored = readFileSync(join(restoredApproved, key));
      assert.equal(record.sha256, digest(restored));
      assert.equal(Number(record.size_bytes), restored.length);
    }
    const { rows: [privileges] } = await client.query(`SELECT
      has_schema_privilege('anon','recruitment','USAGE') AS anonymous_access,
      has_table_privilege('prostaffino_health','recruitment.candidates','SELECT') AS health_discovery`);
    assert.deepEqual(privileges, { anonymous_access: false, health_discovery: false });
  });
  const latest = JSON.parse(unseal(readFileSync(ledgerPath), 'latest-deletion-markers').toString('utf8'));
  await useDatabase(target, migrator, async client => {
    await client.query('BEGIN');
    try {
      for (const marker of latest) {
        await client.query(`INSERT INTO recruitment.deletion_markers (candidate_id,purged_at,retain_until)
          VALUES ($1,$2,$3) ON CONFLICT (candidate_id) DO UPDATE
          SET purged_at=greatest(recruitment.deletion_markers.purged_at,excluded.purged_at),
            retain_until=greatest(recruitment.deletion_markers.retain_until,excluded.retain_until)`,
        [marker.candidate_id, marker.purged_at, marker.retain_until]);
        const queued = await client.query(`UPDATE recruitment.candidates SET state='purging'
          WHERE id=$1 AND (hold_until IS NULL OR hold_until<=now())`, [marker.candidate_id]);
        if (queued.rowCount) {
          await client.query(`INSERT INTO recruitment.background_jobs (kind,payload,dedupe_key)
            VALUES ('candidate_purge',jsonb_build_object('candidateId',$1::uuid),$1::uuid::text) ON CONFLICT DO NOTHING`,
          [marker.candidate_id]);
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  });
  const worker = new pg.Pool({ host: socket, database: target, user: 'prostaffino_worker' });
  const purge = new pg.Pool({ host: socket, database: target, user: 'prostaffino_purge' });
  try {
    const maintenance = createMaintenance(worker, purge, createResumeStorage(restoredObjects), randomBytes(32).toString('base64url'));
    assert.equal(await maintenance.runOnce(), 'succeeded');
  } finally {
    await Promise.all([worker.end(), purge.end()]);
  }
  await useDatabase(target, migrator, async client => {
    assert.equal((await client.query('SELECT id FROM recruitment.candidates WHERE id=$1', [removed.id])).rowCount, 0);
    assert.equal((await client.query('SELECT id FROM recruitment.resumes WHERE candidate_id=$1', [removed.id])).rowCount, 0);
    assert.equal((await client.query('SELECT candidate_id FROM recruitment.deletion_markers WHERE candidate_id=$1', [removed.id])).rowCount, 1);
    assert.equal((await client.query('SELECT id FROM recruitment.candidates WHERE id=$1', [retained.id])).rowCount, 1);
    assert.equal((await client.query('SELECT object_id FROM recruitment.resume_extractions WHERE object_id=$1', [removed.objectId])).rowCount, 0);
    assert.equal((await client.query('SELECT object_id FROM recruitment.resume_extractions WHERE object_id=$1', [retained.objectId])).rowCount, 1);
  });
  assert.throws(() => readFileSync(join(restoredApproved, removed.key)), { code: 'ENOENT' });
  assert.deepEqual(readFileSync(join(restoredApproved, retained.key)), retained.bytes);
  console.log('Encrypted PostgreSQL and attachment recovery passed. Migration history, checksums, grants and post-backup deletion replay verified.');
} finally {
  if (started) run('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  rmSync(root, { recursive: true, force: true });
}
