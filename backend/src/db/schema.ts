import { sql } from 'drizzle-orm';
import {
  boolean, check, date, foreignKey, index, integer, jsonb, numeric, pgSchema, primaryKey,
  text, timestamp, unique, uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

export const recruitment = pgSchema('recruitment');

export const staffRole = recruitment.enum('staff_role', ['owner', 'admin', 'recruiter']);
export const staffState = recruitment.enum('staff_state', ['invited', 'active', 'inactive']);
export const sessionStage = recruitment.enum('session_stage', ['pre_auth', 'mfa', 'recovery', 'invitation', 'authorized']);
export const candidateState = recruitment.enum('candidate_state', ['active', 'restricted', 'purging']);
export const resumeState = recruitment.enum('resume_state', ['pending', 'scanning', 'approved', 'rejected', 'purging', 'deleted']);
export const enquiryState = recruitment.enum('enquiry_state', ['new', 'reviewing', 'confirmed', 'closed', 'converted']);
export const requirementState = recruitment.enum('requirement_state', ['draft', 'open', 'paused', 'filled', 'closed']);
export const applicationState = recruitment.enum('application_state', ['new', 'screening', 'shortlisted', 'interview', 'offered', 'placed', 'closed']);
export const privacyKind = recruitment.enum('privacy_kind', ['access', 'correction', 'withdrawal', 'deletion']);
export const privacyState = recruitment.enum('privacy_state', ['awaiting_verification', 'verified', 'in_review', 'resolved', 'denied']);
export const jobState = recruitment.enum('job_state', ['pending', 'running', 'succeeded', 'dead']);
export const jobKind = recruitment.enum('job_kind', [
  'resume_scan', 'storage_reconcile', 'orphan_cleanup', 'enquiry_notification',
  'retention', 'privacy_verification', 'privacy_processing', 'operational_alert',
  'staff_invitation', 'staff_revocation', 'candidate_purge', 'resume_extract',
]);
export const submissionKind = recruitment.enum('submission_kind', ['candidate', 'enquiry', 'privacy']);
export const submissionState = recruitment.enum('submission_state', ['reserved', 'accepted', 'retryable']);
export const auditOutcome = recruitment.enum('audit_outcome', ['success', 'denied', 'failure']);

const id = () => uuid('id').defaultRandom().primaryKey();
const time = (name: string) => timestamp(name, { withTimezone: true });
const created = () => time('created_at').defaultNow().notNull();
const updated = () => time('updated_at').defaultNow().notNull();
const sha256 = (name: string) => varchar(name, { length: 64 });

export const schemaMetadata = recruitment.table('schema_metadata', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull(),
}, (table) => [
  check('schema_metadata_singleton', sql`${table.id} = 1`),
  check('schema_metadata_version_positive', sql`${table.version} > 0`),
]);

export const staff = recruitment.table('staff', {
  id: id(),
  providerUserId: uuid('provider_user_id').unique(),
  email: varchar('email', { length: 254 }).unique(),
  loginIdentifier: varchar('login_identifier', { length: 80 }).unique(),
  displayName: varchar('display_name', { length: 120 }).notNull(),
  role: staffRole('role').notNull(),
  state: staffState('state').default('invited').notNull(),
  invitationRef: uuid('invitation_ref').unique(),
  invitedBy: uuid('invited_by').references((): AnyPgColumn => staff.id),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('staff_active_has_identity', sql`${table.state} <> 'active' OR ${table.providerUserId} IS NOT NULL`),
  check('staff_email_normalized', sql`${table.email} IS NULL OR ${table.email} = lower(${table.email})`),
  check('staff_login_normalized', sql`${table.loginIdentifier} IS NULL OR ${table.loginIdentifier} ~ '^[a-z0-9][a-z0-9._-]{2,79}$'`),
  index('staff_state_role_idx').on(table.state, table.role),
]);

