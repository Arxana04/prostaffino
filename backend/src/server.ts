import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createDatabase } from './db/connection.js';
import { readAuthConfig } from './auth/config.js';
import { readIntakeConfig } from './intake/config.js';

async function main() {
  let config;
  let authConfig;
  let intakeConfig;
  try {
    config = readConfig(process.env);
    authConfig = readAuthConfig(process.env);
    intakeConfig = readIntakeConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid local configuration.');
    process.exitCode = 1;
    return;
  }

  const database = createDatabase(config, () => app.log.warn('idle database connection failed'));
  const app = createApp({
    checkReadiness: database.checkReadiness,
    closeDatabase: database.close,
    logLevel: config.LOG_LEVEL,
    ...(authConfig ? { authConfig } : {}),
    ...(intakeConfig ? { intakeConfig } : {}),
  });

  try {
    await app.listen({ host: config.API_BIND_HOST, port: config.API_PORT });
  } catch {
    app.log.error('local API failed to start');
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
      app.log.error('local API shutdown failed');
      process.exitCode = 1;
    }
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

await main();
