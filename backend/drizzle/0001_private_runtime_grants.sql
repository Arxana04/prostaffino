REVOKE ALL ON DATABASE prostaffino FROM PUBLIC;
GRANT CONNECT ON DATABASE prostaffino TO
  prostaffino_health, prostaffino_intake, prostaffino_auth, prostaffino_admin,
  prostaffino_worker, prostaffino_purge, prostaffino_audit_read;
ALTER DATABASE prostaffino SET timezone TO 'UTC';
--> statement-breakpoint
REVOKE ALL ON SCHEMA recruitment FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA recruitment FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA recruitment FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA recruitment
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA recruitment
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SCHEMA prostaffino_migrations FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT USAGE ON SCHEMA recruitment TO
  prostaffino_health, prostaffino_intake, prostaffino_auth, prostaffino_admin,
  prostaffino_worker, prostaffino_purge, prostaffino_audit_read;
INSERT INTO recruitment.schema_metadata (id, version) VALUES (1, 1);
GRANT SELECT ON recruitment.schema_metadata TO prostaffino_health;
--> statement-breakpoint
GRANT SELECT (id) ON recruitment.candidates, recruitment.resume_objects, recruitment.resumes,
  recruitment.corporate_enquiries, recruitment.privacy_requests, recruitment.background_jobs TO prostaffino_intake;
GRANT INSERT (full_name, email, phone, location, experience_years, preferred_role, qualifications, retention_due_at)
  ON recruitment.candidates TO prostaffino_intake;
GRANT INSERT (candidate_id, quarantine_key, sha256, size_bytes)
  ON recruitment.resume_objects TO prostaffino_intake;
GRANT INSERT (candidate_id, object_id, version) ON recruitment.resumes TO prostaffino_intake;
GRANT INSERT ON recruitment.consent_records TO prostaffino_intake;
GRANT INSERT (company_name, contact_name, business_email, phone, estimated_hiring_volume, requirement_details)
  ON recruitment.corporate_enquiries TO prostaffino_intake;
GRANT INSERT (candidate_id, kind, delivery_route_ref, due_at)
  ON recruitment.privacy_requests TO prostaffino_intake;
GRANT INSERT (kind, object_id, payload_version, payload, dedupe_key)
  ON recruitment.background_jobs TO prostaffino_intake;
GRANT SELECT ON recruitment.notice_versions, recruitment.retention_policy TO prostaffino_intake;
GRANT SELECT, INSERT, UPDATE ON recruitment.submission_requests, recruitment.rate_limit_windows TO prostaffino_intake;
--> statement-breakpoint
GRANT SELECT (id, provider_user_id, display_name, role, state, invitation_ref)
  ON recruitment.staff TO prostaffino_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON recruitment.staff_sessions TO prostaffino_auth;
GRANT SELECT, INSERT, UPDATE ON recruitment.rate_limit_windows TO prostaffino_auth;
--> statement-breakpoint
GRANT SELECT ON recruitment.candidates, recruitment.resumes, recruitment.candidate_assignments,
  recruitment.requirement_assignments, recruitment.candidate_notes, recruitment.applications,
  recruitment.status_history, recruitment.companies, recruitment.corporate_enquiries,
  recruitment.hiring_requirements, recruitment.privacy_requests, recruitment.retention_policy,
  recruitment.notice_versions TO prostaffino_admin;
GRANT SELECT (id, display_name, role, state) ON recruitment.staff TO prostaffino_admin;
GRANT SELECT (id, candidate_id, approved_key, sha256, size_bytes, media_type, state, verdict_at)
  ON recruitment.resume_objects TO prostaffino_admin;
GRANT INSERT, UPDATE ON recruitment.companies, recruitment.hiring_requirements, recruitment.applications TO prostaffino_admin;
GRANT UPDATE (state, company_id, updated_at) ON recruitment.corporate_enquiries TO prostaffino_admin;
GRANT UPDATE (reviewer_id, state, resolution_code, updated_at) ON recruitment.privacy_requests TO prostaffino_admin;
GRANT INSERT, DELETE ON recruitment.candidate_assignments, recruitment.requirement_assignments TO prostaffino_admin;
GRANT INSERT ON recruitment.candidate_notes, recruitment.status_history, recruitment.retention_policy TO prostaffino_admin;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON recruitment.background_jobs TO prostaffino_worker;
GRANT SELECT ON recruitment.resume_objects TO prostaffino_worker;
GRANT UPDATE (state, approved_key, scan_version, verdict_at, updated_at)
  ON recruitment.resume_objects TO prostaffino_worker;
GRANT SELECT (id, state, hold_until, retention_due_at) ON recruitment.candidates TO prostaffino_worker;
GRANT SELECT (id, state, lease_expires_at, expires_at, temporary_object_key)
  ON recruitment.submission_requests TO prostaffino_worker;
GRANT DELETE ON recruitment.submission_requests, recruitment.rate_limit_windows TO prostaffino_worker;
--> statement-breakpoint
GRANT SELECT (id, state, hold_until, retention_due_at) ON recruitment.candidates TO prostaffino_purge;
GRANT UPDATE (state, updated_at) ON recruitment.candidates TO prostaffino_purge;
GRANT SELECT (id, candidate_id, quarantine_key, approved_key, state) ON recruitment.resume_objects TO prostaffino_purge;
GRANT SELECT (id, candidate_id, object_id) ON recruitment.resumes TO prostaffino_purge;
GRANT SELECT (id, candidate_id) ON recruitment.applications, recruitment.candidate_assignments,
  recruitment.candidate_notes, recruitment.consent_records, recruitment.submission_requests TO prostaffino_purge;
GRANT SELECT (id, application_id) ON recruitment.status_history TO prostaffino_purge;
GRANT SELECT (id, candidate_id, state) ON recruitment.privacy_requests TO prostaffino_purge;
GRANT DELETE ON recruitment.candidates, recruitment.resume_objects, recruitment.resumes,
  recruitment.applications, recruitment.status_history, recruitment.candidate_assignments,
  recruitment.candidate_notes, recruitment.consent_records, recruitment.submission_requests TO prostaffino_purge;
GRANT SELECT, INSERT ON recruitment.deletion_markers TO prostaffino_purge;
--> statement-breakpoint
GRANT INSERT ON recruitment.audit_logs TO
  prostaffino_intake, prostaffino_auth, prostaffino_admin, prostaffino_worker, prostaffino_purge;
GRANT SELECT ON recruitment.audit_logs TO prostaffino_audit_read;