export const staffSessions = recruitment.table('staff_sessions', {
  id: id(),
  sessionIdentifier: varchar('session_identifier', { length: 255 }).notNull().unique(),
  staffId: uuid('staff_id').references(() => staff.id),
  stage: sessionStage('stage').notNull(),
  encryptedProviderTokens: text('encrypted_provider_tokens'),
  providerSessionId: uuid('provider_session_id'),
  csrfTokenDigest: sha256('csrf_token_digest').notNull(),
  recentMfaAt: time('recent_mfa_at'),
  idleExpiresAt: time('idle_expires_at').notNull(),
  absoluteExpiresAt: time('absolute_expires_at').notNull(),
  revokedAt: time('revoked_at'),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('staff_sessions_expiry_order', sql`${table.createdAt} <= ${table.idleExpiresAt} AND ${table.idleExpiresAt} <= ${table.absoluteExpiresAt}`),
  check('staff_sessions_authorized_has_identity', sql`${table.stage} <> 'authorized' OR (${table.staffId} IS NOT NULL AND ${table.recentMfaAt} IS NOT NULL)`),
  index('staff_sessions_staff_idx').on(table.staffId),
  index('staff_sessions_expiry_idx').on(table.idleExpiresAt),
]);

export const candidates = recruitment.table('candidates', {
  id: id(),
  fullName: varchar('full_name', { length: 120 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  phone: varchar('phone', { length: 16 }).notNull(),
  location: varchar('location', { length: 160 }).notNull(),
  experienceYears: numeric('experience_years', { precision: 3, scale: 1, mode: 'number' }),
  preferredRole: varchar('preferred_role', { length: 160 }),
  qualifications: varchar('qualifications', { length: 1000 }),
  talentProfile: jsonb('talent_profile'),
  sourceJobSlug: varchar('source_job_slug', { length: 64 }),
  state: candidateState('state').default('active').notNull(),
  retentionDueAt: time('retention_due_at').notNull(),
  holdUntil: time('hold_until'),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('candidates_experience_range', sql`${table.experienceYears} BETWEEN 0 AND 80 AND mod(${table.experienceYears} * 2, 1) = 0`),
  check('candidates_application_fields', sql`(${table.talentProfile} IS NULL AND ${table.experienceYears} IS NOT NULL AND ${table.preferredRole} IS NOT NULL) OR (${table.talentProfile} IS NOT NULL AND ${table.experienceYears} IS NULL AND jsonb_typeof(${table.talentProfile}) = 'object' AND ${table.talentProfile} ?& ARRAY['relocation', 'experienceBand', 'noticePeriod', 'keySkills', 'accuracyConfirmed'] AND ${table.talentProfile}->'accuracyConfirmed' = 'true'::jsonb)`),
  check('candidates_phone_e164', sql`${table.phone} ~ '^[+][1-9][0-9]{6,14}$'`),
  check('candidates_source_job_slug_format', sql`${table.sourceJobSlug} IS NULL OR ${table.sourceJobSlug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  index('candidates_email_idx').on(table.email),
  index('candidates_phone_idx').on(table.phone),
  index('candidates_listing_idx').on(table.createdAt.desc(), table.id.desc()),
  index('candidates_state_listing_idx').on(table.state, table.createdAt.desc(), table.id.desc()),
  index('candidates_retention_idx').on(table.retentionDueAt),
  index('candidates_professional_search_idx').using('gin', sql`to_tsvector('simple'::regconfig, coalesce(${table.preferredRole}, '') || ' ' || ${table.location} || ' ' || coalesce(${table.qualifications}, '') || ' ' || coalesce(${table.talentProfile}->>'keySkills', ''))`),
]);

export const websiteDailyMetrics = recruitment.table('website_daily_metrics', {
  day: date('day').notNull(),
  event: varchar('event', { length: 32 }).notNull(),
  context: varchar('context', { length: 16 }).notNull(),
  total: integer('total').default(0).notNull(),
}, (table) => [
  primaryKey({ columns: [table.day, table.event, table.context], name: 'website_daily_metrics_pkey' }),
  check('website_daily_metrics_total_check', sql`${table.total} >= 0`),
  check('website_daily_metrics_event_check', sql`${table.event} IN ('page_view','cta_click','job_interaction','form_started','form_abandoned','upload_failure','submission_failure')`),
  check('website_daily_metrics_context_check', sql`${table.context} IN ('home','about','apply','employers','contact','privacy','application','enquiry','site','job')`),
]);

export const resumeObjects = recruitment.table('resume_objects', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  quarantineKey: varchar('quarantine_key', { length: 255 }).unique(),
  approvedKey: varchar('approved_key', { length: 255 }).unique(),
  digest: sha256('sha256').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  mediaType: varchar('media_type', { length: 100 }).default('application/pdf').notNull(),
  state: resumeState('state').default('pending').notNull(),
  scanVersion: varchar('scan_version', { length: 80 }),
  verdictAt: time('verdict_at'),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  unique('resume_objects_candidate_id_key').on(table.candidateId, table.id),
  uniqueIndex('resume_objects_approved_digest_idx').on(table.candidateId, table.digest).where(sql`${table.state} = 'approved'`),
  check('resume_objects_document', sql`${table.mediaType} IN ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') AND ${table.sizeBytes} BETWEEN 1 AND 5000000`),
  check('resume_objects_sha256', sql`${table.digest} ~ '^[a-f0-9]{64}$'`),
  check('resume_objects_pending_key', sql`${table.state} NOT IN ('pending', 'scanning') OR ${table.quarantineKey} IS NOT NULL`),
  check('resume_objects_approval_verdict', sql`${table.state} <> 'approved' OR (${table.approvedKey} IS NOT NULL AND ${table.verdictAt} IS NOT NULL AND ${table.scanVersion} IS NOT NULL)`),
]);

export const resumeExtractions = recruitment.table('resume_extractions', {
  objectId: uuid('object_id').primaryKey().references(() => resumeObjects.id, { onDelete: 'cascade' }),
  digest: sha256('source_sha256').notNull(),
  parserVersion: varchar('parser_version', { length: 40 }).notNull(),
  state: varchar('state', { length: 20 }).notNull(),
  skills: text('skills').array().notNull(),
  createdAt: created(),
}, table => [
  check('resume_extractions_state', sql`(${table.state} = 'indexed' AND cardinality(${table.skills}) BETWEEN 1 AND 25) OR (${table.state} = 'needs_review' AND cardinality(${table.skills}) = 0)`),
  check('resume_extractions_digest', sql`${table.digest} ~ '^[a-f0-9]{64}$'`),
  index('resume_extractions_skills_idx').using('gin', table.skills),
]);

export const resumes = recruitment.table('resumes', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  objectId: uuid('object_id').notNull(),
  version: integer('version').notNull(),
  createdAt: created(),
}, (table) => [
  unique('resumes_candidate_version_key').on(table.candidateId, table.version),
  foreignKey({
    name: 'resumes_candidate_owns_object',
    columns: [table.candidateId, table.objectId],
    foreignColumns: [resumeObjects.candidateId, resumeObjects.id],
  }),
  check('resumes_positive_version', sql`${table.version} > 0`),
  index('resumes_object_idx').on(table.objectId),
]);

export const companies = recruitment.table('companies', {
  id: id(),
  displayName: varchar('display_name', { length: 160 }).notNull(),
  verifiedDomain: varchar('verified_domain', { length: 253 }),
  active: boolean('active').default(true).notNull(),
  contactEmail: varchar('contact_email', { length: 254 }),
  contactPhone: varchar('contact_phone', { length: 16 }),
  createdAt: created(),
  updatedAt: updated(),
});

export const corporateEnquiries = recruitment.table('corporate_enquiries', {
  id: id(),
  companyId: uuid('company_id').references(() => companies.id),
  companyName: varchar('company_name', { length: 160 }).notNull(),
  contactName: varchar('contact_name', { length: 120 }).notNull(),
  businessEmail: varchar('business_email', { length: 254 }).notNull(),
  phone: varchar('phone', { length: 16 }).notNull(),
  estimatedHiringVolume: integer('estimated_hiring_volume').notNull(),
  requirementDetails: varchar('requirement_details', { length: 4000 }).notNull(),
  hiringBrief: jsonb('hiring_brief'),
  noticeVersion: varchar('notice_version', { length: 50 }),
  privacyAcknowledgedAt: timestamp('privacy_acknowledged_at', { withTimezone: true }),
  assignedStaffId: uuid('assigned_staff_id').references(() => staff.id, { onDelete: 'set null' }),
  state: enquiryState('state').default('new').notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('corporate_enquiries_hiring_volume', sql`${table.estimatedHiringVolume} BETWEEN 1 AND 10000`),
  check('corporate_enquiries_phone_e164', sql`${table.phone} ~ '^[+][1-9][0-9]{6,14}$'`),
  check('corporate_enquiries_converted_company', sql`${table.state} <> 'converted' OR ${table.companyId} IS NOT NULL`),
  check('corporate_enquiries_brief_notice', sql`num_nonnulls(${table.hiringBrief}, ${table.noticeVersion}, ${table.privacyAcknowledgedAt}) IN (0, 3) AND (${table.hiringBrief} IS NULL OR jsonb_typeof(${table.hiringBrief}) = 'object')`),
  index('corporate_enquiries_state_created_idx').on(table.state, table.createdAt.desc(), table.id.desc()),
  index('corporate_enquiries_created_idx').on(table.createdAt.desc(), table.id.desc()),
]);

export const enquiryNotes = recruitment.table('enquiry_notes', {
  id: id(),
  enquiryId: uuid('enquiry_id').notNull().references(() => corporateEnquiries.id, { onDelete: 'cascade' }),
  authorId: uuid('author_id').references(() => staff.id, { onDelete: 'set null' }),
  body: varchar('body', { length: 2000 }).notNull(),
  createdAt: created(),
}, table => [index('enquiry_notes_page_idx').on(table.enquiryId, table.createdAt.desc(), table.id.desc())]);

export const hiringRequirements = recruitment.table('hiring_requirements', {
  id: id(),
  companyId: uuid('company_id').notNull().references(() => companies.id),
  sourceEnquiryId: uuid('source_enquiry_id').unique().references(() => corporateEnquiries.id),
  conversionFingerprint: sha256('conversion_fingerprint'),
  title: varchar('title', { length: 160 }).notNull(),
  details: varchar('details', { length: 4000 }).notNull(),
  headcount: integer('headcount').notNull(),
  ownerStaffId: uuid('owner_staff_id').notNull().references(() => staff.id),
  state: requirementState('state').default('draft').notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('hiring_requirements_headcount', sql`${table.headcount} BETWEEN 1 AND 10000`),
  check('hiring_requirements_conversion_pair', sql`(${table.sourceEnquiryId} IS NULL) = (${table.conversionFingerprint} IS NULL)`),
  index('hiring_requirements_company_idx').on(table.companyId),
  index('hiring_requirements_state_idx').on(table.state, table.createdAt.desc(), table.id.desc()),
]);

export const applications = recruitment.table('applications', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  requirementId: uuid('requirement_id').notNull().references(() => hiringRequirements.id),
  assignedStaffId: uuid('assigned_staff_id').references(() => staff.id),
  status: applicationState('status').default('new').notNull(),
  version: integer('version').default(1).notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  unique('applications_candidate_requirement_key').on(table.candidateId, table.requirementId),
  check('applications_positive_version', sql`${table.version} > 0`),
  index('applications_requirement_status_idx').on(table.requirementId, table.status, table.updatedAt.desc()),
  index('applications_candidate_idx').on(table.candidateId, table.createdAt.desc()),
]);

export const candidateAssignments = recruitment.table('candidate_assignments', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  staffId: uuid('staff_id').notNull().references(() => staff.id),
  grantedBy: uuid('granted_by').notNull().references(() => staff.id),
  createdAt: created(),
}, (table) => [
  unique('candidate_assignments_resource_staff_key').on(table.candidateId, table.staffId),
  index('candidate_assignments_staff_idx').on(table.staffId, table.candidateId),
]);

