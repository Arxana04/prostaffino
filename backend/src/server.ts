import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createDatabase } from './db/connection.js';
import { readAuthConfig } from './auth/config.js';
import { readIntakeConfig } from './intake/config.js';
import { turnstileConfig } from './intake/challenge.js';
import { createR2Download, createR2Intake, readR2Config } from './intake/r2.js';
import { createSupabaseDownload, createSupabaseIntake, readSupabaseStorageConfig } from './intake/supabase-storage.js';
import { localHttp, stagingLoopback, stagingWeb } from './web-profile.js';
import { readMail } from './mail.js';

async function main() {
  const loopback = process.argv.includes('--staging-loopback');
  let config;
  let authConfig;
  let intakeConfig;
  let widget;
  let r2Intake;
  let r2Download;
  let supabaseIntake;
  let supabaseDownload;
  let web;
  let mail;
  try {
    config = readConfig(process.env);
    if (loopback && config.APP_ENV !== 'staging') throw new Error('The loopback rehearsal requires the staging profile.');
    web = loopback ? stagingLoopback : config.APP_ENV === 'staging' ? stagingWeb(process.env.PUBLIC_ORIGIN) : localHttp;
    authConfig = readAuthConfig(process.env);
    intakeConfig = readIntakeConfig(process.env);
    widget = intakeConfig && turnstileConfig(process.env);
    mail = loopback ? undefined : readMail(process.env);
    const useSupabase = process.env.RESUME_STORAGE === 'supabase';
    const requiredChallenge = loopback ? 'turnstile-test' : 'turnstile';
    if (config.APP_ENV === 'staging' && (!authConfig || !intakeConfig || process.env.PUBLIC_CHALLENGE !== requiredChallenge ||
        !widget || !useSupabase || process.env.SUPABASE_STORAGE_ORIGIN !== `https://${process.env.SUPABASE_PROJECT_REF}.supabase.co`)) {
      throw new Error(`Staging requires staff Auth, intake, ${requiredChallenge}, and matching private Supabase Storage.`);
    }
    if (useSupabase) {
      supabaseIntake = intakeConfig && readSupabaseStorageConfig(process.env, 'intake');
      supabaseDownload = authConfig && readSupabaseStorageConfig(process.env, 'download');
      if (supabaseIntake && supabaseDownload && supabaseIntake.email.toLowerCase() === supabaseDownload.email.toLowerCase()) {
        throw new Error('Storage intake and download require separate identities.');
      }
    } else {
      r2Intake = intakeConfig && readR2Config(process.env, 'intake');
      r2Download = authConfig && readR2Config(process.env, 'download');
    }
    if (r2Intake && r2Download && r2Intake.credentials.accessKeyId === r2Download.credentials.accessKeyId) {
      throw new Error('R2 intake and download require separate credentials.');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid configuration.');
    process.exitCode = 1;
    return;
  }

  const database = createDatabase(config, () => app.log.warn('idle database connection failed'));
  const r2UploadClient = r2Intake && createR2Intake(r2Intake);
  const r2DownloadClient = r2Download && createR2Download(r2Download);
  const upload = supabaseIntake ? createSupabaseIntake(supabaseIntake) : r2UploadClient;
  const download = supabaseDownload ? createSupabaseDownload(supabaseDownload) : r2DownloadClient;
  const app = createApp({
    checkReadiness: database.checkReadiness,
    closeDatabase: async () => {
      r2UploadClient?.destroy();
      r2DownloadClient?.destroy();
      await database.close();
    },
    logLevel: config.LOG_LEVEL,
    web,
    ...(mail ? { mail } : {}),
    ...(authConfig ? { authConfig } : {}),
    ...(intakeConfig ? { intakeConfig } : {}),
    ...(widget ? { challenge: widget.verify, challengeSiteKey: widget.siteKey } : {}),
    ...(upload ? { putInQuarantine: upload.put } : {}),
    ...(download ? { openResume: download.open } : {}),
  });

  try {
    await app.listen({ host: config.API_BIND_HOST, port: config.API_PORT });
  } catch {
    app.log.error('API failed to start');
    await app.close();
    process.exitCode = 1;
    return;
  }

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    try {
      await app.close();
    } catch {
      app.log.error('API shutdown failed');
      process.exitCode = 1;
    }
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

await main();
