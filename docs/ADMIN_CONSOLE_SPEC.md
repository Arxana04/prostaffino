# ProStaffino Admin Console — Architecture, Routes, Schema, API & Analytics Specification

**Status:** Phase 2 Implementation Blueprint & Reference  
**Primary Domain Route:** `/admin` (also supported on `admin.*` subdomain)  
**Target Stack:** React 18 + Vite (UI), Fastify 5 + Drizzle ORM + PostgreSQL (API/DB), Supabase Auth + TOTP MFA (Identity), Cloudflare R2 + ClamAV (Private Résumé Storage)

---

## 1. Admin Information Architecture & Route Structure

All staff administration routes live under `/admin` and are strictly decoupled from public pages (no public links, navigation entries, or sitemap entries).

| Route | Module | Primary Purpose | Minimum Role |
| --- | --- | --- | --- |
| `/admin/login` | Staff Auth + MFA | Email/password sign-in followed by mandatory TOTP MFA challenge (no public signup) | Unauthenticated |
| `/admin` | Overview | Executive KPIs, global date-range filter, traffic trends, position demand, recent applications | `recruiter`, `admin`, `owner` |
| `/admin/analytics` | Website Analytics | Zero-PII behavioral metrics, conversion funnel, abandonment, upload/submit error rates | `recruiter`, `admin`, `owner` |
| `/admin/candidates` | Candidate Management | Search, position/status/date filters, pagination, duplicate detection, profile drawer, bulk updates, résumé downloads, retention/delete | `recruiter` (scoped), `admin`, `owner` |
| `/admin/pipeline` | Recruitment Pipeline | 6-stage pipeline (`New`, `Contacted`, `Shortlisted`, `Interview`, `Selected`, `Rejected`), status history, recruiter activity | `recruiter`, `admin`, `owner` |
| `/admin/jobs` | Job Position Management | Create, edit, publish, hide, and close job positions (preserving applications when closed) | `admin`, `owner` |
| `/admin/enquiries` | Corporate Enquiries | Manage company hiring enquiries, estimated volume, follow-up dates, and internal notes | `admin`, `owner` |
| `/admin/reports` | Reports & Exports | Protected date-ranged reports (Traffic, Recruitment, Job-wise, Conversion, Candidate, Enquiry) in CSV, Excel, and PDF | `admin` (summary), `owner` + recent MFA (PII exports) |
| `/admin/security` | Security, Audit & Retention | Append-only audit log explorer, staff MFA status, configurable retention days, privacy controls | `owner` (edits), `admin` (read-only) |

---

## 2. Database Requirements (PostgreSQL `recruitment` Schema)

Builds directly on the Phase 1 Drizzle schema (`backend/src/db/schema.ts`):

### Existing Phase 1 Tables Utilized
- `recruitment.staff` & `recruitment.staff_sessions`: Staff accounts (`owner`, `admin`, `recruiter`), active states, MFA timestamps (`recent_mfa_at`), CSRF digests, idle/absolute expiry.
- `recruitment.candidates`, `recruitment.resume_objects`, `recruitment.resumes`: Candidate PII, retention due date (`retention_due_at`), hold flags (`hold_until`), quarantined/approved R2 object keys, SHA-256 digests, malware scan verdicts (`pending`, `scanning`, `approved`, `rejected`).
- `recruitment.applications`, `recruitment.status_history`, `recruitment.candidate_notes`: Multi-application candidate support linked to specific hiring positions/clients, optimistic versioning, immutable transition audit trail.
- `recruitment.corporate_enquiries`, `recruitment.companies`, `recruitment.hiring_requirements`: Corporate leads, estimated hiring volume, and linked client requirements.
- `recruitment.audit_logs`, `recruitment.retention_policy`, `recruitment.deletion_markers`: Append-only security audit trail and purge ledger.

### Phase 2 Additions Required for Full Admin Console Support
1. **Pipeline Status Alignment (`recruitment.application_state` migration)**:
   - Align/migrate application statuses to: `'new'`, `'contacted'`, `'shortlisted'`, `'interview'`, `'selected'`, `'rejected'`.
2. **Job Positions Catalog (`recruitment.job_positions`)**:
   - Columns: `id`, `title`, `slug`, `department`, `location`, `employment_type`, `experience_range`, `compensation_range`, `description`, `skills` (`jsonb`), `visibility` (`'draft' | 'published' | 'hidden' | 'closed'`), `client_company_id` (nullable for future client-specific hiring), `created_by`, `created_at`, `updated_at`, `closed_at`.
   - Closing a position sets `visibility = 'closed'` and `closed_at = now()` without cascading deletes to `applications`.
3. **Corporate Enquiry Notes & Follow-up (`recruitment.enquiry_notes` & columns on `corporate_enquiries`)**:
   - Add `follow_up_at`, `assigned_staff_id` on `corporate_enquiries` plus `enquiry_notes(id, enquiry_id, author_id, body, created_at)`.