export const requirementAssignments = recruitment.table('requirement_assignments', {
  id: id(),
  requirementId: uuid('requirement_id').notNull().references(() => hiringRequirements.id),
  staffId: uuid('staff_id').notNull().references(() => staff.id),
  grantedBy: uuid('granted_by').notNull().references(() => staff.id),
  createdAt: created(),
}, (table) => [
  unique('requirement_assignments_resource_staff_key').on(table.requirementId, table.staffId),
  index('requirement_assignments_staff_idx').on(table.staffId, table.requirementId),
]);

export const candidateNotes = recruitment.table('candidate_notes', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  authorId: uuid('author_id').notNull().references(() => staff.id),
  requirementId: uuid('requirement_id'),
  body: varchar('body', { length: 2000 }).notNull(),
  createdAt: created(),
}, (table) => [
  foreignKey({
    name: 'candidate_notes_scoped_application',
    columns: [table.candidateId, table.requirementId],
    foreignColumns: [applications.candidateId, applications.requirementId],
  }),
  check('candidate_notes_nonempty', sql`length(btrim(${table.body})) > 0`),
  index('candidate_notes_candidate_created_idx').on(table.candidateId, table.createdAt.desc()),
]);

export const statusHistory = recruitment.table('status_history', {
  id: id(),
  applicationId: uuid('application_id').notNull().references(() => applications.id),
  actorId: uuid('actor_id').references(() => staff.id),
  fromStatus: applicationState('from_status'),
  toStatus: applicationState('to_status').notNull(),
  createdAt: created(),
}, (table) => [
  check('status_history_changed', sql`${table.fromStatus} IS DISTINCT FROM ${table.toStatus}`),
  index('status_history_application_created_idx').on(table.applicationId, table.createdAt.desc()),
]);

