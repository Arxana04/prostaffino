import type pg from 'pg';
import { withTransaction } from '../db/transaction.js';
import { AuthFailure } from '../auth/access.js';
import type { Staff } from '../auth/access.js';
import { applicationState } from '../db/schema.js';
import { assignedRequirement, visibleCandidate } from './scope.js';
import type { PageRow } from './pagination.js';
import type { ResumeMediaType } from '../intake/resume-formats.js';
import type { TalentProfile } from '../intake/talent-profile.js';

export const applicationStatuses = applicationState.enumValues;
type ApplicationStatus = typeof applicationStatuses[number];
const transitions: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  new: ['screening', 'closed'],
  screening: ['shortlisted', 'closed'],
  shortlisted: ['screening', 'interview', 'closed'],
  interview: ['shortlisted', 'offered', 'closed'],
  offered: ['interview', 'placed', 'closed'],
  placed: ['closed'],
  closed: [],
};

type Page = readonly [string | null, string | null, number];
type CandidateSummary = {
  id: string; fullName: string; location: string; preferredRole: string | null; status: string; createdAt: Date;
};
type CandidateDetail = CandidateSummary & {
  email: string; phone: string; experienceYears: number | null; qualifications: string | null; sourceJobSlug: string | null;
  talentProfile: TalentProfile | null;
};
type Application = {
  id: string; candidateId: string; requirementId: string; status: ApplicationStatus; version: number; updatedAt: Date;
};
type Download = { key: string; size: number; digest: string; mediaType: ResumeMediaType };

const candidateColumns = `c.id, c.full_name AS "fullName", c.location, c.preferred_role AS "preferredRole",
  c.state AS status, c.created_at AS "createdAt"`;
const applicationColumns = `a.id, a.candidate_id AS "candidateId", a.requirement_id AS "requirementId",
  a.status, a.version, a.updated_at AS "updatedAt"`;
const fromApplication = `FROM recruitment.applications a JOIN recruitment.candidates c ON c.id = a.candidate_id`;
const fromResume = `FROM recruitment.resumes r JOIN recruitment.resume_objects o
    ON o.id = r.object_id AND o.candidate_id = r.candidate_id
  JOIN recruitment.candidates c ON c.id = r.candidate_id`;
const availableDownload = `c.id = $3 AND r.id = $4 AND ${visibleCandidate}
  AND o.state = 'approved' AND o.approved_key IS NOT NULL AND o.verdict_at IS NOT NULL`;

const resourceMissing = () => new AuthFailure(404, 'NOT_FOUND', 'The resource was not found.');
const conflict = (message: string) => new AuthFailure(409, 'CONFLICT', message);
const viewer = (staff: Staff) => [staff.id, staff.role !== 'recruiter'] as const;

// Every paginated query preserves PostgreSQL timestamp precision in its cursor.
function pageClause(alias: string) {
  return `AND ($3::timestamptz IS NULL OR (${alias}.created_at, ${alias}.id) < ($3::timestamptz, $4::uuid))
    ORDER BY ${alias}.created_at DESC, ${alias}.id DESC LIMIT $5`;
}

