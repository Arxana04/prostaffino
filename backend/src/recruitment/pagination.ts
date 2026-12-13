import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { AuthFailure } from '../auth/access.js';
import type { Staff } from '../auth/access.js';

export const cursorSchema = z.string().min(1).max(1024);
export const limitSchema = z.number().int().min(1).max(100);
export const pageQuery = z.strictObject({
  limit: z.coerce.number().pipe(limitSchema).optional(),
  cursor: cursorSchema.optional(),
});

const position = z.tuple([z.string().min(1).max(64), z.uuid()]);
export type PageRow = { id: string; pageTime: string };
type PageInput = { cursor?: string | undefined; limit?: number | undefined };

export function pagination(secret: string, staff: Staff, route: string, input: PageInput, filters: unknown = null) {
  const binding = JSON.stringify([staff.id, staff.role, route, filters]);
  const sign = (body: string) => createHmac('sha256', secret).update(binding + '.' + body).digest('base64url');
  const limit = input.limit ?? 25;
  let after: z.infer<typeof position> | [null, null] = [null, null];
  if (input.cursor) {
    const [body, sig, extra] = input.cursor.split('.');
    if (!body || !sig || extra !== undefined || !/^[\w-]{43}$/.test(sig)
      || !timingSafeEqual(Buffer.from(sig), Buffer.from(sign(body)))) {
      throw new AuthFailure(400, 'INVALID_REQUEST', 'Refresh the list and try again.');
    }
    after = position.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
  }
  return {
    args: [...after, limit + 1] as const,
    finish<Row extends PageRow>(rows: Row[]) {
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      const body = last && Buffer.from(JSON.stringify([last.pageTime, last.id])).toString('base64url');
      return {
        items: page.map(({ pageTime: _pageTime, ...item }) => item),
        nextCursor: rows.length > limit && body ? body + '.' + sign(body) : null,
      };
    },
  };
}
