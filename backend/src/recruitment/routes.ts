import type { FastifyInstance, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { z } from 'zod';
import { AuthFailure } from '../auth/access.js';
import type { Permission, Staff } from '../auth/access.js';
import { candidateState } from '../db/schema.js';
import { openApprovedResume } from '../intake/storage.js';
import type { ApprovedOpener } from '../intake/storage.js';
import { cursorSchema, limitSchema, pageQuery, pagination } from './pagination.js';
import { applicationStatuses, recruitmentRepository } from './repository.js';
import { resumeFormatForKey, resumeMediaTypes } from '../intake/resume-formats.js';

const uuid = z.uuid();
const candidateParams = z.strictObject({ candidateId: uuid });
const applicationParams = z.strictObject({ applicationId: uuid });
const resumeParams = candidateParams.extend({ resumeId: uuid });
const filterStatus = z.enum(candidateState.enumValues);
const candidateQuery = pageQuery.extend({ status: filterStatus.optional() });
const searchBody = z.strictObject({
  email: z.email().trim().toLowerCase().max(254).optional(),
  phone: z.string().trim().regex(/^\+[1-9][0-9]{6,14}$/).optional(),
  preferredRole: z.string().trim().min(1).max(160).optional(),
  keyword: z.string().trim().min(1).max(120).optional(),
  status: filterStatus.optional(),
  limit: limitSchema.optional(),
  cursor: cursorSchema.optional(),
});
const applicationsQuery = pageQuery.extend({ candidateId: uuid.optional(), requirementId: uuid.optional() });
const manage = { config: { rateLimit: { max: 40, timeWindow: '1 minute' } } };

function data<Schema extends z.ZodType>(schema: Schema, value: unknown): z.infer<Schema> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new AuthFailure(400, 'INVALID_REQUEST', 'Check the submitted fields.');
  return parsed.data;
}

const missing = () => new AuthFailure(404, 'NOT_FOUND', 'The resource was not found.');
const downloadUnavailable = () => new AuthFailure(503, 'UNAVAILABLE', 'The résumé is temporarily unavailable.');

