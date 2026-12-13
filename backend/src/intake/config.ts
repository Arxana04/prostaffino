import { z } from 'zod';
import { databaseUrl, localDatabaseUrl } from '../config.js';

const intake = z.object({
  CANDIDATE_INTAKE: z.enum(['local', 'staging']),
  DATABASE_URL_INTAKE: localDatabaseUrl('prostaffino_intake'),
  LOCAL_CANDIDATE_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650),
});

const worker = z.object({
  APP_ENV: z.enum(['local', 'staging']),
  DATABASE_URL_WORKER: localDatabaseUrl('prostaffino_worker'),
});
const maintenance = z.object({
  DATABASE_URL_PURGE: localDatabaseUrl('prostaffino_purge'),
  LOCAL_PRIVACY_MAIL_KEY: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export function readIntakeConfig(source: NodeJS.ProcessEnv) {
  if (source.CANDIDATE_INTAKE === undefined) return undefined;
  const parsed = intake.extend({ DATABASE_URL_INTAKE: databaseUrl('prostaffino_intake', source) }).safeParse(source);
  if (!parsed.success || parsed.data.CANDIDATE_INTAKE !== (source.APP_ENV ?? 'local')) throw new Error('Invalid candidate intake configuration.');
  return parsed.data;
}

export function readWorkerConfig(source: NodeJS.ProcessEnv) {
  const parsed = worker.extend({ DATABASE_URL_WORKER: databaseUrl('prostaffino_worker', source) }).safeParse(source);
  if (!parsed.success) throw new Error('Invalid résumé worker configuration.');
  return parsed.data;
}

export function readMaintenanceConfig(source: NodeJS.ProcessEnv) {
  if (!source.DATABASE_URL_PURGE && !source.LOCAL_PRIVACY_MAIL_KEY) return undefined;
  const parsed = maintenance.extend({ DATABASE_URL_PURGE: databaseUrl('prostaffino_purge', source) }).safeParse(source);
  if (!parsed.success) throw new Error('Invalid maintenance configuration.');
  return parsed.data;
}

export type IntakeConfig = z.infer<typeof intake>;
export type WorkerConfig = z.infer<typeof worker>;

export const maxResumeBytes = 5_000_000;
export const maxMultipartBytes = 5_100_000;
export const noticeVersion = 'local-recruitment-v1';
