import type pg from 'pg';
import { z } from 'zod';
import { enquiryState } from '../db/schema.js';
import { pageQuery } from './pagination.js';
import type { PageRow } from './pagination.js';

export const submissionFilters = z.strictObject({
  company: z.string().trim().min(1).max(160).optional(),
  role: z.string().trim().min(1).max(120).optional(),
  status: z.enum(enquiryState.enumValues).optional(),
  fromDate: z.iso.date().optional(),
  toDate: z.iso.date().optional(),
  order: z.enum(['newest', 'oldest']).default('newest'),
});
const validRange = (filters: z.infer<typeof submissionFilters>) =>
  !filters.fromDate || !filters.toDate || filters.fromDate <= filters.toDate;
export const submissionExport = submissionFilters.refine(validRange);
export const submissionSearch = submissionFilters.extend(pageQuery.shape).refine(validRange);

type SubmissionRow = PageRow & {
  companyName: string; status: string; estimatedHiringVolume: number; createdAt: Date;
  objective: string | null; roles: string[]; targetDate: string | null; assignee: string | null;
};

export async function listSubmissions(db: pg.Pool | pg.PoolClient, filters: z.output<typeof submissionFilters>,
  page: readonly [string | null, string | null, number]) {
  const order = filters.order === 'oldest' ? 'ASC' : 'DESC';
  const direction = order === 'ASC' ? '>' : '<';
  const ordered = order === 'ASC' ? 'ASC NULLS FIRST' : 'DESC NULLS LAST';
  const { rows } = await db.query<SubmissionRow>(`SELECT e.id, e.company_name AS "companyName", e.state AS status,
    e.estimated_hiring_volume AS "estimatedHiringVolume", e.created_at AS "createdAt", e.created_at::text AS "pageTime",
    e.hiring_brief->>'objective' AS objective, e.hiring_brief->>'targetDate' AS "targetDate", assignee.display_name AS assignee,
    ARRAY(SELECT titles.item->>'title' FROM jsonb_array_elements(e.hiring_brief->'roles') AS titles(item)) AS roles
    FROM recruitment.corporate_enquiries e
    LEFT JOIN recruitment.staff assignee ON assignee.id = e.assigned_staff_id
    WHERE ($4::text IS NULL OR strpos(lower(e.company_name), lower($4)) > 0)
      AND ($5::text IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(e.hiring_brief->'roles') AS titles(item)
        WHERE strpos(lower(titles.item->>'title'), lower($5)) > 0)
        OR (e.hiring_brief IS NULL AND strpos(lower(split_part(e.requirement_details, chr(10), 1)), lower($5)) > 0))
      AND ($6::recruitment.enquiry_state IS NULL OR e.state = $6)
      AND ($7::date IS NULL OR e.created_at >= ($7::date::timestamp AT TIME ZONE 'UTC'))
      AND ($8::date IS NULL OR e.created_at < (($8::date + 1)::timestamp AT TIME ZONE 'UTC'))
      AND ($1::timestamptz IS NULL OR (e.created_at, e.id) ${direction} ($1, $2::uuid))
    ORDER BY e.created_at ${ordered}, e.id ${ordered} LIMIT $3`, [...page, filters.company ?? null, filters.role ?? null,
    filters.status ?? null, filters.fromDate ?? null, filters.toDate ?? null]);
  return rows;
}
