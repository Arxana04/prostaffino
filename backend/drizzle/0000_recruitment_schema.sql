CREATE SCHEMA "recruitment";
--> statement-breakpoint
CREATE TYPE "recruitment"."application_state" AS ENUM('new', 'screening', 'shortlisted', 'interview', 'offered', 'placed', 'closed');--> statement-breakpoint
CREATE TYPE "recruitment"."audit_outcome" AS ENUM('success', 'denied', 'failure');--> statement-breakpoint
CREATE TYPE "recruitment"."candidate_state" AS ENUM('active', 'restricted', 'purging');--> statement-breakpoint
CREATE TYPE "recruitment"."enquiry_state" AS ENUM('new', 'reviewing', 'confirmed', 'closed', 'converted');--> statement-breakpoint
CREATE TYPE "recruitment"."job_kind" AS ENUM('resume_scan', 'storage_reconcile', 'orphan_cleanup', 'enquiry_notification', 'retention', 'privacy_verification', 'privacy_processing', 'operational_alert', 'staff_invitation', 'staff_revocation', 'candidate_purge');--> statement-breakpoint
CREATE TYPE "recruitment"."job_state" AS ENUM('pending', 'running', 'succeeded', 'dead');--> statement-breakpoint
CREATE TYPE "recruitment"."privacy_kind" AS ENUM('access', 'correction', 'withdrawal', 'deletion');--> statement-breakpoint
CREATE TYPE "recruitment"."privacy_state" AS ENUM('awaiting_verification', 'verified', 'in_review', 'resolved', 'denied');--> statement-breakpoint
CREATE TYPE "recruitment"."requirement_state" AS ENUM('draft', 'open', 'paused', 'filled', 'closed');--> statement-breakpoint
CREATE TYPE "recruitment"."resume_state" AS ENUM('pending', 'scanning', 'approved', 'rejected', 'purging', 'deleted');--> statement-breakpoint
CREATE TYPE "recruitment"."session_stage" AS ENUM('pre_auth', 'mfa', 'recovery', 'invitation', 'authorized');--> statement-breakpoint
CREATE TYPE "recruitment"."staff_role" AS ENUM('owner', 'admin', 'recruiter');--> statement-breakpoint
CREATE TYPE "recruitment"."staff_state" AS ENUM('invited', 'active', 'inactive');--> statement-breakpoint
CREATE TYPE "recruitment"."submission_kind" AS ENUM('candidate', 'enquiry', 'privacy');--> statement-breakpoint
CREATE TYPE "recruitment"."submission_state" AS ENUM('reserved', 'accepted', 'retryable');--> statement-breakpoint
CREATE TABLE "recruitment"."applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"requirement_id" uuid NOT NULL,
	"assigned_staff_id" uuid,
	"status" "recruitment"."application_state" DEFAULT 'new' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "applications_candidate_requirement_key" UNIQUE("candidate_id","requirement_id"),
	CONSTRAINT "applications_positive_version" CHECK ("recruitment"."applications"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"system_actor" varchar(80),
	"action" varchar(100) NOT NULL,
	"resource_type" varchar(80) NOT NULL,
	"resource_id" uuid,
	"outcome" "recruitment"."audit_outcome" NOT NULL,
	"request_id" varchar(80) NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_logs_actor_kind" CHECK (num_nonnulls("recruitment"."audit_logs"."actor_id", "recruitment"."audit_logs"."system_actor") = 1),
	CONSTRAINT "audit_logs_metadata_object" CHECK (jsonb_typeof("recruitment"."audit_logs"."metadata") = 'object')
);
--> statement-breakpoint
CREATE TABLE "recruitment"."background_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "recruitment"."job_kind" NOT NULL,
	"object_id" uuid,
	"payload_version" integer DEFAULT 1 NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dedupe_key" varchar(160) NOT NULL,
	"state" "recruitment"."job_state" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_after" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_token" uuid,
	"lease_expires_at" timestamp with time zone,
	"last_error_code" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "background_jobs_kind_dedupe_key" UNIQUE("kind","dedupe_key"),
	CONSTRAINT "background_jobs_payload" CHECK (jsonb_typeof("recruitment"."background_jobs"."payload") = 'object' AND "recruitment"."background_jobs"."payload_version" > 0 AND "recruitment"."background_jobs"."attempts" >= 0),
	CONSTRAINT "background_jobs_lease_state" CHECK (num_nonnulls("recruitment"."background_jobs"."lease_token", "recruitment"."background_jobs"."lease_expires_at") = CASE WHEN "recruitment"."background_jobs"."state" = 'running' THEN 2 ELSE 0 END)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."candidate_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"granted_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "candidate_assignments_resource_staff_key" UNIQUE("candidate_id","staff_id")
);
--> statement-breakpoint
CREATE TABLE "recruitment"."candidate_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"requirement_id" uuid,
	"body" varchar(2000) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "candidate_notes_nonempty" CHECK (length(btrim("recruitment"."candidate_notes"."body")) > 0)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" varchar(120) NOT NULL,
	"email" varchar(254) NOT NULL,
	"phone" varchar(16) NOT NULL,
	"location" varchar(160) NOT NULL,
	"experience_years" numeric(3, 1) NOT NULL,
	"preferred_role" varchar(160) NOT NULL,
	"qualifications" varchar(1000),
	"state" "recruitment"."candidate_state" DEFAULT 'active' NOT NULL,
	"retention_due_at" timestamp with time zone NOT NULL,
	"hold_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "candidates_experience_range" CHECK ("recruitment"."candidates"."experience_years" BETWEEN 0 AND 80 AND mod("recruitment"."candidates"."experience_years" * 2, 1) = 0),
	CONSTRAINT "candidates_phone_e164" CHECK ("recruitment"."candidates"."phone" ~ '^[+][1-9][0-9]{6,14}$')
);
--> statement-breakpoint
CREATE TABLE "recruitment"."companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" varchar(160) NOT NULL,
	"verified_domain" varchar(253),
	"active" boolean DEFAULT true NOT NULL,
	"contact_email" varchar(254),
	"contact_phone" varchar(16),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recruitment"."consent_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"notice_version_id" uuid NOT NULL,
	"purpose" varchar(80) NOT NULL,
	"granted" boolean NOT NULL,
	"notice_acknowledged" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recruitment"."corporate_enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid,
	"company_name" varchar(160) NOT NULL,
	"contact_name" varchar(120) NOT NULL,
	"business_email" varchar(254) NOT NULL,
	"phone" varchar(16) NOT NULL,
	"estimated_hiring_volume" integer NOT NULL,
	"requirement_details" varchar(4000) NOT NULL,
	"state" "recruitment"."enquiry_state" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "corporate_enquiries_hiring_volume" CHECK ("recruitment"."corporate_enquiries"."estimated_hiring_volume" BETWEEN 1 AND 10000),
	CONSTRAINT "corporate_enquiries_phone_e164" CHECK ("recruitment"."corporate_enquiries"."phone" ~ '^[+][1-9][0-9]{6,14}$'),
	CONSTRAINT "corporate_enquiries_converted_company" CHECK ("recruitment"."corporate_enquiries"."state" <> 'converted' OR "recruitment"."corporate_enquiries"."company_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."deletion_markers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"purged_at" timestamp with time zone NOT NULL,
	"retain_until" timestamp with time zone NOT NULL,
	CONSTRAINT "deletion_markers_candidate_id_unique" UNIQUE("candidate_id"),
	CONSTRAINT "deletion_markers_expiry" CHECK ("recruitment"."deletion_markers"."retain_until" > "recruitment"."deletion_markers"."purged_at")
);
--> statement-breakpoint
CREATE TABLE "recruitment"."hiring_requirements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"source_enquiry_id" uuid,
	"conversion_fingerprint" varchar(64),
	"title" varchar(160) NOT NULL,
	"details" varchar(4000) NOT NULL,
	"headcount" integer NOT NULL,
	"owner_staff_id" uuid NOT NULL,
	"state" "recruitment"."requirement_state" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hiring_requirements_source_enquiry_id_unique" UNIQUE("source_enquiry_id"),
	CONSTRAINT "hiring_requirements_headcount" CHECK ("recruitment"."hiring_requirements"."headcount" BETWEEN 1 AND 10000),
	CONSTRAINT "hiring_requirements_conversion_pair" CHECK (("recruitment"."hiring_requirements"."source_enquiry_id" IS NULL) = ("recruitment"."hiring_requirements"."conversion_fingerprint" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "recruitment"."notice_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" varchar(40) NOT NULL,
	"locale" varchar(16) NOT NULL,
	"purpose" varchar(80) NOT NULL,
	"notice_text" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notice_versions_version_locale_purpose_key" UNIQUE("version","locale","purpose"),
	CONSTRAINT "notice_versions_id_purpose_key" UNIQUE("id","purpose"),
	CONSTRAINT "notice_versions_text_length" CHECK (length("recruitment"."notice_versions"."notice_text") BETWEEN 1 AND 12000)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."privacy_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid,
	"reviewer_id" uuid,
	"kind" "recruitment"."privacy_kind" NOT NULL,
	"state" "recruitment"."privacy_state" DEFAULT 'awaiting_verification' NOT NULL,
	"delivery_route_ref" uuid,
	"verified_at" timestamp with time zone,
	"due_at" timestamp with time zone NOT NULL,
	"resolution_code" varchar(80),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "privacy_requests_verification_state" CHECK ("recruitment"."privacy_requests"."state" NOT IN ('verified', 'in_review', 'resolved') OR "recruitment"."privacy_requests"."verified_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."privacy_verification_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"privacy_request_id" uuid NOT NULL,
	"token_digest" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "privacy_verification_challenges_token_digest_unique" UNIQUE("token_digest"),
	CONSTRAINT "privacy_challenge_attempts" CHECK ("recruitment"."privacy_verification_challenges"."attempts" >= 0),
	CONSTRAINT "privacy_challenge_expiry" CHECK ("recruitment"."privacy_verification_challenges"."expires_at" > "recruitment"."privacy_verification_challenges"."created_at")
);
--> statement-breakpoint
CREATE TABLE "recruitment"."rate_limit_windows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" varchar(80) NOT NULL,
	"key_digest" varchar(64) NOT NULL,
	"window_expires_at" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rate_limit_windows_bucket_key" UNIQUE("scope","key_digest","window_expires_at"),
	CONSTRAINT "rate_limit_windows_positive_count" CHECK ("recruitment"."rate_limit_windows"."count" > 0)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."requirement_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requirement_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"granted_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "requirement_assignments_resource_staff_key" UNIQUE("requirement_id","staff_id")
);
--> statement-breakpoint
CREATE TABLE "recruitment"."resume_objects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"quarantine_key" varchar(255),
	"approved_key" varchar(255),
	"sha256" varchar(64) NOT NULL,
	"size_bytes" integer NOT NULL,
	"media_type" varchar(32) DEFAULT 'application/pdf' NOT NULL,
	"state" "recruitment"."resume_state" DEFAULT 'pending' NOT NULL,
	"scan_version" varchar(80),
	"verdict_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_objects_quarantine_key_unique" UNIQUE("quarantine_key"),
	CONSTRAINT "resume_objects_approved_key_unique" UNIQUE("approved_key"),
	CONSTRAINT "resume_objects_candidate_id_key" UNIQUE("candidate_id","id"),
	CONSTRAINT "resume_objects_pdf" CHECK ("recruitment"."resume_objects"."media_type" = 'application/pdf' AND "recruitment"."resume_objects"."size_bytes" BETWEEN 1 AND 5000000),
	CONSTRAINT "resume_objects_sha256" CHECK ("recruitment"."resume_objects"."sha256" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "resume_objects_pending_key" CHECK ("recruitment"."resume_objects"."state" NOT IN ('pending', 'scanning') OR "recruitment"."resume_objects"."quarantine_key" IS NOT NULL),
	CONSTRAINT "resume_objects_approval_verdict" CHECK ("recruitment"."resume_objects"."state" <> 'approved' OR ("recruitment"."resume_objects"."approved_key" IS NOT NULL AND "recruitment"."resume_objects"."verdict_at" IS NOT NULL AND "recruitment"."resume_objects"."scan_version" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "recruitment"."resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"object_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resumes_candidate_version_key" UNIQUE("candidate_id","version"),
	CONSTRAINT "resumes_positive_version" CHECK ("recruitment"."resumes"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."retention_policy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" integer NOT NULL,
	"notice_version_id" uuid NOT NULL,
	"candidate_days" integer NOT NULL,
	"audit_days" integer NOT NULL,
	"backup_days" integer NOT NULL,
	"changed_by" uuid NOT NULL,
	"effective_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "retention_policy_version_unique" UNIQUE("version"),
	CONSTRAINT "retention_policy_bounds" CHECK ("recruitment"."retention_policy"."version" > 0 AND "recruitment"."retention_policy"."candidate_days" BETWEEN 1 AND 3650 AND "recruitment"."retention_policy"."audit_days" BETWEEN 1 AND 3650 AND "recruitment"."retention_policy"."backup_days" BETWEEN 1 AND 3650)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."schema_metadata" (
	"id" integer PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	CONSTRAINT "schema_metadata_singleton" CHECK ("recruitment"."schema_metadata"."id" = 1),
	CONSTRAINT "schema_metadata_version_positive" CHECK ("recruitment"."schema_metadata"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_user_id" uuid,
	"display_name" varchar(120) NOT NULL,
	"role" "recruitment"."staff_role" NOT NULL,
	"state" "recruitment"."staff_state" DEFAULT 'invited' NOT NULL,
	"invitation_ref" uuid,
	"invited_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_provider_user_id_unique" UNIQUE("provider_user_id"),
	CONSTRAINT "staff_invitation_ref_unique" UNIQUE("invitation_ref"),
	CONSTRAINT "staff_active_has_identity" CHECK ("recruitment"."staff"."state" <> 'active' OR "recruitment"."staff"."provider_user_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "recruitment"."staff_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_identifier" varchar(255) NOT NULL,
	"staff_id" uuid,
	"stage" "recruitment"."session_stage" NOT NULL,
	"encrypted_provider_tokens" text,
	"provider_session_id" uuid,
	"csrf_token_digest" varchar(64) NOT NULL,
	"recent_mfa_at" timestamp with time zone,
	"idle_expires_at" timestamp with time zone NOT NULL,
	"absolute_expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_sessions_session_identifier_unique" UNIQUE("session_identifier"),
	CONSTRAINT "staff_sessions_expiry_order" CHECK ("recruitment"."staff_sessions"."created_at" <= "recruitment"."staff_sessions"."idle_expires_at" AND "recruitment"."staff_sessions"."idle_expires_at" <= "recruitment"."staff_sessions"."absolute_expires_at"),
	CONSTRAINT "staff_sessions_authorized_has_identity" CHECK ("recruitment"."staff_sessions"."stage" <> 'authorized' OR ("recruitment"."staff_sessions"."staff_id" IS NOT NULL AND "recruitment"."staff_sessions"."recent_mfa_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "recruitment"."status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"actor_id" uuid,
	"from_status" "recruitment"."application_state",
	"to_status" "recruitment"."application_state" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "status_history_changed" CHECK ("recruitment"."status_history"."from_status" IS DISTINCT FROM "recruitment"."status_history"."to_status")
);
--> statement-breakpoint
CREATE TABLE "recruitment"."submission_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operation" "recruitment"."submission_kind" NOT NULL,
	"key_digest" varchar(64) NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"state" "recruitment"."submission_state" NOT NULL,
	"lease_token" uuid,
	"lease_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"candidate_id" uuid,
	"enquiry_id" uuid,
	"privacy_request_id" uuid,
	"temporary_object_key" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submission_requests_candidate_id_unique" UNIQUE("candidate_id"),
	CONSTRAINT "submission_requests_enquiry_id_unique" UNIQUE("enquiry_id"),
	CONSTRAINT "submission_requests_privacy_request_id_unique" UNIQUE("privacy_request_id"),
	CONSTRAINT "submission_requests_operation_key" UNIQUE("operation","key_digest"),
	CONSTRAINT "submission_requests_lease_state" CHECK (num_nonnulls("recruitment"."submission_requests"."lease_token", "recruitment"."submission_requests"."lease_expires_at") = CASE WHEN "recruitment"."submission_requests"."state" = 'reserved' THEN 2 ELSE 0 END),
	CONSTRAINT "submission_requests_receipt_state" CHECK (
    num_nonnulls("recruitment"."submission_requests"."candidate_id", "recruitment"."submission_requests"."enquiry_id", "recruitment"."submission_requests"."privacy_request_id") <= CASE WHEN "recruitment"."submission_requests"."state" = 'accepted' THEN 1 ELSE 0 END
    AND ("recruitment"."submission_requests"."candidate_id" IS NULL OR "recruitment"."submission_requests"."operation" = 'candidate')
    AND ("recruitment"."submission_requests"."enquiry_id" IS NULL OR "recruitment"."submission_requests"."operation" = 'enquiry')
    AND ("recruitment"."submission_requests"."privacy_request_id" IS NULL OR "recruitment"."submission_requests"."operation" = 'privacy')
    AND ("recruitment"."submission_requests"."state" <> 'accepted' OR "recruitment"."submission_requests"."operation" = 'privacy' OR num_nonnulls("recruitment"."submission_requests"."candidate_id", "recruitment"."submission_requests"."enquiry_id") = 1)
  )
);
--> statement-breakpoint
ALTER TABLE "recruitment"."applications" ADD CONSTRAINT "applications_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."applications" ADD CONSTRAINT "applications_requirement_id_hiring_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "recruitment"."hiring_requirements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."applications" ADD CONSTRAINT "applications_assigned_staff_id_staff_id_fk" FOREIGN KEY ("assigned_staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."audit_logs" ADD CONSTRAINT "audit_logs_actor_id_staff_id_fk" FOREIGN KEY ("actor_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."background_jobs" ADD CONSTRAINT "background_jobs_object_id_resume_objects_id_fk" FOREIGN KEY ("object_id") REFERENCES "recruitment"."resume_objects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_assignments" ADD CONSTRAINT "candidate_assignments_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_assignments" ADD CONSTRAINT "candidate_assignments_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_assignments" ADD CONSTRAINT "candidate_assignments_granted_by_staff_id_fk" FOREIGN KEY ("granted_by") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_notes" ADD CONSTRAINT "candidate_notes_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_notes" ADD CONSTRAINT "candidate_notes_author_id_staff_id_fk" FOREIGN KEY ("author_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."candidate_notes" ADD CONSTRAINT "candidate_notes_scoped_application" FOREIGN KEY ("candidate_id","requirement_id") REFERENCES "recruitment"."applications"("candidate_id","requirement_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."consent_records" ADD CONSTRAINT "consent_records_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."consent_records" ADD CONSTRAINT "consent_records_notice_purpose" FOREIGN KEY ("notice_version_id","purpose") REFERENCES "recruitment"."notice_versions"("id","purpose") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."corporate_enquiries" ADD CONSTRAINT "corporate_enquiries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "recruitment"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."hiring_requirements" ADD CONSTRAINT "hiring_requirements_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "recruitment"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."hiring_requirements" ADD CONSTRAINT "hiring_requirements_source_enquiry_id_corporate_enquiries_id_fk" FOREIGN KEY ("source_enquiry_id") REFERENCES "recruitment"."corporate_enquiries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."hiring_requirements" ADD CONSTRAINT "hiring_requirements_owner_staff_id_staff_id_fk" FOREIGN KEY ("owner_staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."privacy_requests" ADD CONSTRAINT "privacy_requests_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."privacy_requests" ADD CONSTRAINT "privacy_requests_reviewer_id_staff_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."privacy_verification_challenges" ADD CONSTRAINT "privacy_verification_challenges_privacy_request_id_privacy_requests_id_fk" FOREIGN KEY ("privacy_request_id") REFERENCES "recruitment"."privacy_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."requirement_assignments" ADD CONSTRAINT "requirement_assignments_requirement_id_hiring_requirements_id_fk" FOREIGN KEY ("requirement_id") REFERENCES "recruitment"."hiring_requirements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."requirement_assignments" ADD CONSTRAINT "requirement_assignments_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."requirement_assignments" ADD CONSTRAINT "requirement_assignments_granted_by_staff_id_fk" FOREIGN KEY ("granted_by") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."resume_objects" ADD CONSTRAINT "resume_objects_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."resumes" ADD CONSTRAINT "resumes_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."resumes" ADD CONSTRAINT "resumes_candidate_owns_object" FOREIGN KEY ("candidate_id","object_id") REFERENCES "recruitment"."resume_objects"("candidate_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."retention_policy" ADD CONSTRAINT "retention_policy_notice_version_id_notice_versions_id_fk" FOREIGN KEY ("notice_version_id") REFERENCES "recruitment"."notice_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."retention_policy" ADD CONSTRAINT "retention_policy_changed_by_staff_id_fk" FOREIGN KEY ("changed_by") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."staff" ADD CONSTRAINT "staff_invited_by_staff_id_fk" FOREIGN KEY ("invited_by") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."staff_sessions" ADD CONSTRAINT "staff_sessions_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."status_history" ADD CONSTRAINT "status_history_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "recruitment"."applications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."status_history" ADD CONSTRAINT "status_history_actor_id_staff_id_fk" FOREIGN KEY ("actor_id") REFERENCES "recruitment"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."submission_requests" ADD CONSTRAINT "submission_requests_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "recruitment"."candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."submission_requests" ADD CONSTRAINT "submission_requests_enquiry_id_corporate_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "recruitment"."corporate_enquiries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruitment"."submission_requests" ADD CONSTRAINT "submission_requests_privacy_request_id_privacy_requests_id_fk" FOREIGN KEY ("privacy_request_id") REFERENCES "recruitment"."privacy_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "applications_requirement_status_idx" ON "recruitment"."applications" USING btree ("requirement_id","status","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "applications_candidate_idx" ON "recruitment"."applications" USING btree ("candidate_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_logs_time_idx" ON "recruitment"."audit_logs" USING btree ("occurred_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_logs_actor_idx" ON "recruitment"."audit_logs" USING btree ("actor_id","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_logs_resource_idx" ON "recruitment"."audit_logs" USING btree ("resource_type","resource_id","occurred_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "background_jobs_runnable_idx" ON "recruitment"."background_jobs" USING btree ("run_after","id") WHERE "recruitment"."background_jobs"."state" = 'pending';--> statement-breakpoint
CREATE INDEX "background_jobs_stale_lease_idx" ON "recruitment"."background_jobs" USING btree ("lease_expires_at") WHERE "recruitment"."background_jobs"."state" = 'running';--> statement-breakpoint
CREATE INDEX "candidate_assignments_staff_idx" ON "recruitment"."candidate_assignments" USING btree ("staff_id","candidate_id");--> statement-breakpoint
CREATE INDEX "candidate_notes_candidate_created_idx" ON "recruitment"."candidate_notes" USING btree ("candidate_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "candidates_email_idx" ON "recruitment"."candidates" USING btree ("email");--> statement-breakpoint
CREATE INDEX "candidates_phone_idx" ON "recruitment"."candidates" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "candidates_listing_idx" ON "recruitment"."candidates" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "candidates_state_listing_idx" ON "recruitment"."candidates" USING btree ("state","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "candidates_retention_idx" ON "recruitment"."candidates" USING btree ("retention_due_at");--> statement-breakpoint
CREATE INDEX "consent_records_candidate_created_idx" ON "recruitment"."consent_records" USING btree ("candidate_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "corporate_enquiries_state_created_idx" ON "recruitment"."corporate_enquiries" USING btree ("state","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "hiring_requirements_company_idx" ON "recruitment"."hiring_requirements" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "hiring_requirements_state_idx" ON "recruitment"."hiring_requirements" USING btree ("state","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "privacy_requests_state_due_idx" ON "recruitment"."privacy_requests" USING btree ("state","due_at");--> statement-breakpoint
CREATE INDEX "privacy_requests_candidate_idx" ON "recruitment"."privacy_requests" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "privacy_challenge_expiry_idx" ON "recruitment"."privacy_verification_challenges" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "rate_limit_windows_expiry_idx" ON "recruitment"."rate_limit_windows" USING btree ("window_expires_at");--> statement-breakpoint
CREATE INDEX "requirement_assignments_staff_idx" ON "recruitment"."requirement_assignments" USING btree ("staff_id","requirement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "resume_objects_approved_digest_idx" ON "recruitment"."resume_objects" USING btree ("candidate_id","sha256") WHERE "recruitment"."resume_objects"."state" = 'approved';--> statement-breakpoint
CREATE INDEX "resumes_object_idx" ON "recruitment"."resumes" USING btree ("object_id");--> statement-breakpoint
CREATE INDEX "retention_policy_effective_idx" ON "recruitment"."retention_policy" USING btree ("effective_at" DESC NULLS LAST,"version" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "staff_state_role_idx" ON "recruitment"."staff" USING btree ("state","role");--> statement-breakpoint
CREATE INDEX "staff_sessions_staff_idx" ON "recruitment"."staff_sessions" USING btree ("staff_id");--> statement-breakpoint
CREATE INDEX "staff_sessions_expiry_idx" ON "recruitment"."staff_sessions" USING btree ("idle_expires_at");--> statement-breakpoint
CREATE INDEX "status_history_application_created_idx" ON "recruitment"."status_history" USING btree ("application_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "submission_requests_expiry_idx" ON "recruitment"."submission_requests" USING btree ("expires_at");