export const noticeVersions = recruitment.table('notice_versions', {
  id: id(),
  version: varchar('version', { length: 40 }).notNull(),
  locale: varchar('locale', { length: 16 }).notNull(),
  purpose: varchar('purpose', { length: 80 }).notNull(),
  noticeText: text('notice_text').notNull(),
  publishedAt: time('published_at').notNull(),
}, (table) => [
  unique('notice_versions_version_locale_purpose_key').on(table.version, table.locale, table.purpose),
  unique('notice_versions_id_purpose_key').on(table.id, table.purpose),
  check('notice_versions_text_length', sql`length(${table.noticeText}) BETWEEN 1 AND 12000`),
]);

export const consentRecords = recruitment.table('consent_records', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().references(() => candidates.id),
  noticeVersionId: uuid('notice_version_id').notNull(),
  purpose: varchar('purpose', { length: 80 }).notNull(),
  granted: boolean('granted').notNull(),
  noticeAcknowledged: boolean('notice_acknowledged').notNull(),
  createdAt: created(),
}, (table) => [
  foreignKey({
    name: 'consent_records_notice_purpose',
    columns: [table.noticeVersionId, table.purpose],
    foreignColumns: [noticeVersions.id, noticeVersions.purpose],
  }),
  index('consent_records_candidate_created_idx').on(table.candidateId, table.createdAt.desc()),
]);