4. **Separate Non-PII Website Analytics Schema (`analytics.events_hourly` / `analytics.funnel_daily`)**:
   - Stored in a **separate schema (`analytics`)** isolated from `recruitment` PII tables.
   - Columns: `id`, `occurred_at`, `event_name`, `page_path`, `referrer_source`, `device_type`, `region_approx`, `position_slug`, `cta_id`, `error_code`, `anon_session_hash`.
   - Zero columns for candidate names, emails, phones, résumés, IP addresses, or free-text form payloads.

---

## 3. API Contracts (`/api/v1/*`)

All `/api/v1/admin/*` routes enforce:
- Validated `__Host-prostaffino-session` cookie + active staff check + TOTP AAL2 MFA check.
- `X-CSRF-Token` validation and exact `Origin` verification on all mutations.
- `Cache-Control: private, no-store` on every response.
- Deny-by-default RBAC (`owner`, `admin`, `recruiter`) and per-resource scope predicates.

### Public Endpoints
- `GET /api/v1/public/jobs` — Returns only `visibility = 'published'` job positions (no internal notes, applicant counts, or staff IDs).
- `POST /api/v1/public/analytics/collect` — Validates strict allowlisted event schema; strips/rejects any key resembling PII (`email`, `phone`, `name`, `resume`).
- `POST /api/v1/public/candidate-submissions` — Existing bounded multipart intake (Turnstile + Idempotency-Key + PDF structural check + R2 quarantine).
- `POST /api/v1/public/corporate-enquiries` — Existing corporate enquiry intake.

### Protected Admin Endpoints
- `POST /api/v1/auth/login` & `POST /api/v1/auth/mfa/verify` & `POST /api/v1/auth/logout`
- `GET /api/v1/admin/overview?from=&to=` — Aggregated overview KPIs, traffic trend series, position breakdown, and recent applications.
- `GET /api/v1/admin/analytics?from=&to=` — Aggregated analytics (visitors, page views, sources, devices, geo, popular pages, position interactions, CTA clicks, conversion funnel, abandonment, upload/submission failures).
- `GET /api/v1/admin/candidates?q=&position=&status=&from=&to=&duplicatesOnly=&page=&pageSize=` — Paginated candidate list with duplicate indicators.
- `GET /api/v1/admin/candidates/:candidateId` — Full candidate drawer details, multi-application history, notes, résumé scan status.
- `POST /api/v1/admin/candidates/bulk-status` — Bulk application status update (`admin`/`owner`) with `status_history` + `audit_logs` write.
- `POST /api/v1/admin/candidates/:candidateId/notes` — Append internal recruiter note.
- `POST /api/v1/admin/candidates/:candidateId/resumes/:resumeId/download` — Verifies `resume_objects.state = 'approved'` before issuing a short-lived (`60s`) authorized download URL/stream; records `audit_logs`.
- `DELETE /api/v1/admin/candidates/:candidateId` — Owner-only (+ recent MFA) retention purge / soft-to-hard deletion marking `deletion_markers` + `audit_logs`.
- `GET /api/v1/admin/applications` & `PATCH /api/v1/admin/applications/:applicationId/status` — Pipeline stage transitions (`New`, `Contacted`, `Shortlisted`, `Interview`, `Selected`, `Rejected`) recording `status_history`.
- `GET /api/v1/admin/jobs`, `POST /api/v1/admin/jobs`, `PATCH /api/v1/admin/jobs/:jobId` — Create, edit, publish, hide, and close positions.
- `GET /api/v1/admin/enquiries`, `PATCH /api/v1/admin/enquiries/:enquiryId`, `POST /api/v1/admin/enquiries/:enquiryId/notes` — Corporate enquiry lifecycle & follow-up management.
- `POST /api/v1/admin/reports/export` — Protected report/CSV/Excel/PDF generator (PII exports require `owner` + recent MFA and emit `audit_logs`).
- `GET /api/v1/admin/audit-events` & `PATCH /api/v1/admin/settings/retention` — Audit inspection and retention policy updates.

---

## 4. Zero-PII Analytics Event Specification

| Event Name | Trigger | Allowed Non-PII Properties | Blocked Fields (Never Transmitted) |
| --- | --- | --- | --- |
| `page_view` | Route or section impression | `pagePath`, `referrerSource`, `deviceType`, `regionApprox` | IP, user agent raw string, email, name |
| `job_interaction` | Job card click / filter select | `positionSlug`, `industry`, `actionType` | Candidate ID, session PII |
| `cta_click` | Primary/secondary CTA click | `ctaId`, `pagePath`, `positionSlug` | Form inputs |
| `form_started` | User focuses first field of Apply / Enquiry form | `formType` (`application` \| `enquiry`), `positionSlug` | Any entered field text |
| `form_abandoned` | Modal closed after `form_started` without submit | `formType`, `lastStep`, `positionSlug` | Field values |
| `form_submitted` | Accepted `202` response | `formType`, `positionSlug` | Name, email, phone, résumé file name/bytes |
| `upload_failure` | File type/size/network upload failure | `errorCode` (`SIZE_EXCEEDED`, `INVALID_PDF`, `NETWORK`), `positionSlug` | File name, file bytes, candidate email |
| `submission_failure` | Non-2xx submit response | `errorCode`, `formType` | Raw request body |
