import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { hasSameOrigin } from '../web-profile.js';
import type { WebProfile } from '../web-profile.js';
import { IntakeFailure } from './files.js';

const metric = z.strictObject({
  event: z.enum(['page_view', 'cta_click', 'job_interaction', 'form_started', 'form_abandoned', 'upload_failure', 'submission_failure']),
  context: z.enum(['home', 'about', 'apply', 'employers', 'contact', 'privacy', 'application', 'enquiry', 'site', 'job']),
}).refine(({ event, context }) => {
  if (event === 'page_view') return ['home', 'about', 'apply', 'employers', 'contact', 'privacy'].includes(context);
  if (event === 'cta_click') return context === 'site';
  if (event === 'job_interaction') return context === 'job';
  return context === 'application' || context === 'enquiry' || context === 'privacy';
});

export function registerWebsiteMetrics(api: FastifyInstance, pool: pg.Pool, web: WebProfile) {
  api.post('/public/website-metrics', { bodyLimit: 1024, config: { rateLimit: { max: 90, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!hasSameOrigin(request, web)) {
        throw new IntakeFailure(403, 'ORIGIN_FORBIDDEN', 'The request origin is not allowed.');
      }
      const input = metric.safeParse(request.body);
      if (!input.success) throw new IntakeFailure(400, 'INVALID_REQUEST', 'The metric is invalid.');
      try {
        await pool.query('SELECT recruitment.record_local_website_metric($1,$2)', [input.data.event, input.data.context]);
      } catch {
        throw new IntakeFailure(503, 'UNAVAILABLE', 'The local metric service is temporarily unavailable.');
      }
      return reply.code(204).send();
    });
}