export const privacyRequests = recruitment.table('privacy_requests', {
  id: id(),
  candidateId: uuid('candidate_id').references(() => candidates.id, { onDelete: 'set null' }),
  reviewerId: uuid('reviewer_id').references(() => staff.id),
  kind: privacyKind('kind').notNull(),
  state: privacyState('state').default('awaiting_verification').notNull(),
  deliveryRouteRef: uuid('delivery_route_ref'),
  verifiedAt: time('verified_at'),
  dueAt: time('due_at').notNull(),
  resolutionCode: varchar('resolution_code', { length: 80 }),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  check('privacy_requests_verification_state', sql`${table.state} NOT IN ('verified', 'in_review', 'resolved') OR ${table.verifiedAt} IS NOT NULL`),
  index('privacy_requests_state_due_idx').on(table.state, table.dueAt),
  index('privacy_requests_candidate_idx').on(table.candidateId),
  index('privacy_cases_reviewer_idx').on(table.reviewerId, table.createdAt.desc(), table.id.desc())
    .where(sql`${table.verifiedAt} IS NOT NULL`),
]);

export const privacyVerificationChallenges = recruitment.table('privacy_verification_challenges', {
  id: id(),
  privacyRequestId: uuid('privacy_request_id').notNull().references(() => privacyRequests.id),
  tokenDigest: sha256('token_digest').notNull().unique(),
  expiresAt: time('expires_at').notNull(),
  usedAt: time('used_at'),
  attempts: integer('attempts').default(0).notNull(),
  createdAt: created(),
}, (table) => [
  check('privacy_challenge_attempts', sql`${table.attempts} >= 0`),
  check('privacy_challenge_expiry', sql`${table.expiresAt} > ${table.createdAt}`),
  index('privacy_challenge_expiry_idx').on(table.expiresAt),
]);

