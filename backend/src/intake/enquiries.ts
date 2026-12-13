import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { withTransaction } from '../db/transaction.js';
import { IntakeFailure } from './files.js';
import { requireChallenge } from './challenge.js';
import type { ChallengeVerifier } from './challenge.js';
import { hasSameOrigin } from '../web-profile.js';
import type { WebProfile } from '../web-profile.js';
import { enquiryNotice, hiringBrief, summarizeBrief } from './hiring-brief.js';

const contact = z.strictObject({
  companyName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  businessEmail: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  phone: z.string().trim().regex(/^\+[1-9][0-9]{6,14}$/),
  turnstileToken: z.string().min(1).max(2048),
});
const enquiryInput = z.union([
  contact.extend({
    estimatedHiringVolume: z.number().int().min(1).max(10000),
    requirementDetails: z.string().trim().min(10).max(4000),
  }),
  contact.extend({
    brief: hiringBrief,
    noticeVersion: z.string().max(50),
    privacyAcknowledged: z.literal(true),
  }),
]);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

export function registerEnquiryIntake(api: FastifyInstance, pool: pg.Pool, web: WebProfile, challenge: ChallengeVerifier) {
  api.get('/public/corporate-enquiry-notice', async () => enquiryNotice);
  api.post('/public/corporate-enquiries', {
    bodyLimit: 16_384,
    config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
    onRequest: async request => {
      if (!hasSameOrigin(request, web)) {
        throw new IntakeFailure(403, 'ORIGIN_FORBIDDEN', 'Submit your enquiry from the ProStaffino website.');
      }
      if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
        throw new IntakeFailure(415, 'UNSUPPORTED_MEDIA_TYPE', 'Submit the enquiry as JSON.');
      }
    },
  }, async (request, reply) => {
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!key.success) throw new IntakeFailure(400, 'INVALID_REQUEST', 'The enquiry request is invalid.');
    const parsed = enquiryInput.safeParse(request.body);
    if (!parsed.success) throw new IntakeFailure(422, 'INVALID_FIELDS', 'Check the required enquiry fields.');
    const { turnstileToken, ...input } = parsed.data;
    const brief = 'brief' in input ? input.brief : null;
    if (web.behindLocalProxy && !brief) throw new IntakeFailure(422, 'INVALID_FIELDS', 'Use the current enquiry form.');
    if ('noticeVersion' in input && input.noticeVersion !== enquiryNotice.version) {
      throw new IntakeFailure(409, 'NOTICE_CHANGED', 'Reload the page to review the current privacy notice.');
    }
    await requireChallenge(challenge, turnstileToken, 'enquiry', request.headers.origin!);
    const keyDigest = digest(key.data.toLowerCase());
    const values = [input.companyName, input.contactName, input.businessEmail, input.phone,
      'brief' in input ? input.brief.roles.reduce((total, role) => total + role.headcount, 0) : input.estimatedHiringVolume,
      'brief' in input ? summarizeBrief(input.brief) : input.requirementDetails] as const;
    const fingerprint = digest(JSON.stringify(brief ? [...values, brief, enquiryNotice.version] : values));
    let enquiryId: string;
    try {
      enquiryId = await withTransaction(pool, async db => {
        // One short transaction per idempotency key, including the durable notification.
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 472916))', ['enquiry:' + keyDigest]);
        const receipt = await db.query<{ fingerprint: string; state: string; enquiry_id: string | null }>(`
          SELECT fingerprint, state, enquiry_id FROM recruitment.submission_requests
          WHERE operation = 'enquiry' AND key_digest = $1`, [keyDigest]);
        if (receipt.rows[0]) {
          const previous = receipt.rows[0];
          if (previous.fingerprint === fingerprint && previous.state === 'accepted' && previous.enquiry_id) return previous.enquiry_id;
          throw new IntakeFailure(409, 'IDEMPOTENCY_CONFLICT', 'This retry uses different enquiry details. Start a new submission.');
        }
        const { rows } = await db.query<{ id: string }>(`
          INSERT INTO recruitment.corporate_enquiries
            (company_name, contact_name, business_email, phone, estimated_hiring_volume, requirement_details,
             hiring_brief, notice_version, privacy_acknowledged_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8::varchar, CASE WHEN $8::varchar IS NOT NULL THEN now() END)
          RETURNING id`, [...values, brief, brief ? enquiryNotice.version : null]);
        const enquiryId = rows[0]!.id;
        await db.query(`INSERT INTO recruitment.submission_requests
          (operation, key_digest, fingerprint, state, enquiry_id, expires_at)
          VALUES ('enquiry', $1, $2, 'accepted', $3, now() + interval '48 hours')`, [keyDigest, fingerprint, enquiryId]);
        await db.query(`INSERT INTO recruitment.background_jobs (kind, payload, dedupe_key)
          VALUES ('enquiry_notification', jsonb_build_object('enquiryId', $1::uuid), $1::uuid::text)`, [enquiryId]);
        return enquiryId;
      });
    } catch (error) {
      if (error instanceof IntakeFailure) throw error;
      request.log.warn('corporate enquiry dependency failed');
      throw new IntakeFailure(503, 'UNAVAILABLE', 'The enquiry service is temporarily unavailable. Try again.');
    }
    return reply.code(202).send({ message: 'Your request was received.', ...(brief ? { reference: enquiryId } : {}) });
  });
}
