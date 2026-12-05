import { setTimeout } from 'node:timers/promises';
import pg from 'pg';
import { readWorkerConfig } from './config.js';
import { createResumeStorage } from './storage.js';
import { createResumeWorker } from './worker.js';

function message(level: string, event: string) {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event }));
}

async function run() {
  const config = readWorkerConfig(process.env);
  const storage = createResumeStorage();
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL_WORKER, application_name: 'prostaffino-resume-worker',
    max: 3, connectionTimeoutMillis: 1800, statement_timeout: 5000,
  });
  pool.on('error', () => message('warn', 'idle worker database error'));
  const worker = createResumeWorker(pool, storage);
  const stop = new AbortController();
  process.once('SIGTERM', () => stop.abort());
  process.once('SIGINT', () => stop.abort());
  message('info', 'local resume worker started');
  let nextSweep = 0;
  try {
    while (!stop.signal.aborted) {
      try {
        const result = await worker.runOnce();
        if (result === 'retry' || result === 'dead') message('warn', 'resume job ' + result);
        if (Date.now() >= nextSweep) {
          nextSweep = Date.now() + 60_000;
          await worker.reconcile().catch(() => message('warn', 'resume reconciliation unavailable'));
        }
      } catch {
        message('warn', 'resume queue unavailable');
      }
      await setTimeout(750, undefined, { signal: stop.signal }).catch(() => {});
    }
  } finally {
    await pool.end();
  }
}

await run().catch(() => {
  message('error', 'local resume worker could not start');
  process.exitCode = 1;
});