export const auditLogs = recruitment.table('audit_logs', {
  id: id(),
  actorId: uuid('actor_id').references(() => staff.id),
  systemActor: varchar('system_actor', { length: 80 }),
  action: varchar('action', { length: 100 }).notNull(),
  resourceType: varchar('resource_type', { length: 80 }).notNull(),
  resourceId: uuid('resource_id'),
  outcome: auditOutcome('outcome').notNull(),
  requestId: varchar('request_id', { length: 80 }).notNull(),
  metadata: jsonb('metadata').$type<Record<string, string | number | boolean>>().default({}).notNull(),
  occurredAt: time('occurred_at').defaultNow().notNull(),
}, (table) => [
  check('audit_logs_actor_kind', sql`num_nonnulls(${table.actorId}, ${table.systemActor}) = 1`),
  check('audit_logs_metadata_object', sql`jsonb_typeof(${table.metadata}) = 'object'`),
  index('audit_logs_time_idx').on(table.occurredAt.desc(), table.id.desc()),
  index('audit_logs_actor_idx').on(table.actorId, table.occurredAt.desc()),
  index('audit_logs_resource_idx').on(table.resourceType, table.resourceId, table.occurredAt.desc()),
]);

export const backgroundJobs = recruitment.table('background_jobs', {
  id: id(),
  kind: jobKind('kind').notNull(),
  objectId: uuid('object_id').references(() => resumeObjects.id, { onDelete: 'set null' }),
  payloadVersion: integer('payload_version').default(1).notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().default({}).notNull(),
  dedupeKey: varchar('dedupe_key', { length: 160 }).notNull(),
  state: jobState('state').default('pending').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  runAfter: time('run_after').defaultNow().notNull(),
  leaseToken: uuid('lease_token'),
  leaseExpiresAt: time('lease_expires_at'),
  lastErrorCode: varchar('last_error_code', { length: 64 }),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  unique('background_jobs_kind_dedupe_key').on(table.kind, table.dedupeKey),
  check('background_jobs_payload', sql`jsonb_typeof(${table.payload}) = 'object' AND ${table.payloadVersion} > 0 AND ${table.attempts} >= 0`),
  check('background_jobs_lease_state', sql`num_nonnulls(${table.leaseToken}, ${table.leaseExpiresAt}) = CASE WHEN ${table.state} = 'running' THEN 2 ELSE 0 END`),
  index('background_jobs_runnable_idx').on(table.runAfter, table.id).where(sql`${table.state} = 'pending'`),
  index('background_jobs_stale_lease_idx').on(table.leaseExpiresAt).where(sql`${table.state} = 'running'`),
]);

