import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { AuthFailure } from '../auth/access.js';
import type { Permission, Staff } from '../auth/access.js';
import { visibleCandidate } from './scope.js';

const windowInput = z.strictObject({ fromDate: z.iso.date().optional(), toDate: z.iso.date().optional() });
const reportInput = windowInput.extend({
  kind: z.enum(['traffic', 'recruitment', 'job_wise', 'conversion', 'enquiries']),
});
const exportInput = z.strictObject({
  status: z.enum(['active', 'restricted', 'purging']).optional(),
  from: z.iso.datetime({ offset: true }).optional(), to: z.iso.datetime({ offset: true }).optional(),
});
const count = (event: string, context?: string) => `coalesce(sum(total) FILTER (WHERE event = '${event}'
  ${context ? "AND context = '" + context + "'" : ''}),0)::int`;
const window = (column: string, from: number, to: number) =>
  `($${from}::date IS NULL OR ${column} >= $${from}::date) AND ($${to}::date IS NULL OR ${column} < $${to}::date + 1)`;

interface Daily {
  date: string; pageViews: number; formStarts: number; abandoned: number;
  failed: number; jobInteractions: number; hiringClicks: number;
}
interface Overview {
  candidateCount: number; enquiryCount: number; openCount: number;
  stages: Array<{ status: string; total: number }>;
  positions: Array<{ id: string; title: string; total: number }>;
  enquiryStates: Array<{ status: string; total: number }>;
  recent: Array<{ id: string; candidateName: string; requirementTitle: string; location: string; status: string; createdAt: string }>;
}

function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) throw new AuthFailure(400, 'INVALID_REQUEST', 'Check the report fields.');
  return result.data;
}

type Period = z.infer<typeof windowInput>;
function checkedPeriod(period: Period) {
  if (period.fromDate && period.toDate && period.fromDate > period.toDate) {
    throw new AuthFailure(400, 'INVALID_REQUEST', 'Choose an end date on or after the start date.');
  }
  return [period.fromDate ?? null, period.toDate ?? null] as const;
}

