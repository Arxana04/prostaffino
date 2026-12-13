import { randomUUID } from 'node:crypto';
import type { Writable } from 'node:stream';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { LogController } from 'fastify';
import type { AppConfig } from './config.js';
import { AuthFailure } from './auth/access.js';
import type { AuthConfig } from './auth/config.js';
import { registerStaffRoutes } from './auth/routes.js';
import type { IntakeConfig } from './intake/config.js';
import { IntakeFailure } from './intake/files.js';
import { registerIntakeRoutes } from './intake/routes.js';
import { localChallenge } from './intake/challenge.js';
import type { ChallengeVerifier } from './intake/challenge.js';
import { localHttp } from './web-profile.js';
import type { WebProfile } from './web-profile.js';
import type { ApprovedOpener, IntakeWriter } from './intake/storage.js';
import type { HostedMail } from './mail.js';

interface AppDependencies {
  checkReadiness: () => Promise<boolean>;
  closeDatabase?: () => Promise<void>;
  logLevel?: AppConfig['LOG_LEVEL'];
  logStream?: Writable;
  authConfig?: AuthConfig;
  intakeConfig?: IntakeConfig;
  web?: WebProfile;
  challenge?: ChallengeVerifier;
  challengeSiteKey?: string;
  resumeRoot?: string;
  putInQuarantine?: IntakeWriter;
  openResume?: ApprovedOpener;
  mail?: HostedMail;
}

const healthResponse = {
  type: 'object',
  additionalProperties: false,
  required: ['status'],
  properties: { status: { const: 'ok' } },
} as const;

const errorResponse = {
  type: 'object',
  additionalProperties: false,
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      additionalProperties: false,
      required: ['code', 'message', 'requestId'],
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
        requestId: { type: 'string' },
      },
    },
  },
} as const;

const errors = {
  400: { code: 'INVALID_REQUEST', message: 'The request is invalid.' },
  404: { code: 'NOT_FOUND', message: 'The resource was not found.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'The request exceeds the allowed size.' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'The request media type is unsupported.' },
  429: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
  500: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' },
  503: { code: 'UNAVAILABLE', message: 'The service is temporarily unavailable.' },
} as const;

export function createApp({ checkReadiness, closeDatabase, logLevel = 'info', logStream, authConfig, intakeConfig,
  web = localHttp, challenge, challengeSiteKey, resumeRoot, putInQuarantine, openResume, mail }: AppDependencies) {
  if (web.secure && intakeConfig && (!challenge || challenge === localChallenge)) {
    throw new Error('HTTPS intake requires a Siteverify implementation.');
  }
  const app = Fastify({
    logger: {
      level: logLevel,
      ...(logStream ? { stream: logStream } : {}),
      redact: [
        'req.headers.authorization', 'req.headers.cookie', 'req.headers["x-csrf-token"]',
        'res.headers["set-cookie"]', 'headers.authorization', 'headers.cookie',
        'body', 'req.body', 'password', 'token', 'databaseUrl',
      ],
    },
    genReqId: () => randomUUID(),
    requestIdHeader: false,
    logController: new LogController({ disableRequestLogging: true }),
    exposeHeadRoutes: false,
    trustProxy: web.behindLocalProxy ? '127.0.0.1' : false,
    bodyLimit: 16_384,
    requestTimeout: 10_000,
    connectionTimeout: 10_000,
    forceCloseConnections: 'idle',
  });

  app.register(helmet, { strictTransportSecurity: web.secure ? { maxAge: 300, includeSubDomains: false } : false });
  app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('X-Request-Id', request.id);
    reply.header('Cache-Control', 'private, no-store');
    if (web.behindLocalProxy && request.protocol !== 'https') {
      throw new AuthFailure(403, 'HTTPS_REQUIRED', 'Use the HTTPS application URL.');
    }
  });

  app.addHook('onResponse', async (request, reply) => {
    request.log.info({
      route: request.routeOptions.url ?? 'unmatched',
      statusCode: reply.statusCode,
      responseTimeMs: reply.elapsedTime,
    }, 'request completed');
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({ error: { ...errors[404], requestId: request.id } });
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AuthFailure || error instanceof IntakeFailure) {
      if (error.statusCode === 429) reply.header('Retry-After', '600');
      if (error.publicCode === 'SUBMISSION_IN_PROGRESS') reply.header('Retry-After', '2');
      return reply.code(error.statusCode).send({
        error: { code: error.publicCode, message: error.publicMessage, requestId: request.id },
      });
    }
    const status = typeof error === 'object' && error !== null && 'statusCode' in error ? error.statusCode : undefined;
    if (status === 400 || status === 413 || status === 415 || status === 429) {
      return reply.code(status).send({ error: { ...errors[status], requestId: request.id } });
    }
    request.log.error('request processing failed');
    return reply.code(500).send({ error: { ...errors[500], requestId: request.id } });
  });

  app.register(async (api) => {
    api.get('/health/live', { schema: { response: { 200: healthResponse } } }, async () => ({
      status: 'ok',
    }));

    api.get('/health/ready', { schema: { response: { 200: healthResponse, 503: errorResponse } } }, async (request, reply) => {
      try {
        if (await checkReadiness()) return { status: 'ok' };
      } catch {
        // The dependency may carry credentials or query details in its error.
      }
      request.log.warn('database readiness check failed');
      return reply.code(503).send({ error: { ...errors[503], requestId: request.id } });
    });
  }, { prefix: '/api/v1' });

  if (authConfig) app.register(async (api) => registerStaffRoutes(api, authConfig, intakeConfig?.LOCAL_CANDIDATE_RETENTION_DAYS,
    web, resumeRoot, openResume, mail), { prefix: '/api/v1' });
  if (intakeConfig) app.register(async (api) => registerIntakeRoutes(api, intakeConfig, web, challenge ?? localChallenge,
    resumeRoot, challengeSiteKey, putInQuarantine), { prefix: '/api/v1' });

  if (closeDatabase) app.addHook('onClose', closeDatabase);
  return app;
}
