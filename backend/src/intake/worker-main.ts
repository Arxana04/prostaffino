import { setTimeout } from 'node:timers/promises';
import pg from 'pg';
import { readMaintenanceConfig, readWorkerConfig } from './config.js';
import { createResumeStorage } from './storage.js';
import { createR2Worker, readR2Config } from './r2.js';
import { createSupabaseWorker, readSupabaseStorageConfig } from './supabase-storage.js';
import { createResumeWorker } from './worker.js';
import { createResumeExtractionWorker } from './extraction.js';
import { createEnquiryMailer, createEnquiryNotifier } from './enquiry-notifications.js';
import { createMaintenance, readStorageCapacity } from '../privacy/maintenance.js';
import { readMail } from '../mail.js';
import { stagingLoopback, stagingWeb } from '../web-profile.js';

function message(level: string, event: string) {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event }));
}

async function run() {
  const loopback = process.argv.includes('--staging-loopback');
  const config = readWorkerConfig(process.env);
  if (loopback && config.APP_ENV !== 'staging') throw new Error('The loopback rehearsal requires the staging profile.');
  const maintenanceConfig = readMaintenanceConfig(process.env);
  const useSupabase = process.env.RESUME_STORAGE === 'supabase';
  const mail = loopback ? undefined : readMail(process.env);
  const storageCapacity = readStorageCapacity(process.env);
  const origin = loopback ? stagingLoopback.origins[0] :
    config.APP_ENV === 'staging' ? stagingWeb(process.env.PUBLIC_ORIGIN).origins[0] : undefined;
  if (config.APP_ENV === 'staging' && (!maintenanceConfig || !useSupabase ||
      process.env.SUPABASE_STORAGE_ORIGIN !== `https://${process.env.SUPABASE_PROJECT_REF}.supabase.co`)) {
    throw new Error('Staging requires the privacy and Supabase Storage workers.');
  }
  const remoteConfig = useSupabase ? undefined : readR2Config(process.env, 'worker');
  const remote = remoteConfig && createR2Worker(remoteConfig);
  const storage = useSupabase ? createSupabaseWorker(readSupabaseStorageConfig(process.env, 'worker'))
    : remote ?? createResumeStorage();
  const pool = new pg.Pool({
    connectionString: config.DATABASE_URL_WORKER, application_name: 'prostaffino-resume-worker',
    max: 3, idleTimeoutMillis: 60_000, connectionTimeoutMillis: 6000, statement_timeout: 8000,
  });
  pool.on('error', () => message('warn', 'idle worker database error'));
  const worker = createResumeWorker(pool, storage);
  const extraction = createResumeExtractionWorker(pool, storage);
  const notifier = createEnquiryNotifier(pool, createEnquiryMailer(origin, mail));
  const purgePool = maintenanceConfig ? new pg.Pool({ connectionString: maintenanceConfig.DATABASE_URL_PURGE,
    max: 1, idleTimeoutMillis: 60_000, connectionTimeoutMillis: 6000, statement_timeout: 8000,
    application_name: 'prostaffino-retention' }) : undefined;
  purgePool?.on('error', () => message('warn', 'idle retention database error'));
  const maintenance = maintenanceConfig && purgePool
    ? createMaintenance(pool, purgePool, storage, maintenanceConfig.LOCAL_PRIVACY_MAIL_KEY, origin, mail, storageCapacity) : undefined;
  const stop = new AbortController();
  process.once('SIGTERM', () => stop.abort());
  process.once('SIGINT', () => stop.abort());
  message('info', 'resume worker started');
  let nextSweep = 0;
  let nextMaintenance = 0;
  let nextObservation = 0;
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
      try {
        const result = await extraction.runOnce();
        if (result === 'pending' || result === 'dead' || result === 'lease_expired') message('warn', 'résumé extraction ' + result);
      } catch {
        message('warn', 'résumé extraction queue unavailable');
      }
      try {
        const result = await notifier.runOnce();
        if (result === 'pending' || result === 'dead' || result === 'lease_expired') {
          message('warn', 'enquiry notification ' + result);
        }
      } catch {
        message('warn', 'enquiry notification queue unavailable');
      }
      if (maintenance) {
        if (Date.now() >= nextMaintenance) {
          try {
            await maintenance.enforceRetention();
            nextMaintenance = Date.now() + 30_000;
          } catch {
            nextMaintenance = Date.now() + 5000;
            message('warn', 'retention sweep temporarily unavailable');
          }
        }
        if (Date.now() >= nextObservation) {
          nextObservation = Date.now() + 45_000;
          try {
            await maintenance.observe();
          } catch {
            message('warn', 'operational checks temporarily unavailable');
          }
        }
        try {
          const result = await maintenance.runOnce();
          if (result === 'pending' || result === 'dead' || result === 'lease_expired') {
            message('warn', 'local maintenance job ' + result);
          }
        } catch {
          message('warn', 'local maintenance temporarily unavailable');
        }
      }
      await setTimeout(750, undefined, { signal: stop.signal }).catch(() => {});
    }
  } finally {
    remote?.destroy();
    await Promise.all([pool.end(), purgePool?.end()]);
  }
}

await run().catch(() => {
  message('error', 'local resume worker could not start');
  process.exitCode = 1;
});