export function recruitmentRepository(pool: pg.Pool) {
  async function audit(
    db: pg.Pool | pg.PoolClient, staff: Staff, requestId: string, action: string, type: string,
    resourceId: string, outcome: 'success' | 'denied' | 'failure' = 'success',
  ) {
    await db.query(`INSERT INTO recruitment.audit_logs (actor_id, request_id, action, resource_type, resource_id, outcome)
      VALUES ($1, $2, $3, $4, $5, $6)`, [staff.id, requestId, action, type, resourceId, outcome]);
  }

  async function candidate(staff: Staff, id: string) {
    const { rows } = await pool.query<CandidateDetail>(`SELECT ${candidateColumns}, c.email, c.phone, c.source_job_slug AS "sourceJobSlug",
      c.experience_years::float8 AS "experienceYears", c.qualifications, c.talent_profile AS "talentProfile"
      FROM recruitment.candidates c WHERE c.id = $3 AND ${visibleCandidate}`, [...viewer(staff), id]);
    if (!rows[0]) throw resourceMissing();
    return rows[0];
  }

  async function listCandidates(staff: Staff, page: Page, filter: {
    email?: string | undefined; phone?: string | undefined; preferredRole?: string | undefined; status?: string | undefined;
    keyword?: string | undefined;
  }) {
    return (await pool.query<CandidateSummary & PageRow>(`SELECT ${candidateColumns}, c.created_at::text AS "pageTime"
      FROM recruitment.candidates c WHERE ${visibleCandidate}
      AND ($6::text IS NULL OR c.email = $6) AND ($7::text IS NULL OR c.phone = $7)
      AND ($8::text IS NULL OR lower(c.preferred_role) = lower($8))
      AND ($9::text IS NULL OR c.state::text = $9)
      AND ($10::text IS NULL OR to_tsvector('simple'::regconfig, coalesce(c.preferred_role, '') || ' ' || c.location || ' ' || coalesce(c.qualifications, '') || ' ' || coalesce(c.talent_profile->>'keySkills', ''))
        @@ plainto_tsquery('simple'::regconfig, $10) OR EXISTS (
          SELECT 1 FROM recruitment.resume_extractions x JOIN recruitment.resume_objects o ON o.id = x.object_id
          WHERE o.candidate_id = c.id AND o.state = 'approved' AND x.source_sha256 = o.sha256
            AND x.skills @> ARRAY[lower($10)])) ${pageClause('c')}`,
    [...viewer(staff), ...page, filter.email ?? null, filter.phone ?? null, filter.preferredRole ?? null, filter.status ?? null,
      filter.keyword ?? null])).rows;
  }

  async function resumes(staff: Staff, id: string, page: Page) {
    return (await pool.query<PageRow & { version: number; status: string }>(`SELECT r.id, r.version,
      o.media_type AS "mediaType", o.size_bytes AS "sizeBytes", o.state AS status,
      x.state AS "extractionStatus", x.skills AS "extractedSkills",
      r.created_at AS "createdAt", r.created_at::text AS "pageTime"
      ${fromResume} LEFT JOIN recruitment.resume_extractions x ON x.object_id = o.id AND x.source_sha256 = o.sha256 AND o.state = 'approved'
      WHERE c.id = $6 AND ${visibleCandidate}
      AND o.state IN ('pending', 'scanning', 'approved', 'rejected') ${pageClause('r')}`, [...viewer(staff), ...page, id])).rows;
  }

  async function download(staff: Staff, candidateId: string, resumeId: string) {
    return (await pool.query<Download>(`SELECT o.approved_key AS key, o.size_bytes AS size, o.sha256 AS digest, o.media_type AS "mediaType"
      ${fromResume} WHERE ${availableDownload}`, [...viewer(staff), candidateId, resumeId])).rows[0];
  }

  async function authorizeDownload(staff: Staff, candidateId: string, resumeId: string, file: Download, requestId: string) {
    const result = await pool.query(`INSERT INTO recruitment.audit_logs
      (actor_id, request_id, action, resource_type, resource_id, outcome)
      SELECT $1, $8, 'resume.download.authorized', 'resume', r.id, 'success'
      ${fromResume} WHERE ${availableDownload}
      AND o.approved_key = $5 AND o.size_bytes = $6 AND o.sha256 = $7 AND o.media_type = $9`,
    [...viewer(staff), candidateId, resumeId, file.key, file.size, file.digest, requestId, file.mediaType]);
    return result.rowCount === 1;
  }

  async function notes(staff: Staff, candidateId: string, page: Page) {
    return (await pool.query<PageRow>(`SELECT n.id, s.display_name AS "authorName", n.requirement_id AS "requirementId",
      n.body AS text, n.created_at AS "createdAt", n.created_at::text AS "pageTime"
      FROM recruitment.candidate_notes n JOIN recruitment.staff s ON s.id = n.author_id
      JOIN recruitment.candidates c ON c.id = n.candidate_id
      WHERE c.id = $6 AND ${visibleCandidate} AND ${assignedRequirement('n.requirement_id')} ${pageClause('n')}`,
    [...viewer(staff), ...page, candidateId])).rows;
  }

  async function addNote(staff: Staff, candidateId: string, requirementId: string | undefined, text: string, requestId: string) {
    return withTransaction(pool, async db => {
      const { rows } = await db.query<{ id: string }>(`INSERT INTO recruitment.candidate_notes
        (candidate_id, author_id, requirement_id, body)
        SELECT c.id, $1, $4, $5 FROM recruitment.candidates c
        WHERE c.id = $3 AND ${visibleCandidate} AND ${assignedRequirement('$4::uuid')}
          AND ($4::uuid IS NULL OR EXISTS (SELECT 1 FROM recruitment.applications a
            WHERE a.candidate_id = c.id AND a.requirement_id = $4))
        RETURNING id, requirement_id AS "requirementId", body AS text, created_at AS "createdAt"`,
      [...viewer(staff), candidateId, requirementId ?? null, text]);
      if (!rows[0]) throw resourceMissing();
      await audit(db, staff, requestId, 'candidate.note.added', 'candidate', candidateId);
      return { ...rows[0], authorName: staff.display_name };
    });
  }

  async function applications(staff: Staff, candidateId: string | undefined, requirementId: string | undefined, page: Page) {
    return (await pool.query<PageRow & Application & { requirementTitle: string; candidateName: string; createdAt: Date }>(`SELECT ${applicationColumns},
      r.title AS "requirementTitle", c.full_name AS "candidateName", a.created_at AS "createdAt", a.created_at::text AS "pageTime"
      ${fromApplication} JOIN recruitment.hiring_requirements r ON r.id = a.requirement_id
      WHERE ${visibleCandidate} AND ${assignedRequirement('a.requirement_id')}
      AND ($6::uuid IS NULL OR a.candidate_id = $6) AND ($7::uuid IS NULL OR a.requirement_id = $7)
      ${pageClause('a')}`, [...viewer(staff), ...page, candidateId ?? null, requirementId ?? null])).rows;
  }

  async function application(staff: Staff, id: string, db: pg.Pool | pg.PoolClient = pool) {
    const { rows } = await db.query<Application & { requirementTitle: string }>(`SELECT ${applicationColumns},
      r.title AS "requirementTitle" ${fromApplication}
      JOIN recruitment.hiring_requirements r ON r.id = a.requirement_id
      WHERE a.id = $3 AND ${visibleCandidate} AND ${assignedRequirement('a.requirement_id')}`, [...viewer(staff), id]);
    if (!rows[0]) throw resourceMissing();
    return rows[0];
  }

  async function history(staff: Staff, id: string, page: Page) {
    return (await pool.query<PageRow>(`SELECT h.id, h.from_status AS "fromStatus", h.to_status AS "toStatus",
      h.created_at AS "changedAt", h.created_at::text AS "pageTime"
      ${fromApplication} JOIN recruitment.status_history h ON h.application_id = a.id
      WHERE a.id = $6 AND ${visibleCandidate} AND ${assignedRequirement('a.requirement_id')}
      ${pageClause('h')}`, [...viewer(staff), ...page, id])).rows;
  }

  async function createApplication(staff: Staff, candidateId: string, requirementId: string, requestId: string) {
    return withTransaction(pool, async db => {
      const { rows } = await db.query<{ id: string }>(`INSERT INTO recruitment.applications (candidate_id, requirement_id)
        SELECT c.id, r.id FROM recruitment.candidates c CROSS JOIN recruitment.hiring_requirements r
        WHERE c.id = $3 AND r.id = $4 AND r.state = 'open' AND ${visibleCandidate}
        ON CONFLICT (candidate_id, requirement_id) DO NOTHING RETURNING id`, [...viewer(staff), candidateId, requirementId]);
      if (!rows[0]) throw conflict('The candidate and open requirement must be available and unlinked.');
      const id = rows[0].id;
      await db.query("INSERT INTO recruitment.status_history (application_id, actor_id, to_status) VALUES ($1, $2, 'new')",
        [id, staff.id]);
      await audit(db, staff, requestId, 'application.created', 'application', id);
      return application(staff, id, db);
    });
  }

  async function updateStatus(staff: Staff, id: string, status: ApplicationStatus, expected: number, requestId: string) {
    return withTransaction(pool, async db => {
      const current = await application(staff, id, db);
      if (current.version !== expected) throw conflict('The application changed. Refresh and try again.');
      if (!transitions[current.status].includes(status)) throw conflict('This status change is unavailable.');
      const changed = await db.query(`UPDATE recruitment.applications a
        SET status = $4, version = a.version + 1, updated_at = now()
        FROM recruitment.candidates c
        WHERE a.id = $3 AND a.version = $5 AND c.id = a.candidate_id
          AND ${visibleCandidate} AND ${assignedRequirement('a.requirement_id')}`,
      [...viewer(staff), id, status, expected]);
      if (changed.rowCount !== 1) throw conflict('The application changed. Refresh and try again.');
      await db.query(`INSERT INTO recruitment.status_history (application_id, actor_id, from_status, to_status)
        VALUES ($1, $2, $3, $4)`, [id, staff.id, current.status, status]);
      await audit(db, staff, requestId, 'application.status.changed', 'application', id);
      return application(staff, id, db);
    });
  }

  async function assignees(before: string | null, limit: number) {
    return (await pool.query<{ id: string; displayName: string }>(`SELECT id, display_name AS "displayName"
      FROM recruitment.staff WHERE state = 'active' AND ($1::uuid IS NULL OR id < $1)
      ORDER BY id DESC LIMIT $2`, [before, limit])).rows;
  }

  async function assignments(staff: Staff, id: string, page: Page) {
    return (await pool.query<PageRow & { staffId: string; displayName: string }>(`SELECT ca.id,
      ca.staff_id AS "staffId", s.display_name AS "displayName", ca.created_at::text AS "pageTime"
      FROM recruitment.candidate_assignments ca JOIN recruitment.staff s ON s.id = ca.staff_id
      JOIN recruitment.candidates c ON c.id = ca.candidate_id
      WHERE c.id = $6 AND ${visibleCandidate} ${pageClause('ca')}`, [...viewer(staff), ...page, id])).rows;
  }

  async function changeAssignment(staff: Staff, id: string, assigneeId: string, add: boolean, requestId: string) {
    await withTransaction(pool, async db => {
      const values = [...viewer(staff), id, assigneeId];
      const eligible = `c.id = $3 AND ${visibleCandidate}`;
      const changed = add
        ? await db.query(`INSERT INTO recruitment.candidate_assignments (candidate_id, staff_id, granted_by)
            SELECT c.id, s.id, $1 FROM recruitment.candidates c CROSS JOIN recruitment.staff s
            WHERE ${eligible} AND s.id = $4 AND s.state = 'active'
            ON CONFLICT (candidate_id, staff_id) DO NOTHING`, values)
        : await db.query(`DELETE FROM recruitment.candidate_assignments ca USING recruitment.candidates c
            WHERE ${eligible} AND ca.candidate_id = c.id AND ca.staff_id = $4`, values);
      if (changed.rowCount) {
        await audit(db, staff, requestId, add ? 'candidate.assigned' : 'candidate.unassigned', 'candidate', id);
      } else {
        const exists = await db.query(`SELECT 1 FROM recruitment.candidates c
          WHERE ${eligible} AND (NOT $5::boolean OR EXISTS
            (SELECT 1 FROM recruitment.staff s WHERE s.id = $4 AND s.state = 'active'))`, [...values, add]);
        if (!exists.rowCount) throw resourceMissing();
      }
    });
  }

  async function openRequirements(staff: Staff, page: Page) {
    return (await pool.query<PageRow & { title: string }>(`SELECT r.id, r.title, r.created_at::text AS "pageTime"
      FROM recruitment.hiring_requirements r WHERE r.state = 'open' AND ${assignedRequirement('r.id')}
      ${pageClause('r')}`, [...viewer(staff), ...page])).rows;
  }

  return {
    auditCandidateRead: (staff: Staff, requestId: string, id: string) =>
      audit(pool, staff, requestId, 'candidate.accessed', 'candidate', id),
    audit: (staff: Staff, requestId: string, resumeId: string, outcome: 'denied' | 'failure') =>
      audit(pool, staff, requestId, 'resume.download.' + outcome, 'resume', resumeId, outcome),
    candidate, listCandidates, resumes, download, authorizeDownload, notes, addNote,
    applications, application, history, createApplication, updateStatus, assignees, assignments, changeAssignment, openRequirements,
  };
}
