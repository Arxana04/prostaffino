import multipart from '@fastify/multipart';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { z } from 'zod';
import { createIntakeRepository, identity, candidateManifest } from './repository.js';
import { maxMultipartBytes, maxResumeBytes } from './config.js';
import type { IntakeConfig } from './config.js';
import { IntakeFailure, invalidResume, spool, tooLarge, unavailable, validateResume } from './files.js';
import { resumeMediaTypes } from './resume-formats.js';
import { createIntakeStorage } from './storage.js';
import type { IntakeWriter } from './storage.js';
import { registerEnquiryIntake } from './enquiries.js';
import { registerPublicPrivacyRoutes } from '../privacy/public-routes.js';
import { registerWebsiteMetrics } from './website-metrics.js';
import { requireChallenge } from './challenge.js';
import type { ChallengeVerifier } from './challenge.js';
import { hasSameOrigin } from '../web-profile.js';
import type { WebProfile } from '../web-profile.js';

const receipt = { message: 'Your request was received.' };
const malformed = () => new IntakeFailure(400, 'INVALID_REQUEST', 'Send one application form followed by one resume.');

function parseManifest(raw: unknown) {
  let payload = raw;
  if (typeof raw === 'string') {
    try { payload = JSON.parse(raw) as unknown; } catch { throw malformed(); }
  }
  const validated = candidateManifest.safeParse(payload);
  if (!validated.success) {
    throw new IntakeFailure(422, 'INVALID_FIELDS', 'Check the required application fields and privacy acknowledgements.');
  }
  return validated.data;
}

export async function registerIntakeRoutes(api: FastifyInstance, config: IntakeConfig, web: WebProfile,
  challenge: ChallengeVerifier, resumeRoot?: string, siteKey?: string,
  putInQuarantine: IntakeWriter = createIntakeStorage(resumeRoot)) {
  const pool = new pg.Pool({ connectionString: config.DATABASE_URL_INTAKE, max: 4, connectionTimeoutMillis: 1500, statement_timeout: 3000 });
  const repository = createIntakeRepository(pool, config.LOCAL_CANDIDATE_RETENTION_DAYS);
  pool.on('error', () => api.log.warn('idle candidate intake database connection failed'));
  api.addHook('onClose', async () => { await pool.end(); });
  registerEnquiryIntake(api, pool, web, challenge);
  registerPublicPrivacyRoutes(api, pool, web, challenge);
  registerWebsiteMetrics(api, pool, web);

  await api.register(multipart, {
    limits: { fields: 1, files: 1, parts: 3, fieldSize: 8192, fieldNameSize: 32, fileSize: maxResumeBytes + 1, headerPairs: 16 },
  });
  let activeUploads = 0;

  api.get('/public/challenge', async () => ({ siteKey: siteKey ?? null }));

  api.get('/public/privacy-notice', async () => {
    try { return await repository.notice(); } catch { throw unavailable(); }
  });
  api.get('/public/talent-network-notice', async () => {
    try { return await repository.notice(true); } catch { throw unavailable(); }
  });

  api.post('/public/candidate-submissions', {
    bodyLimit: maxMultipartBytes,
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    reply.header('Connection', 'close');
    const origin = request.headers.origin;
    if (!origin || !hasSameOrigin(request, web)) {
      throw new IntakeFailure(403, 'ORIGIN_FORBIDDEN', 'Submit your application from the local website.');
    }
    const contentLength = request.headers['content-length'];
    if (!contentLength || !/^[0-9]+$/.test(contentLength) || Number(contentLength) === 0) throw malformed();
    if (Number(contentLength) > maxMultipartBytes) throw tooLarge();
    if (!request.isMultipart()) {
      throw new IntakeFailure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Submit the application with an attached PDF or DOCX.');
    }
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!key.success) throw malformed();
    if (activeUploads >= 4) throw unavailable();
    activeUploads += 1;

    const parts = request.parts();
    let reservation: Awaited<ReturnType<typeof repository.reserve>> = null;
    let file: Awaited<ReturnType<typeof spool>> | undefined;
    let objectMayExist = false;
    try {
      const first = await parts.next();
      if (first.done || first.value.type !== 'field' || first.value.fieldname !== 'manifest' || first.value.valueTruncated) throw malformed();
      const { turnstileToken, ...manifest } = parseManifest(first.value.value);
      const format = 'resumeFormat' in manifest ? manifest.resumeFormat : 'pdf';

      await requireChallenge(challenge, turnstileToken, 'application', origin);
      const requestId = identity(key.data, manifest);
      if ((await repository.receipt(requestId))?.state === 'accepted') return reply.code(202).send(receipt);
      reservation = await repository.reserve(requestId, format);
      if (!reservation) return reply.code(202).send(receipt);

      const next = await parts.next();
      if (next.done || next.value.type !== 'file' || next.value.fieldname !== 'resume') throw malformed();
      if (next.value.mimetype !== resumeMediaTypes[format] || !next.value.filename.toLowerCase().endsWith('.' + format)) {
        next.value.file.resume();
        throw new IntakeFailure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Attach a PDF or DOCX with a matching file extension.');
      }
      file = await spool(next.value.file);
      if (next.value.file.truncated || file.bytes > maxResumeBytes) throw tooLarge();
      if (!(await parts.next()).done) throw malformed();
      if (file.digest !== manifest.resumeSha256) throw invalidResume(format);
      await validateResume(file.path, file.bytes, format);
      objectMayExist = true;
      if (await putInQuarantine(reservation.objectKey, file.path, file.bytes) !== 'stored') throw unavailable();
      await repository.accept(reservation, manifest, file.bytes);
      return reply.code(202).send(receipt);
    } catch (error) {
      if (reservation) {
        await repository.release(reservation, objectMayExist).catch(() => request.log.warn('intake reservation reconciliation deferred'));
      }
      if (error instanceof IntakeFailure) throw error;
      if (error instanceof api.multipartErrors.RequestFileTooLargeError) throw tooLarge();
      if (error instanceof api.multipartErrors.FilesLimitError || error instanceof api.multipartErrors.FieldsLimitError
        || error instanceof api.multipartErrors.PartsLimitError || error instanceof api.multipartErrors.PrototypeViolationError) throw malformed();
      request.log.warn('candidate application dependency failed');
      throw unavailable();
    } finally {
      activeUploads -= 1;
      await file?.cleanup().catch(() => request.log.warn('upload spool cleanup deferred'));
    }
  });
}