export const submissionRequests = recruitment.table('submission_requests', {
  id: id(),
  operation: submissionKind('operation').notNull(),
  keyDigest: sha256('key_digest').notNull(),
  fingerprint: sha256('fingerprint').notNull(),
  state: submissionState('state').notNull(),
  leaseToken: uuid('lease_token'),
  leaseExpiresAt: time('lease_expires_at'),
  expiresAt: time('expires_at').notNull(),
  candidateId: uuid('candidate_id').unique().references(() => candidates.id),
  enquiryId: uuid('enquiry_id').unique().references(() => corporateEnquiries.id),
  privacyRequestId: uuid('privacy_request_id').unique().references(() => privacyRequests.id),
  temporaryObjectKey: varchar('temporary_object_key', { length: 255 }),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  unique('submission_requests_operation_key').on(table.operation, table.keyDigest),
  check('submission_requests_lease_state', sql`num_nonnulls(${table.leaseToken}, ${table.leaseExpiresAt}) = CASE WHEN ${table.state} = 'reserved' THEN 2 ELSE 0 END`),
  check('submission_requests_receipt_state', sql`
    num_nonnulls(${table.candidateId}, ${table.enquiryId}, ${table.privacyRequestId}) <= CASE WHEN ${table.state} = 'accepted' THEN 1 ELSE 0 END
    AND (${table.candidateId} IS NULL OR ${table.operation} = 'candidate')
    AND (${table.enquiryId} IS NULL OR ${table.operation} = 'enquiry')
    AND (${table.privacyRequestId} IS NULL OR ${table.operation} = 'privacy')
    AND (${table.state} <> 'accepted' OR ${table.operation} = 'privacy' OR num_nonnulls(${table.candidateId}, ${table.enquiryId}) = 1)
  `),
  index('submission_requests_expiry_idx').on(table.expiresAt),
]);

export const rateLimitWindows = recruitment.table('rate_limit_windows', {
  id: id(),
  scope: varchar('scope', { length: 80 }).notNull(),
  keyDigest: sha256('key_digest').notNull(),
  windowExpiresAt: time('window_expires_at').notNull(),
  count: integer('count').default(1).notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (table) => [
  unique('rate_limit_windows_bucket_key').on(table.scope, table.keyDigest, table.windowExpiresAt),
  check('rate_limit_windows_positive_count', sql`${table.count} > 0`),
  index('rate_limit_windows_expiry_idx').on(table.windowExpiresAt),
]);

export const deletionMarkers = recruitment.table('deletion_markers', {
  id: id(),
  candidateId: uuid('candidate_id').notNull().unique(),
  purgedAt: time('purged_at').notNull(),
  retainUntil: time('retain_until').notNull(),
}, (table) => [
  check('deletion_markers_expiry', sql`${table.retainUntil} > ${table.purgedAt}`),
]);

export const retentionPolicy = recruitment.table('retention_policy', {
  id: id(),
  version: integer('version').notNull().unique(),
  noticeVersionId: uuid('notice_version_id').notNull().references(() => noticeVersions.id),
  candidateDays: integer('candidate_days').notNull(),
  auditDays: integer('audit_days').notNull(),
  backupDays: integer('backup_days').notNull(),
  changedBy: uuid('changed_by').notNull().references(() => staff.id),
  effectiveAt: time('effective_at').notNull(),
  createdAt: created(),
}, (table) => [
  check('retention_policy_bounds', sql`${table.version} > 0 AND ${table.candidateDays} BETWEEN 1 AND 3650 AND ${table.auditDays} BETWEEN 1 AND 3650 AND ${table.backupDays} BETWEEN 1 AND 3650`),
  index('retention_policy_effective_idx').on(table.effectiveAt.desc(), table.version.desc()),
]);