export function registerRecruitmentRoutes(
  api: FastifyInstance,
  pool: pg.Pool,
  secret: string,
  permit: (request: FastifyRequest, permission: Permission) => Promise<{ staff: Staff }>,
  throttle: (scope: string, identity: string, limit: number) => Promise<void>,
  resumeRoot?: string,
  openResume: ApprovedOpener = (key, size, digest) => openApprovedResume(key, size, digest, resumeRoot),
) {
  const repository = recruitmentRepository(pool);

  api.get('/admin/candidates', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { status, ...input } = data(candidateQuery, request.query);
    const page = pagination(secret, staff, 'candidates', input, [status]);
    return page.finish(await repository.listCandidates(staff, page.args, { status }));
  });

  api.post('/admin/candidates/search', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { cursor, limit, ...filters } = data(searchBody, request.body);
    const page = pagination(secret, staff, 'candidate-search', { cursor, limit },
      [filters.email, filters.phone, filters.preferredRole, filters.status, filters.keyword]);
    return page.finish(await repository.listCandidates(staff, page.args, filters));
  });

  api.get('/admin/candidates/:candidateId', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { candidateId } = data(candidateParams, request.params);
    const record = await repository.candidate(staff, candidateId);
    await repository.auditCandidateRead(staff, request.id, candidateId);
    return record;
  });

  api.get('/admin/candidates/:candidateId/resumes', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { candidateId } = data(candidateParams, request.params);
    const page = pagination(secret, staff, 'resumes', data(pageQuery, request.query), candidateId);
    await repository.candidate(staff, candidateId);
    return page.finish(await repository.resumes(staff, candidateId, page.args));
  });

  api.get('/admin/candidates/:candidateId/resumes/:resumeId/download', manage, async (request, reply) => {
    const { staff } = await permit(request, 'candidate:read');
    const { candidateId, resumeId } = data(resumeParams, request.params);
    await throttle('resume_download', staff.id, 30);
    let file;
    try {
      const record = await repository.download(staff, candidateId, resumeId);
      if (!record || record.mediaType !== resumeMediaTypes[resumeFormatForKey(record.key)]) {
        await repository.audit(staff, request.id, resumeId, 'denied');
        throw missing();
      }
      try {
        file = await openResume(record.key, record.size, record.digest);
      } catch {
        await repository.audit(staff, request.id, resumeId, 'failure');
        throw downloadUnavailable();
      }
      if (!await repository.authorizeDownload(staff, candidateId, resumeId, record, request.id)) {
        await repository.audit(staff, request.id, resumeId, 'denied');
        throw missing();
      }
      const stream = file.createReadStream({ start: 0, end: record.size - 1 });
      reply.raw.once('close', () => stream.destroy());
      reply.type(record.mediaType).header('Content-Length', record.size)
        .header('Content-Disposition', 'attachment; filename="resume.' + resumeFormatForKey(record.key) + '"')
        .header('Cross-Origin-Resource-Policy', 'same-origin')
        .send(stream);
      file = undefined; // Ownership moves to the stream after send.
      return reply;
    } catch (error) {
      if (error instanceof AuthFailure) throw error;
      throw downloadUnavailable();
    } finally {
      await file?.close();
    }
  });

  api.get('/admin/candidates/:candidateId/notes', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { candidateId } = data(candidateParams, request.params);
    const page = pagination(secret, staff, 'notes', data(pageQuery, request.query), candidateId);
    await repository.candidate(staff, candidateId);
    return page.finish(await repository.notes(staff, candidateId, page.args));
  });

  api.post('/admin/candidates/:candidateId/notes', manage, async (request, reply) => {
    const { staff } = await permit(request, 'application:update');
    const { candidateId } = data(candidateParams, request.params);
    const { requirementId, text } = data(z.strictObject({
      requirementId: uuid.optional(), text: z.string().trim().min(1).max(2000),
    }), request.body);
    const note = await repository.addNote(staff, candidateId, requirementId, text, request.id);
    return reply.code(201).send(note);
  });

  api.get('/admin/applications', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { candidateId, requirementId, ...input } = data(applicationsQuery, request.query);
    const page = pagination(secret, staff, 'applications', input, [candidateId, requirementId]);
    if (candidateId) await repository.candidate(staff, candidateId);
    return page.finish(await repository.applications(staff, candidateId, requirementId, page.args));
  });

  api.post('/admin/applications', manage, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { candidateId, requirementId } = data(z.strictObject({ candidateId: uuid, requirementId: uuid }), request.body);
    await repository.candidate(staff, candidateId);
    const application = await repository.createApplication(staff, candidateId, requirementId, request.id);
    return reply.code(201).send(application);
  });

  api.get('/admin/applications/:applicationId', async request => {
    const { staff } = await permit(request, 'candidate:read');
    return repository.application(staff, data(applicationParams, request.params).applicationId);
  });

  api.patch('/admin/applications/:applicationId', manage, async request => {
    const { staff } = await permit(request, 'application:update');
    const { applicationId } = data(applicationParams, request.params);
    const { status, expectedVersion } = data(z.strictObject({
      status: z.enum(applicationStatuses), expectedVersion: z.number().int().min(1).max(2147483647),
    }), request.body);
    return repository.updateStatus(staff, applicationId, status, expectedVersion, request.id);
  });

  api.get('/admin/applications/:applicationId/history', async request => {
    const { staff } = await permit(request, 'candidate:read');
    const { applicationId } = data(applicationParams, request.params);
    const page = pagination(secret, staff, 'application-history', data(pageQuery, request.query), applicationId);
    await repository.application(staff, applicationId);
    const results = page.finish(await repository.history(staff, applicationId, page.args));
    return { ...results, items: results.items.map(({ id: _id, ...event }) => event) };
  });

  api.get('/admin/assignees', async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const page = pagination(secret, staff, 'assignees', data(pageQuery, request.query));
    return page.finish((await repository.assignees(page.args[1], page.args[2])).map(item => ({ ...item, pageTime: '0' })));
  });

  api.get('/admin/candidates/:candidateId/assignments', async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const { candidateId } = data(candidateParams, request.params);
    const page = pagination(secret, staff, 'candidate-assignments', data(pageQuery, request.query), candidateId);
    await repository.candidate(staff, candidateId);
    return page.finish(await repository.assignments(staff, candidateId, page.args));
  });

  api.post('/admin/candidates/:candidateId/assignments', manage, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { candidateId } = data(candidateParams, request.params);
    const { staffId } = data(z.strictObject({ staffId: uuid }), request.body);
    await repository.changeAssignment(staff, candidateId, staffId, true, request.id);
    return reply.code(204).send();
  });

  api.delete('/admin/candidates/:candidateId/assignments/:staffId', manage, async (request, reply) => {
    const { staff } = await permit(request, 'requirement:manage');
    const { candidateId, staffId } = data(candidateParams.extend({ staffId: uuid }), request.params);
    await repository.changeAssignment(staff, candidateId, staffId, false, request.id);
    return reply.code(204).send();
  });

  api.get('/admin/requirements/options', async request => {
    const { staff } = await permit(request, 'requirement:manage');
    const page = pagination(secret, staff, 'open-requirement-options', data(pageQuery, request.query));
    return page.finish(await repository.openRequirements(staff, page.args));
  });
}