export function csvRows(rows: Array<Array<string | number | null>>) {
  const cell = (value: string | number | null) => {
    const raw = String(value ?? '');
    const safe = /^[\t\r\n]|^[\s\u0000-\u001f\u007f-\u009f]*[=+\-@＝＋－＠]/u.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function registerInsightRoutes(api: FastifyInstance, pool: pg.Pool,
  permit: (request: FastifyRequest, permission: Permission, fresh?: boolean) => Promise<{ staff: Staff }>) {
  async function insights(staff: Staff, period: Period) {
    const dates = checkedPeriod(period);
    const [daily, overview] = await Promise.all([
      pool.query<Daily>(`SELECT day::text AS date, ${count('page_view')} AS "pageViews", ${count('form_started')} AS "formStarts",
        ${count('form_abandoned')} AS abandoned, (${count('submission_failure')} + ${count('upload_failure')}) AS failed,
        ${count('job_interaction')} AS "jobInteractions", ${count('cta_click')} AS "hiringClicks"
        FROM recruitment.website_daily_metrics WHERE ${window('day', 1, 2)}
        GROUP BY day ORDER BY day`, [...dates]),
      pool.query<Overview>(`WITH apps AS (
        SELECT a.id,a.status,a.requirement_id,a.created_at,r.title,c.full_name,c.location
        FROM recruitment.applications a JOIN recruitment.candidates c ON c.id=a.candidate_id
        JOIN recruitment.hiring_requirements r ON r.id=a.requirement_id
        WHERE ${visibleCandidate} AND ${window('a.created_at', 3, 4)}
      ), enquiry_counts AS (
        SELECT state AS status,count(*)::int AS total FROM recruitment.corporate_enquiries e
        WHERE ${window('e.created_at', 3, 4)} GROUP BY state
      )
      SELECT (SELECT count(*)::int FROM recruitment.candidates c WHERE ${visibleCandidate}
        AND ${window('c.created_at', 3, 4)}) AS "candidateCount",
        (SELECT coalesce(sum(total),0)::int FROM enquiry_counts) AS "enquiryCount",
        (SELECT count(*)::int FROM recruitment.hiring_requirements WHERE state='open') AS "openCount",
        coalesce((SELECT json_agg(s) FROM (SELECT status,count(*)::int AS total FROM apps GROUP BY status ORDER BY status) s),'[]') AS stages,
        coalesce((SELECT json_agg(p) FROM (SELECT requirement_id AS id,title,count(*)::int AS total
          FROM apps GROUP BY requirement_id,title ORDER BY total DESC,title,id LIMIT 200) p),'[]') AS positions,
        coalesce((SELECT json_agg(e ORDER BY status) FROM enquiry_counts e),'[]') AS "enquiryStates",
        coalesce((SELECT json_agg(a) FROM (SELECT id,full_name AS "candidateName",title AS "requirementTitle",
          location,status,created_at AS "createdAt" FROM apps ORDER BY created_at DESC,id DESC LIMIT 8) a),'[]') AS recent`,
      [staff.id, true, ...dates]),
    ]);
    const site = daily.rows.reduce((total, day) => ({
      pageViews: total.pageViews + day.pageViews, formStarts: total.formStarts + day.formStarts,
      abandoned: total.abandoned + day.abandoned, failed: total.failed + day.failed,
      jobInteractions: total.jobInteractions + day.jobInteractions, hiringClicks: total.hiringClicks + day.hiringClicks,
    }), { pageViews: 0, formStarts: 0, abandoned: 0, failed: 0, jobInteractions: 0, hiringClicks: 0 });
    return { ...overview.rows[0]!, daily: daily.rows, site };
  }

  async function audit(staff: Staff, request: FastifyRequest, action: string, context: string, rowCount: number) {
    await pool.query(`INSERT INTO recruitment.audit_logs (actor_id,request_id,action,resource_type,outcome,metadata)
      VALUES ($1,$2,$3,'report','success',$4)`, [staff.id, request.id, action, { context, rowCount }]);
  }

  api.get('/admin/insights', async request => {
    const { staff } = await permit(request, 'report:read');
    return insights(staff, parse(windowInput, request.query));
  });

  api.post('/admin/reports', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async request => {
    const { staff } = await permit(request, 'report:read');
    const { kind, ...period } = parse(reportInput, request.body);
    const data = await insights(staff, period);
    const reports = {
      traffic: {
        title: 'Website activity', headers: ['Date', 'Page views', 'Job interactions', 'Hiring clicks'],
        rows: data.daily.map(d => [d.date, d.pageViews, d.jobInteractions, d.hiringClicks]),
      },
      recruitment: {
        title: 'Recruitment pipeline', headers: ['Stage', 'Applications'],
        rows: data.stages.map(s => [s.status, s.total]),
      },
      job_wise: {
        title: 'Applications by requirement', headers: ['Requirement', 'Applications'],
        rows: data.positions.map(p => [p.title, p.total]),
      },
      conversion: {
        title: 'Public form activity', headers: ['Metric', 'Total'],
        rows: [['Form starts', data.site.formStarts], ['Form abandonment', data.site.abandoned],
          ['Upload or submission failures', data.site.failed], ['Retained candidate submissions', data.candidateCount],
          ['Corporate enquiries', data.enquiryCount]],
      },
      enquiries: {
        title: 'Corporate enquiry summary', headers: ['Status', 'Enquiries'],
        rows: data.enquiryStates.map(item => [item.status, item.total]),
      },
    };
    const report = reports[kind];
    await audit(staff, request, 'report.generated', kind, report.rows.length);
    return { ...report, csv: csvRows([report.headers, ...report.rows]) };
  });

  api.post('/admin/exports/candidates', { config: { rateLimit: { max: 8, timeWindow: '1 minute' } } }, async (request, reply) => {
    const { staff } = await permit(request, 'candidate:export', true);
    const args = parse(exportInput, request.body);
    if (args.from && args.to && Date.parse(args.from) > Date.parse(args.to)) {
      throw new AuthFailure(400, 'INVALID_REQUEST', 'Choose an end date on or after the start date.');
    }
    const { rows } = await pool.query<{
      id: string; full_name: string; email: string; phone: string; location: string; preferred_role: string | null; created_at: Date;
    }>(`SELECT c.id,c.full_name,c.email,c.phone,c.location,c.preferred_role,c.created_at FROM recruitment.candidates c
      WHERE ${visibleCandidate} AND ($3::text IS NULL OR c.state::text=$3)
      AND ($4::timestamptz IS NULL OR c.created_at >= $4) AND ($5::timestamptz IS NULL OR c.created_at <= $5)
      ORDER BY c.created_at DESC,c.id DESC LIMIT 2001`, [staff.id, true, args.status ?? null, args.from ?? null, args.to ?? null]);
    if (rows.length > 2000) throw new AuthFailure(400, 'EXPORT_LIMIT', 'Choose a narrower date range for this report.');
    await audit(staff, request, 'candidate.exported', 'candidate_csv', rows.length);
    const csv = csvRows([['Candidate', 'Email', 'Phone', 'Location', 'Preferred role', 'Submitted'],
      ...rows.map(row => [row.full_name, row.email, row.phone, row.location, row.preferred_role, row.created_at.toISOString()])]);
    return reply.type('text/csv; charset=utf-8').header('Content-Disposition', 'attachment; filename="prostaffino-candidates.csv"').send(csv);
  });
}
