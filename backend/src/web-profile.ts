import type { FastifyRequest } from 'fastify';

export interface WebProfile {
  origins: readonly string[];
  secure: boolean;
  behindLocalProxy?: boolean;
  staffCookieName?: string;
}

export const localHttp: WebProfile = {
  origins: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  secure: false,
};

export const stagingLoopback: WebProfile = {
  origins: ['http://127.0.0.1:3100'],
  secure: false,
  staffCookieName: 'prostaffino_staging_loopback_staff',
};

export function localHttps(port: number): WebProfile {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid localhost HTTPS port.');
  return { origins: [`https://localhost:${port}`], secure: true };
}

export function stagingWeb(value: string | undefined): WebProfile {
  const url = value && URL.parse(value);
  if (!url || url.protocol !== 'https:' || url.origin !== value || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)) {
    throw new Error('Staging requires one HTTPS public origin.');
  }
  return { origins: [url.origin], secure: true, behindLocalProxy: true };
}

export function requestOrigin(request: FastifyRequest, profile: WebProfile) {
  return profile.origins.find(origin => {
    const url = new URL(origin);
    return url.host === request.headers.host && url.protocol === request.protocol + ':';
  });
}

export function hasSameOrigin(request: FastifyRequest, profile: WebProfile) {
  const origin = requestOrigin(request, profile);
  return origin !== undefined && request.headers.origin === origin;
}
