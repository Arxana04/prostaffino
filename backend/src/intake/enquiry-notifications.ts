import type pg from 'pg';
import { z } from 'zod';
import { createLeasedJobs } from './leased-jobs.js';
import { localMail } from '../mail.js';
import type { HostedMail } from '../mail.js';

const payload = z.strictObject({ enquiryId: z.uuid() });
const localAddress = 'recruitment@prostaffino.test';

export function createEnquiryMailer(origin = 'http://localhost:3000', mail?: HostedMail) {
  const smtp = mail?.transport ?? localMail();
  const recipient = mail?.recruitment ?? localAddress;
  return async (enquiryId: string) => {
    const url = new URL('/admin/enquiries', origin);
    url.searchParams.set('enquiry', enquiryId);
    const result = await smtp.sendMail({
      from: mail?.from ?? 'ProStaffino Local <enquiries@prostaffino.test>',
      to: recipient,
      messageId: '<corporate-enquiry-' + enquiryId + '@' + (mail?.domain ?? 'prostaffino.test') + '>',
      subject: 'Corporate enquiry ready for review',
      text: 'A corporate enquiry is ready for staff review. Sign in to open it:\n' + url.href,
    });
    if (!result.accepted.includes(recipient)) throw new Error('The notification mailbox did not accept delivery.');
  };
}

export function createEnquiryNotifier(pool: pg.Pool, send: (enquiryId: string) => Promise<void>) {
  return createLeasedJobs(pool, ['enquiry_notification'], async job => {
    const input = payload.safeParse(job.payload);
    if (!input.success) return 'INVALID_PAYLOAD';
    try {
      await send(input.data.enquiryId);
      return null;
    } catch {
      return 'MAIL_UNAVAILABLE';
    }
  });
}
