import nodemailer from 'nodemailer';
import { z } from 'zod';

const smtpOptions = { connectionTimeout: 3000, greetingTimeout: 3000, socketTimeout: 6000 };

export function readMail(source: NodeJS.ProcessEnv) {
  if (source.APP_ENV !== 'staging') return undefined;
  const parsed = z.object({
    SMTP_HOST: z.string().regex(/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i),
    SMTP_PORT: z.enum(['465', '587']),
    SMTP_USER: z.string().min(1).max(254),
    SMTP_PASSWORD: z.string().min(1).max(1024),
    MAIL_FROM: z.email(),
    RECRUITMENT_MAIL_TO: z.email(),
    OPS_MAIL_TO: z.email(),
    STAGING_TEST_MAIL_TO: z.email(),
  }).safeParse(source);
  if (!parsed.success) throw new Error('Staging requires a verified TLS mail configuration.');
  const config = parsed.data;
  return {
    from: config.MAIL_FROM, recruitment: config.RECRUITMENT_MAIL_TO, operations: config.OPS_MAIL_TO,
    testRecipient: config.STAGING_TEST_MAIL_TO,
    domain: config.MAIL_FROM.split('@')[1]!,
    transport: nodemailer.createTransport({ ...smtpOptions, host: config.SMTP_HOST, port: Number(config.SMTP_PORT),
      secure: config.SMTP_PORT === '465', requireTLS: config.SMTP_PORT === '587',
      auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD }, tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }),
  };
}

export type HostedMail = NonNullable<ReturnType<typeof readMail>>;

export function localMail() {
  return nodemailer.createTransport({ ...smtpOptions, host: '127.0.0.1', port: 55025, secure: false, ignoreTLS: true });
}
