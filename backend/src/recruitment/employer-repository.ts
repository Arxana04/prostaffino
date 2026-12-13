import { createHash } from 'node:crypto';
import type pg from 'pg';
import { AuthFailure } from '../auth/access.js';
import type { Staff } from '../auth/access.js';
import { withTransaction } from '../db/transaction.js';
import { assignedRequirement } from './scope.js';
import type { PageRow } from './pagination.js';
import type { enquiryState, requirementState } from '../db/schema.js';
import type { HiringBrief } from '../intake/hiring-brief.js';

type EnquiryStatus = typeof enquiryState.enumValues[number];
type RequirementStatus = typeof requirementState.enumValues[number];
type Page = readonly [string | null, string | null, number];
type RequirementInput = { title: string; details: string; headcount: number };
type Conversion = RequirementInput & { existingCompanyId?: string | undefined };
type RequirementPatch = { [Field in keyof RequirementInput]?: RequirementInput[Field] | undefined }
  & { status?: RequirementStatus | undefined };
type Enquiry = {
  id: string; companyName: string; contactName: string; businessEmail: string; phone: string;
  estimatedHiringVolume: number; requirementDetails: string; status: EnquiryStatus;
  createdAt: Date; requirementId: string | null;
};
type SubmissionDetail = Enquiry & {
  brief: HiringBrief | null; noticeVersion: string | null; privacyAcknowledgedAt: Date | null;
  assignedStaffId: string | null;
};
type Requirement = RequirementInput & { id: string; companyId: string; status: RequirementStatus; updatedAt: Date };

const enquiryTransitions: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  new: ['reviewing', 'closed'],
  reviewing: ['confirmed', 'closed'],
  confirmed: ['reviewing', 'closed'],
  closed: [],
  converted: [],
};
const requirementTransitions: Record<RequirementStatus, readonly RequirementStatus[]> = {
  draft: ['open', 'closed'],
  open: ['paused', 'filled', 'closed'],
  paused: ['open', 'closed'],
  filled: ['closed'],
  closed: [],
};

const enquiryColumns = `e.id, e.company_name AS "companyName", e.contact_name AS "contactName",
  e.business_email AS "businessEmail", e.phone, e.estimated_hiring_volume AS "estimatedHiringVolume",
  e.requirement_details AS "requirementDetails", e.state AS status, e.created_at AS "createdAt",
  linked.id AS "requirementId"`;
const fromEnquiry = `FROM recruitment.corporate_enquiries e
  LEFT JOIN recruitment.hiring_requirements linked ON linked.source_enquiry_id = e.id`;
const requirementColumns = `r.id, r.company_id AS "companyId", r.title, r.details, r.headcount,
  r.state AS status, r.updated_at AS "updatedAt"`;
const missing = () => new AuthFailure(404, 'NOT_FOUND', 'The resource was not found.');
const conflict = (message: string) => new AuthFailure(409, 'CONFLICT', message);
const viewer = (staff: Staff) => [staff.id, staff.role !== 'recruiter'] as const;

function pageClause(alias: string, start = 1) {
  return `AND ($${start}::timestamptz IS NULL OR (${alias}.created_at, ${alias}.id) < ($${start}, $${start + 1}::uuid))
    ORDER BY ${alias}.created_at DESC, ${alias}.id DESC LIMIT $${start + 2}`;
}

export async function audit(db: pg.PoolClient, staff: Staff, requestId: string, action: string, type: string, id: string | null) {
  await db.query(`INSERT INTO recruitment.audit_logs (actor_id, request_id, action, resource_type, resource_id, outcome)
    VALUES ($1, $2, $3, $4, $5, 'success')`, [staff.id, requestId, action, type, id]);
}

