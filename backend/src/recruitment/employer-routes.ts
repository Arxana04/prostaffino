import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { AuthFailure } from '../auth/access.js';
import type { Permission, Staff } from '../auth/access.js';
import { enquiryState, requirementState } from '../db/schema.js';
import { audit, employerRepository } from './employer-repository.js';
import { pageQuery, pagination } from './pagination.js';
import { listSubmissions, submissionExport, submissionSearch } from './submission-search.js';
import { csvRows } from './insight-routes.js';
import { withTransaction } from '../db/transaction.js';

const uuid = z.uuid();
const enquiryParams = z.strictObject({ enquiryId: uuid });
const requirementParams = z.strictObject({ requirementId: uuid });
const status = z.enum(requirementState.enumValues);
const requirementInput = z.strictObject({
  title: z.string().trim().min(1).max(160),
  details: z.string().trim().min(1).max(4000),
  headcount: z.number().int().min(1).max(10000),
});
const requirementPatch = requirementInput.partial().extend({ status: status.optional() })
  .refine(value => Object.keys(value).length > 0);
const write = { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } };

function input<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AuthFailure(400, 'INVALID_REQUEST', 'Check the submitted fields.');
  return parsed.data;
}

export function registerEmployerRoutes(api: FastifyInstance, pool: pg.Pool, secret: string,
  permit: (request: FastifyRequest, permission: Permission, fresh?: boolean) => Promise<{ staff: Staff }>) {
  const repository = employerRepository(pool);

  api.post('/admin/client-submissions/search', write, async request => {
    const { staff } = await permit(request, 'enquiry:read');
    const { cursor, limit, ...filters } = input(submissionSearch, request.body);
    const page = pagination(secret, staff, 'client-submissions', { cursor, limit }, filters);
    return page.finish(await listSubmissions(pool, filters, page.args));
  });

  api.post('/admin/client-submissions/export', write, async (request, reply) => {
    const { staff } = await permit(request, 'enquiry:export', true);
    const filters = input(submissionExport, request.body);
    const csv = await withTransaction(pool, async db => {
      const records = await listSubmissions(db, filters, [null, null, 501]);
      if (records.length > 500) throw new AuthFailure(400, 'EXPORT_LIMIT', 'Narrow the filters to export up to 500 submissions.');
      await audit(db, staff, request.id, 'enquiry.exported', 'enquiry', null);
      return csvRows([['Reference', 'Company', 'Submitted at', 'Roles', 'Estimated hires', 'Target date', 'Status'],
        ...records.map(row => [row.id, row.companyName, row.createdAt.toISOString(), row.roles.join(', '),
          row.estimatedHiringVolume, row.targetDate, row.status])]);
    });
    return reply.header('Content-Disposition', 'attachment; filename="client-submissions.csv"').type('text/csv; charset=utf-8').send(csv);
  });

  api.get('/admin/client-submissions/:enquiryId', async request => {
    await permit(request, 'enquiry:read');
    return repository.submission(input(enquiryParams, request.params).enquiryId);
  });

  api.patch('/admin/client-submissions/:enquiryId/assignment', write, async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const { enquiryId } = input(enquiryParams, request.params);
    const { staffId } = input(z.strictObject({ staffId: uuid.nullable() }), request.body);
    return repository.assignSubmission(staff, enquiryId, staffId, request.id);
  });

  api.get('/admin/client-submissions/:enquiryId/notes', async request => {
    const { staff } = await permit(request, 'enquiry:read');
    const { enquiryId } = input(enquiryParams, request.params);
    const page = pagination(secret, staff, 'submission-notes', input(pageQuery, request.query), enquiryId);
    return page.finish(await repository.submissionNotes(enquiryId, page.args));
  });

  api.post('/admin/client-submissions/:enquiryId/notes', write, async (request, reply) => {
    const { staff } = await permit(request, 'enquiry:read');
    const { enquiryId } = input(enquiryParams, request.params);
    const { body } = input(z.strictObject({ body: z.string().trim().min(1).max(2000) }), request.body);
    await repository.addSubmissionNote(staff, enquiryId, body, request.id);
    return reply.code(204).send();
  });

  api.get('/admin/enquiries', async request => {
    const { staff } = await permit(request, 'enquiry:read');
    const { status, ...filters } = input(pageQuery.extend({ status: z.enum(enquiryState.enumValues).optional() }), request.query);
    const page = pagination(secret, staff, 'enquiries', filters, status ?? null);
    return page.finish(await repository.enquiries(page.args, status));
  });

  api.get('/admin/enquiries/:enquiryId', async request => {
    await permit(request, 'enquiry:read');
    return repository.enquiry(input(enquiryParams, request.params).enquiryId);
  });

  api.patch('/admin/enquiries/:enquiryId', write, async request => {
    const { staff } = await permit(request, 'enquiry:read');
    const { enquiryId } = input(enquiryParams, request.params);
    const { status } = input(z.strictObject({ status: z.enum(['reviewing', 'confirmed', 'closed']) }), request.body);
    return repository.review(staff, enquiryId, status, request.id);
  });

  api.post('/admin/enquiries/:enquiryId/convert', write, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { enquiryId } = input(enquiryParams, request.params);
    const conversion = input(requirementInput.extend({ existingCompanyId: uuid.optional() }), request.body);
    const { item, created } = await repository.convert(staff, enquiryId, conversion, request.id);
    return reply.code(created ? 201 : 200).send(item);
  });

  api.get('/admin/companies', async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const page = pagination(secret, staff, 'companies', input(pageQuery, request.query));
    return page.finish(await repository.companies(page.args));
  });

  api.post('/admin/companies', write, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { displayName } = input(z.strictObject({ displayName: z.string().trim().min(2).max(160) }), request.body);
    return reply.code(201).send(await repository.createCompany(staff, displayName, request.id));
  });

  api.get('/admin/requirements', async request => {
    const { staff } = await permit(request, 'requirement:read');
    const { status: state, ...filters } = input(pageQuery.extend({ status: status.optional() }), request.query);
    const page = pagination(secret, staff, 'requirements', filters, state ?? null);
    return page.finish(await repository.requirements(staff, page.args, state));
  });

  api.post('/admin/requirements', write, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { companyId, ...record } = input(requirementInput.extend({ companyId: uuid }), request.body);
    return reply.code(201).send(await repository.createRequirement(staff, companyId, record, request.id));
  });

  api.get('/admin/requirements/:requirementId', async request => {
    const { staff } = await permit(request, 'requirement:read');
    return repository.requirement(staff, input(requirementParams, request.params).requirementId);
  });

  api.patch('/admin/requirements/:requirementId', write, async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const { requirementId } = input(requirementParams, request.params);
    return repository.updateRequirement(staff, requirementId, input(requirementPatch, request.body), request.id);
  });

  api.get('/admin/requirements/:requirementId/assignments', async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const { requirementId } = input(requirementParams, request.params);
    const page = pagination(secret, staff, 'requirement-assignments', input(pageQuery, request.query), requirementId);
    await repository.requirement(staff, requirementId);
    return page.finish(await repository.assignments(requirementId, page.args));
  });

  api.post('/admin/requirements/:requirementId/assignments', write, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { requirementId } = input(requirementParams, request.params);
    const { staffId } = input(z.strictObject({ staffId: uuid }), request.body);
    await repository.changeAssignment(staff, requirementId, staffId, true, request.id);
    return reply.code(204).send();
  });

  api.delete('/admin/requirements/:requirementId/assignments/:staffId', write, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { requirementId, staffId } = input(requirementParams.extend({ staffId: uuid }), request.params);
    await repository.changeAssignment(staff, requirementId, staffId, false, request.id);
    return reply.code(204).send();
  });
}
