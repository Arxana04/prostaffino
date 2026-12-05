import { z } from 'zod';
import { localDatabaseUrl } from '../config.js';

const intake = z.object({
  CANDIDATE_INTAKE: z.literal('local'),
  DATABASE_URL_INTAKE: localDatabaseUrl('prostaffino_intake'),
  LOCAL_CANDIDATE_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650),
});

const worker = z.object({
  APP_ENV: z.literal('local'),
  DATABASE_URL_WORKER: localDatabaseUrl('prostaffino_worker'),
});

export function readIntakeConfig(source: NodeJS.ProcessEnv) {
  if (source.CANDIDATE_INTAKE === undefined) return undefined;
  const parsed = intake.safeParse(source);
  if (!parsed.success) throw new Error('Invalid local candidate intake configuration.');
  return parsed.data;
}

export function readWorkerConfig(source: NodeJS.ProcessEnv) {
  const parsed = worker.safeParse(source);
  if (!parsed.success) throw new Error('Invalid local résumé worker configuration.');
  return parsed.data;
}

export type IntakeConfig = z.infer<typeof intake>;
export type WorkerConfig = z.infer<typeof worker>;

export const maxResumeBytes = 5_000_000;
export const maxMultipartBytes = 5_100_000;
export const noticeVersion = 'local-recruitment-v1';
export const localChallenge = 'local-candidate-application';