export function employerRepository(pool: pg.Pool) {
  async function submission(id: string, db: pg.Pool | pg.PoolClient = pool, lock = false) {
    const { rows } = await db.query<SubmissionDetail>(`SELECT ${enquiryColumns}, e.hiring_brief AS brief,
      e.notice_version AS "noticeVersion", e.privacy_acknowledged_at AS "privacyAcknowledgedAt",
      e.assigned_staff_id AS "assignedStaffId" ${fromEnquiry}
      WHERE e.id = $1 ${lock ? 'FOR UPDATE OF e' : ''}`, [id]);
    if (!rows[0]) throw missing();
    return rows[0];
  }

  async function assignSubmission(staff: Staff, id: string, assigneeId: string | null, requestId: string) {
    return withTransaction(pool, async db => {
      const current = await submission(id, db, true);
      if (current.status === 'closed' || current.status === 'converted') throw conflict('This submission is no longer open for assignment.');
      if (current.assignedStaffId === assigneeId) return current;
      if (assigneeId && !(await db.query("SELECT id FROM recruitment.staff WHERE id = $1 AND state = 'active'", [assigneeId])).rowCount) {
        throw missing();
      }
      await db.query('UPDATE recruitment.corporate_enquiries SET assigned_staff_id = $2, updated_at = now() WHERE id = $1', [id, assigneeId]);
      await audit(db, staff, requestId, assigneeId ? 'enquiry.assigned' : 'enquiry.unassigned', 'enquiry', id);
      return { ...current, assignedStaffId: assigneeId };
    });
  }

  async function submissionNotes(id: string, page: Page) {
    await enquiry(id);
    return (await pool.query<PageRow & { body: string; author: string | null; createdAt: Date }>(`
      SELECT n.id, n.body, s.display_name AS author, n.created_at AS "createdAt", n.created_at::text AS "pageTime"
      FROM recruitment.enquiry_notes n LEFT JOIN recruitment.staff s ON s.id = n.author_id
      WHERE n.enquiry_id = $4 ${pageClause('n')}`, [...page, id])).rows;
  }

  async function addSubmissionNote(staff: Staff, id: string, body: string, requestId: string) {
    await withTransaction(pool, async db => {
      const current = await submission(id, db, true);
      if (current.status === 'closed') throw conflict('This submission is archived.');
      await db.query('INSERT INTO recruitment.enquiry_notes (enquiry_id, author_id, body) VALUES ($1, $2, $3)', [id, staff.id, body]);
      await audit(db, staff, requestId, 'enquiry.note_added', 'enquiry', id);
    });
  }
  async function enquiry(id: string, db: pg.Pool | pg.PoolClient = pool, lock = false) {
    const { rows } = await db.query<Enquiry>(`SELECT ${enquiryColumns} ${fromEnquiry}
      WHERE e.id = $1 ${lock ? 'FOR UPDATE OF e' : ''}`, [id]);
    if (!rows[0]) throw missing();
    return rows[0];
  }

  async function enquiries(page: Page, status?: EnquiryStatus) {
    return (await pool.query<Enquiry & PageRow>(`SELECT ${enquiryColumns}, e.created_at::text AS "pageTime"
      ${fromEnquiry} WHERE ($4::recruitment.enquiry_state IS NULL OR e.state = $4)
      ${pageClause('e')}`, [...page, status ?? null])).rows;
  }

  async function review(staff: Staff, id: string, status: EnquiryStatus, requestId: string) {
    return withTransaction(pool, async db => {
      const current = await enquiry(id, db, true);
      if (current.status === status) return current;
      if (!enquiryTransitions[current.status].includes(status)) throw conflict('This enquiry status change is unavailable.');
      await db.query('UPDATE recruitment.corporate_enquiries SET state = $2, updated_at = now() WHERE id = $1', [id, status]);
      await audit(db, staff, requestId, 'enquiry.' + status, 'enquiry', id);
      return { ...current, status };
    });
  }

  async function requirement(staff: Staff, id: string, db: pg.Pool | pg.PoolClient = pool, lock = false) {
    const { rows } = await db.query<Requirement>(`SELECT ${requirementColumns} FROM recruitment.hiring_requirements r
      WHERE r.id = $3 AND ${assignedRequirement('r.id')} ${lock ? 'FOR UPDATE OF r' : ''}`, [...viewer(staff), id]);
    if (!rows[0]) throw missing();
    return rows[0];
  }

  async function convert(staff: Staff, id: string, input: Conversion, requestId: string) {
    const fingerprint = createHash('sha256').update(JSON.stringify([
      input.existingCompanyId?.toLowerCase() ?? null, input.title, input.details, input.headcount,
    ])).digest('hex');
    return withTransaction(pool, async db => {
      const current = await submission(id, db, true);
      if (current.status === 'converted') {
        // Read after acquiring the enquiry lock so concurrent matching conversions can replay.
        const { rows } = await db.query<Requirement & { conversion_fingerprint: string }>(
          `SELECT ${requirementColumns}, r.conversion_fingerprint FROM recruitment.hiring_requirements r
           WHERE r.source_enquiry_id = $1`, [id]);
        const converted = rows[0];
        if (!converted || converted.conversion_fingerprint !== fingerprint) {
          throw conflict('This enquiry has already been converted with different details.');
        }
        const { conversion_fingerprint: _fingerprint, ...item } = converted;
        return { item, created: false };
      }
      if (current.status !== 'confirmed') throw conflict('Confirm the enquiry before converting it.');
      let companyId = input.existingCompanyId;
      if (companyId) {
        const match = await db.query('SELECT id FROM recruitment.companies WHERE id = $1 AND active FOR SHARE', [companyId]);
        if (!match.rowCount) throw missing();
      } else {
        const inserted = await db.query<{ id: string }>(`INSERT INTO recruitment.companies
          (display_name, contact_email, contact_phone) VALUES ($1, $2, $3) RETURNING id`,
        [current.companyName, current.businessEmail, current.phone]);
        companyId = inserted.rows[0]!.id;
      }
      const created = await db.query<Requirement>(`INSERT INTO recruitment.hiring_requirements AS r
        (company_id, source_enquiry_id, conversion_fingerprint, title, details, headcount, owner_staff_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${requirementColumns}`,
      [companyId, id, fingerprint, input.title, input.details, input.headcount, staff.id]);
      const item = created.rows[0]!;
      await db.query(`UPDATE recruitment.corporate_enquiries
        SET state = 'converted', company_id = $2, updated_at = now() WHERE id = $1`, [id, companyId]);
      await audit(db, staff, requestId, 'enquiry.converted', 'enquiry', id);
      await audit(db, staff, requestId, 'requirement.created', 'requirement', item.id);
      if (current.assignedStaffId) {
        const assignment = await db.query(`INSERT INTO recruitment.requirement_assignments (requirement_id, staff_id, granted_by)
          SELECT $1, id, $3 FROM recruitment.staff WHERE id = $2 AND state = 'active'`, [item.id, current.assignedStaffId, staff.id]);
        if (assignment.rowCount) await audit(db, staff, requestId, 'requirement.assigned', 'requirement', item.id);
      }
      return { item, created: true };
    });
  }

  async function companies(page: Page) {
    return (await pool.query<PageRow & { displayName: string }>(`SELECT c.id, c.display_name AS "displayName",
      c.created_at::text AS "pageTime" FROM recruitment.companies c WHERE c.active ${pageClause('c')}`, [...page])).rows;
  }

  async function createCompany(staff: Staff, name: string, requestId: string) {
    return withTransaction(pool, async db => {
      const result = await db.query<{ id: string; displayName: string }>(`INSERT INTO recruitment.companies (display_name)
        VALUES ($1) RETURNING id, display_name AS "displayName"`, [name]);
      await audit(db, staff, requestId, 'company.created', 'company', result.rows[0]!.id);
      return result.rows[0]!;
    });
  }

  async function requirements(staff: Staff, page: Page, status?: RequirementStatus) {
    return (await pool.query<Requirement & PageRow>(`SELECT ${requirementColumns}, r.created_at::text AS "pageTime"
      FROM recruitment.hiring_requirements r WHERE ${assignedRequirement('r.id')}
      AND ($6::recruitment.requirement_state IS NULL OR r.state = $6) ${pageClause('r', 3)}`,
    [...viewer(staff), ...page, status ?? null])).rows;
  }

  async function createRequirement(staff: Staff, companyId: string, input: RequirementInput, requestId: string) {
    return withTransaction(pool, async db => {
      const { rows } = await db.query<Requirement>(`INSERT INTO recruitment.hiring_requirements AS r
        (company_id, title, details, headcount, owner_staff_id)
        SELECT c.id, $2, $3, $4, $5 FROM recruitment.companies c WHERE c.id = $1 AND c.active
        RETURNING ${requirementColumns}`, [companyId, input.title, input.details, input.headcount, staff.id]);
      if (!rows[0]) throw missing();
      await audit(db, staff, requestId, 'requirement.created', 'requirement', rows[0].id);
      return rows[0];
    });
  }

  async function updateRequirement(staff: Staff, id: string, patch: RequirementPatch, requestId: string) {
    return withTransaction(pool, async db => {
      const current = await requirement(staff, id, db, true);
      if (patch.status && patch.status !== current.status && !requirementTransitions[current.status].includes(patch.status)) {
        throw conflict('This hiring requirement status change is unavailable.');
      }
      const update = await db.query<Requirement>(`UPDATE recruitment.hiring_requirements r SET
        title = coalesce($2, title), details = coalesce($3, details), headcount = coalesce($4, headcount),
        state = coalesce($5, state), updated_at = now() WHERE r.id = $1
        RETURNING ${requirementColumns}`, [id, patch.title ?? null, patch.details ?? null, patch.headcount ?? null, patch.status ?? null]);
      await audit(db, staff, requestId, 'requirement.updated', 'requirement', id);
      return update.rows[0]!;
    });
  }

  async function assignments(id: string, page: Page) {
    return (await pool.query<PageRow & { staffId: string; displayName: string }>(
      `SELECT a.id, a.staff_id AS "staffId", s.display_name AS "displayName", a.created_at::text AS "pageTime"
       FROM recruitment.requirement_assignments a JOIN recruitment.staff s ON s.id = a.staff_id
       WHERE a.requirement_id = $4 ${pageClause('a')}`, [...page, id])).rows;
  }

  async function changeAssignment(staff: Staff, id: string, assigneeId: string, add: boolean, requestId: string) {
    await withTransaction(pool, async db => {
      await requirement(staff, id, db, true);
      if (add && !(await db.query("SELECT id FROM recruitment.staff WHERE id = $1 AND state = 'active'", [assigneeId])).rowCount) {
        throw missing();
      }
      const change = add
        ? await db.query(`INSERT INTO recruitment.requirement_assignments (requirement_id, staff_id, granted_by)
          VALUES ($1, $2, $3) ON CONFLICT (requirement_id, staff_id) DO NOTHING`, [id, assigneeId, staff.id])
        : await db.query(`DELETE FROM recruitment.requirement_assignments WHERE requirement_id = $1 AND staff_id = $2`,
          [id, assigneeId]);
      if (change.rowCount) await audit(db, staff, requestId,
        add ? 'requirement.assigned' : 'requirement.unassigned', 'requirement', id);
    });
  }

  return {
    enquiry, enquiries, review, convert, companies, createCompany,
    submission, assignSubmission, submissionNotes, addSubmissionNote,
    requirement, requirements, createRequirement, updateRequirement, assignments, changeAssignment,
  };
}
