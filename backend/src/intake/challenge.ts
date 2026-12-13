import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { IntakeFailure } from './files.js';

const siteverify = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const testSiteKey = '1x00000000000000000000AA';
const testSecret = '1x0000000000000000000000000000000AA';
const dummyToken = 'XXXX.DUMMY.TOKEN.XXXX';
const localTokens = {
  application: 'local-candidate-application',
  enquiry: 'local-corporate-enquiry',
  privacy: 'local-privacy-request',
};

type Action = keyof typeof localTokens;
export type ChallengeVerifier = (token: string, action: Action, hostname: string) => Promise<boolean>;
export const localChallenge: ChallengeVerifier = async (token, action) => token === localTokens[action];

const verification = z.discriminatedUnion('success', [
  z.object({ success: z.literal(false), 'error-codes': z.array(z.string()).optional() }),
  z.object({ success: z.literal(true), hostname: z.string(), action: z.string(), challenge_ts: z.iso.datetime({ offset: true }) }),
]);
const testVerification = z.object({ success: z.literal(true), metadata: z.object({ result_with_testing_key: z.literal(true) }) });

export function createSiteverify(secret: string, fetcher: typeof fetch = fetch, testing = false): ChallengeVerifier {
  if (!secret.trim()) throw new Error('A Siteverify secret is required.');
  return async (token, action, hostname) => {
    if (testing && (token !== dummyToken || !['localhost', '127.0.0.1'].includes(hostname))) return false;
    let result: z.infer<typeof verification>;
    try {
      const response = await fetcher(siteverify, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, response: token, idempotency_key: randomUUID() }),
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error('Siteverify did not respond successfully.');
      const data: unknown = await response.json();
      if (testing && testVerification.safeParse(data).success) return true;
      result = verification.parse(data);
      if (!result.success && result['error-codes']?.some(code =>
        code === 'internal-error' || code === 'invalid-input-secret' || code === 'missing-input-secret')) {
        throw new Error('Siteverify could not complete the verification.');
      }
    } catch {
      throw new IntakeFailure(503, 'CHALLENGE_UNAVAILABLE', 'The submission check is temporarily unavailable. Try again.');
    }
    if (!result.success) return false;
    const age = Date.now() - Date.parse(result.challenge_ts);
    return result.hostname === hostname && result.action === action && age >= -10_000 && age <= 300_000;
  };
}

export function turnstileConfig(source: NodeJS.ProcessEnv) {
  switch (source.PUBLIC_CHALLENGE ?? 'local') {
    case 'local':
      if (!source.TURNSTILE_SITE_KEY && !source.TURNSTILE_SECRET_KEY) return undefined;
      break;
    case 'turnstile-test':
      if (!source.TURNSTILE_SITE_KEY && !source.TURNSTILE_SECRET_KEY) {
        return { siteKey: testSiteKey, verify: createSiteverify(testSecret, fetch, true) };
      }
      break;
    case 'turnstile': {
      const siteKey = source.TURNSTILE_SITE_KEY;
      const secret = source.TURNSTILE_SECRET_KEY;
      if (siteKey && secret && !/^\dx0{15}/.test(siteKey) && !/^\dx0{15}/.test(secret)) {
        return { siteKey, verify: createSiteverify(secret) };
      }
      break;
    }
  }
  throw new Error('Invalid Turnstile configuration. Select local, turnstile-test, or configure both real keys for turnstile.');
}

export async function requireChallenge(verify: ChallengeVerifier, token: string, action: Action, origin: string) {
  if (!await verify(token, action, new URL(origin).hostname)) {
    throw new IntakeFailure(422, 'INVALID_CHALLENGE', 'Complete a new submission check and try again.');
  }
}
