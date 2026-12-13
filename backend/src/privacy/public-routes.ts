import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { withTransaction } from '../db/transaction.js';
import { privacyKind } from '../db/schema.js';
import { IntakeFailure } from '../intake/files.js';
import { requireChallenge } from '../intake/challenge.js';
import type { ChallengeVerifier } from '../intake/challenge.js';
import { hasSameOrigin } from '../web-profile.js';
import type { WebProfile } from '../web-profile.js';

const accepted = { message: 'Your request was received.' };
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const privacyInput = z.strictObject({
  type: z.enum(privacyKind.enumValues),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  turnstileToken: z.string().min(1).max(2048),
});
const proofInput = z.strictObject({ proofToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const unavailable = () => new IntakeFailure(503, 'UNAVAILABLE', 'The privacy service is temporarily unavailable.');

async function jsonOnly(request: FastifyRequest, web: WebProfile) {
  if (!hasSameOrigin(request, web)) {
    throw new IntakeFailure(403, 'ORIGIN_FORBIDDEN', 'Submit your request from the local website.');
  }
  if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new IntakeFailure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Submit the request as JSON.');
  }
}

export function registerPublicPrivacyRoutes(api: FastifyInstance, pool: pg.Pool, web: WebProfile, challenge: ChallengeVerifier) {
  const onRequest = (request: FastifyRequest) => jsonOnly(request, web);
  api.post('/public/privacy-requests', {
    bodyLimit: 4096, onRequest, config: { rateLimit: { max: 12, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!key.success) throw new IntakeFailure(400, 'INVALID_REQUEST', 'The privacy request is invalid.');
    const input = privacyInput.safeParse(request.body);
    if (!input.success) throw new IntakeFailure(422, 'INVALID_FIELDS', 'Check the privacy request fields.');
    const { email, type, turnstileToken } = input.data;
    await requireChallenge(challenge, turnstileToken, 'privacy', request.headers.origin!);
    const keyHash = digest(key.data.toLowerCase());
    const fingerprint = digest(JSON.stringify([keyHash, type, email]));

    try {
      await withTransaction(pool, async db => {
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 472916))', ['privacy:' + keyHash]);
        const receipt = await db.query<{ fingerprint: string }>(`SELECT fingerprint FROM recruitment.submission_requests
          WHERE operation='privacy' AND key_digest=$1`, [keyHash]);
        if (receipt.rows[0]) {
          if (receipt.rows[0].fingerprint === fingerprint) return;
          throw new IntakeFailure(409, 'IDEMPOTENCY_CONFLICT', 'This retry uses different privacy request details.');
        }
        const created = await db.query<{ id: string }>('SELECT recruitment.start_local_privacy_case($1,$2) AS id', [email, type]);
        await db.query(`INSERT INTO recruitment.submission_requests
          (operation, key_digest, fingerprint, state, privacy_request_id, expires_at)
          VALUES ('privacy',$1,$2,'accepted',$3,now() + interval '48 hours')`, [keyHash, fingerprint, created.rows[0]!.id]);
      });
    } catch (error) {
      if (error instanceof IntakeFailure) throw error;
      request.log.warn('privacy intake unavailable');
      throw unavailable();
    }
    return reply.code(202).send(accepted);
  });

  api.post('/public/privacy-requests/verify', {
    bodyLimit: 2048, onRequest, config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const proof = proofInput.safeParse(request.body);
    if (!proof.success) throw new IntakeFailure(400, 'INVALID_REQUEST', 'The verification request is invalid.');
    try {
      await withTransaction(pool, async db => {
        const result = await db.query<{ id: string | null }>('SELECT recruitment.redeem_local_privacy_proof($1) AS id',
          [digest(proof.data.proofToken)]);
        const caseId = result.rows[0]?.id;
        if (caseId) {
          await db.query(`INSERT INTO recruitment.audit_logs
            (system_actor, action, resource_type, resource_id, request_id, outcome)
            VALUES ('privacy-intake', 'privacy.mailbox_verified', 'privacy', $1, $2, 'success')`, [caseId, request.id]);
        }
      });
    } catch {
      request.log.warn('privacy verification unavailable');
      throw unavailable();
    }
    return reply.code(202).send(accepted);
  });
}
