# ProStaffino backend architecture

**Phase 0 design for review · 5 December 2026**

This proposal covers anonymous candidate and employer intake, private résumé storage, and a staff-only console. Implementation requires architecture approval. The production topology is a design estimate. All development in the current request is local.

## Repository baseline and integration

The existing Vite single-page app uses React 18.3.1, Vite 6.4.6 and Tailwind CSS 3.4.19 in the installed dependency tree. `src/App.jsx` composes sections and manages modal state. The header uses anchors and local actions. `ApplyModal.jsx`, `StartHiringModal.jsx` and `AuthModal.jsx` currently simulate submission or sign-in through component state. The featured jobs are static data. The repository has no backend, staff console, client router or automated test scripts. Vite is serving the current site on port 3000 and its existing `host: true` configuration binds all interfaces.

In Phase 7, route `/`, `/about`, `/apply`, `/employers` and `/contact` to React views under the same origin. Reuse the current section components and animations. Keep current navigation anchors and CTA behavior where relevant. Connect the Apply and Start Hiring entry points to shared form components used by `/apply` and `/employers`. Update the forms for the approved fields, privacy notice, optional job context, CAPTCHA, and server response. The public site remains account-free. Replace the simulated public login flow with a clearly labelled staff link once the staff console is ready. Keep sample job data separate from real hiring requirements until public listings are explicitly approved.

Lazy-load staff pages for `/admin/login`, `/admin`, `/admin/candidates`, `/admin/enquiries`, `/admin/requirements` and `/admin/settings`. Browser guards provide navigation feedback. Every protected response requires server authorization. Route `/api/v1/*` to Fastify before applying SPA fallback. Unknown API paths return JSON 404s.

## Stack and compatibility

| Area | Proposed baseline |
| --- | --- |
| Runtime | Node.js 24 LTS to match the local Node 24 line, with strict TypeScript and ESM in a separate backend workspace. Node 26 LTS is a later compatibility target. |
| HTTP | Fastify 5 with `@fastify/helmet`, `@fastify/rate-limit`, `@fastify/multipart`, `@fastify/cookie` and `@fastify/session`. Zod 4 provides strict request and environment schemas. Validate response DTOs and keep generated OpenAPI aligned with the review contract. |
| Database | Supabase PostgreSQL and Drizzle ORM with `pg`, versioned SQL migrations and separate migration credentials. Pin the local Supabase PostgreSQL major to the selected hosted project's major. Use a direct or session-mode pooled TLS connection and size pools across processes. |
| Identity | Server-side Supabase JS 2 Auth SDK, `jose` signature verification, and a PostgreSQL session store through `@fastify/session`. |
| Files and protection | S3 SDK v3 for R2, Cloudflare Turnstile Siteverify, a bounded PDF parser sandbox, and ClamAV in a separate container. |
| Tests and operation | Vitest and Fastify injection, integration tests against the local Supabase stack and storage emulator, Playwright on the same origin, Pino structured logs, and pinned Docker images. |

Checked upstream Node 24 support and package metadata for Fastify 5, supported helmet/rate-limit major lines, `pg` 8 with Drizzle 0.45, Zod 4, and the Node ranges for Supabase JS, the S3 SDK, Vitest and Playwright. Vitest 5 metadata accepts the installed Vite 6.4 line. Phase 1 must pin compatible stable releases, verify remaining Fastify plugin registration and run strict typechecking and an integration smoke test together. Registry metadata establishes declared compatibility. Runtime compatibility and scanner image support remain Phase 1 and 3 checks. [Node.js releases](https://nodejs.org/en/about/previous-releases), [Fastify LTS](https://fastify.dev/docs/latest/Reference/LTS/), [Fastify helmet](https://github.com/fastify/fastify-helmet), [Fastify rate limit](https://github.com/fastify/fastify-rate-limit), [Fastify multipart](https://github.com/fastify/fastify-multipart), [Drizzle PostgreSQL](https://orm.drizzle.team/docs/get-started/postgresql-new), [Zod](https://zod.dev/), [Vitest](https://vitest.dev/guide/), [Playwright](https://playwright.dev/docs/intro).

## System architecture

~~~mermaid
flowchart LR
    subgraph Internet["Public internet"]
        Candidate["Anonymous candidate or employer"]
        Staff["Authorized staff browser"]
    end
    subgraph Origin["Single ProStaffino origin"]
        Proxy["TLS reverse proxy and ingress limits"]
        Web["Vite production assets and React routes"]
        API["Fastify API<br/>Public intake · auth · admin"]
        Worker["PostgreSQL job worker"]
        Parser["Isolated PDF structural validator"]
        AV["Isolated ClamAV scanner"]
    end
    subgraph Managed["Managed service boundaries"]
        DB["Supabase PostgreSQL<br/>Private schemas, sessions, jobs and audit"]
        Auth["Supabase Auth plus JWKS"]
        Turnstile["Cloudflare Turnstile"]
        Q["Private R2 résumé quarantine"]
        A["Private R2 approved résumés"]
        Key["Managed encryption keys"]
        Mail["Transactional SMTP"]
        Backup["Independent encrypted backups and deletion ledger"]
        Monitor["Restricted monitoring and alerts"]
    end
    Candidate --> Proxy
    Staff --> Proxy
    Candidate -->|"Challenge only"| Turnstile
    Proxy -->|"Site and staff pages"| Web
    Proxy -->|"/api/v1/*"| API
    API -->|"Runtime grants"| DB
    API -->|"Password, MFA and recovery"| Auth
    Auth --> Mail
    Auth --- DB
    API -->|"Verify token"| Turnstile
    API -->|"Bounded local job"| Parser
    API -->|"Write quarantined upload"| Q
    API -->|"Authorized stream"| A
    API -->|"Session-token encryption"| Key
    Worker -->|"Claim jobs and commit results"| DB
    Worker --> Q
    Worker -->|"Promote scanned bytes"| A
    Worker -->|"Bounded scan stream"| AV
    Worker -->|"Notifications and privacy verification"| Mail
    DB --> Backup
    A --> Backup
    API --> Monitor
    Worker --> Monitor
~~~

Fastify is a modular monolith with intake, identity, recruiting, privacy, audit and jobs modules. The API and worker are separate processes from the same backend workspace. The scanner and parser have independent resource limits and no database, storage or session credentials. All browser traffic for ProStaffino routes stays on the website origin. Turnstile is the browser-side challenge provider. Supabase and R2 also reject public access to recruitment tables and objects through their own configuration. See [THREAT_MODEL.md](THREAT_MODEL.md) and [SECURITY.md](SECURITY.md) for data and trust boundaries.

## Candidate submission and retry semantics

~~~mermaid
sequenceDiagram
    participant B as Candidate browser
    participant API as Fastify intake
    participant T as Turnstile Siteverify
    participant DB as PostgreSQL
    participant P as Isolated PDF validator
    participant Q as Private quarantine
    B->>API: POST /api/v1/public/candidate-submissions
    Note over B,API: Idempotency-Key, manifest first, then one PDF
    API->>API: Check connection, request size, type, quota and rate
    API->>DB: Check opaque idempotency key and request fingerprint
    alt Matching request already committed
        API-->>B: 202 generic confirmation
    else New or retryable request
        API->>T: Verify token with expected hostname and action
        T-->>API: Verification result
        API->>API: Validate all manifest fields and the notice version
        API->>DB: Acquire fenced upload lease and allocate random object key
        API->>P: Stream into bounded private spool and validate exact bytes
        P-->>API: Structural result and calculated file digest
        API->>Q: Stream verified bytes to quarantine
        API->>DB: Atomically insert candidate, résumé, consent and scan job
        Note over API,DB: Complete idempotency reservation in the same transaction
        API-->>B: 202 generic confirmation
    end
~~~

- **Candidate intake.** The form submits identity and contact fields, location, years of experience, preferred job role, optional qualifications, current notice acknowledgement, recruitment consent and one PDF. Allow the browser to include an opaque public job reference only if listings are approved later. Store every independently accepted intake as its own candidate record. Staff do not infer a shared identity from email or phone alone.
- **Request bounds.** The initial file limit is 5,000,000 bytes with a 5,100,000-byte multipart request ceiling and a separately bounded manifest and part count. Check forwarded-IP trust, rate and concurrent uploader budgets before body parsing. Consume only the manifest before verification, then stream into a private capped temporary file. Reject missing or out-of-order parts, extra files and unexpected fields. Stop or safely discard input with the same byte/time ceilings on early returns.
- **CAPTCHA and concurrency.** Match the Siteverify result to the configured hostname and endpoint action. The browser generates a random UUID idempotency key per logical submission and reuses it across retries of the same content. Store a fingerprint of canonical validated business fields and the declared PDF SHA-256, excluding the CAPTCHA token. Recompute the digest on first acceptance and on any upload retry. A matching committed key returns the same generic 202 with no record ID or mutation. An active lease yields a retryable 409, a different fingerprint yields 409 without record information, and a failed upload requires a fresh CAPTCHA token before reclaiming the key. Keep reservations for a proposed 48 hours and document the retry window. [Turnstile server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
- **Partial failures.** Reserve the application key and upload lease before the object write. Each takeover generates a fresh object key and lease token. The final transaction checks the lease token to fence stale writers. On known abort or validation failure, release the lease and queue deletion of any uploaded object. On uncertain commit, re-read the reservation before deleting and reconcile both stores with a scheduled sweeper. The sweeper uses a grace period, checks active leases and references, and removes abandoned objects. Keep temporary files scoped to one request and clean them up on error, disconnect, timeout or process restart.
- **Corporate intake.** `POST /api/v1/public/corporate-enquiries` applies the same-origin, rate, CAPTCHA and idempotency rules to a small JSON body. A transaction inserts the enquiry and a notification job. The notification carries an internal record link and minimal context. Conversion locks a confirmed enquiry and creates or explicitly links a company, creates one hiring requirement, and records the conversion and audit event atomically. A unique source enquiry constraint protects conversion against retries. Staff may manage multiple requirements per company.

## Résumé upload, scanning and promotion

~~~mermaid
sequenceDiagram
    participant API as Intake API
    participant Q as Private quarantine
    participant DB as PostgreSQL and job queue
    participant W as Worker
    participant AV as ClamAV
    participant A as Private approved storage
    API->>Q: Upload bounded structurally validated PDF, random key
    API->>DB: Commit pending résumé and unique scan job
    W->>DB: Claim scan job with lease and fencing token
    W->>Q: Read quarantined object and verify expected digest
    W->>AV: Stream bytes with limits and signature freshness check
    alt Clean result and matching bytes
        W->>A: Store verified bytes at reserved approved key
        W->>DB: Publish approved key and result under active lease
        W->>Q: Delete quarantine object or queue retry
    else Unsafe document
        W->>DB: Mark rejected and queue quarantine deletion
        W->>Q: Delete or isolate for approved incident retention
    else Scan unavailable, stale or timed out
        W->>DB: Keep pending and schedule bounded retry or alert
    end
~~~

Start with unencrypted PDF only. The structurally valid PDF must pass type checks and parser-backed validation of the complete file. Require readable structure and reject malformed, encrypted, active-content, embedded-file and unsupported structures, including parsable trailing content outside the accepted format. Enforce CPU, memory, page/object and expanded-content limits. Parser warnings, timeouts and unverifiable structures fail validation. The scanner runs against the same bytes. A positive clean verdict, expected digest and current signatures are required before promotion. A structurally valid file is still untrusted. Phase 3 must select a maintained parser and verify its handling of the chosen PDF profile with fixtures. [qpdf structural-check documentation](https://qpdf.readthedocs.io/en/stable/cli.html), [ClamAV container guidance](https://docs.clamav.net/manual/Installing/Docker.html).

Workers use short claim transactions with `FOR UPDATE SKIP LOCKED`, lease expiry, heartbeat under bounded job deadlines and fenced state transitions. Use stable per-job idempotency keys, exponential backoff with jitter, attempt ceilings and a dead-letter state. Approvals recheck deletion and privacy holds. Reserve an immutable approved destination once and adopt it after a retry only if its bytes match the verified digest. The database controls visibility, so a successful object write followed by an unsuccessful database commit leaves no staff download path. Reconciliation can complete a matching operation or remove the extra object safely. Extend this queue to notifications, storage reconciliation, retention, privacy reconciliation and alerts. [PostgreSQL locking clause](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE).

## Staff authentication

~~~mermaid
sequenceDiagram
    participant S as Staff browser
    participant API as Fastify auth
    participant Auth as Supabase Auth and JWKS
    participant DB as Staff and session store
    S->>API: Get pre-auth session and CSRF token
    S->>API: Submit credentials with CSRF token
    API->>API: Validate origin and throttle login
    API->>Auth: Verify credentials through the Auth SDK
    Auth-->>API: Identity token at initial assurance level
    API->>DB: Confirm active staff or valid owner-issued invitation
    API-->>S: Rotate session and return MFA step
    S->>API: Enrol or verify TOTP within restricted session
    API->>Auth: Verify MFA and get elevated identity token
    API->>API: Verify signature, issuer, audience, expiry, subject and AAL
    API->>DB: Recheck staff, store new session and audit login
    API-->>S: Rotate opaque HttpOnly cookie and return staff DTO
    S->>API: Protected request with cookie
    API->>DB: Confirm current session, active staff and resource scope
    API-->>S: Return authorized response or generic denial
~~~

Owner invitations start from a restricted staff endpoint and channel. Initial owner provisioning is a controlled operational action. Keep login, invitation and recovery sessions distinct from authorized sessions. Recovery links use a fixed same-origin redirect and provider-supported code exchange. Rotate local session IDs after successful password authentication, MFA and password reset, and revoke staff sessions on account changes and logout. Access and refresh tokens remain server-side. Apply `aal2` to all production staff access and exercise the same rule with synthetic staff in local integration tests. See [SECURITY.md](SECURITY.md) for lifecycle, verification and recovery details. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa), [Supabase JWTs](https://supabase.com/docs/guides/auth/jwts), [Supabase sessions](https://supabase.com/docs/guides/auth/sessions).

## Résumé downloads

~~~mermaid
sequenceDiagram
    participant S as Staff browser
    participant API as Fastify admin
    participant DB as Staff, recruitment and audit
    participant A as Private approved storage
    S->>API: GET /api/v1/admin/candidates/{candidateId}/resumes/{resumeId}/download
    API->>DB: Verify session, active staff, role and candidate scope
    API->>DB: Check résumé belongs to candidate and is approved
    alt Authorized and clean
        API->>DB: Durably record download authorization
        API->>A: Read approved object and check stored metadata
        A-->>API: Private PDF response stream
        API-->>S: PDF attachment, no-store response
    else Unauthorized, pending or deleted
        API-->>S: Generic 401, 403 or 404
    end
~~~

Start with backend streaming to keep access on the same origin, centralize auditing and avoid transferable download links. Use the approved bucket's read-only credential, a fixed safe filename, `Content-Disposition: attachment` and `Cache-Control: private, no-store`. Enforce download limits and stream without buffering. Deny access if authorization logging fails. A scoped server-generated URL with a maximum 60-second life is a later capacity option, subject to review of provider response headers and leakage risks. [R2 presigned URL behavior](https://developers.cloudflare.com/r2/api/s3/presigned-urls/).

## Database design

~~~mermaid
erDiagram
    STAFF ||--o{ STAFF_SESSIONS : uses
    STAFF ||--o{ CANDIDATE_ASSIGNMENTS : receives
    STAFF ||--o{ REQUIREMENT_ASSIGNMENTS : receives
    STAFF ||--o{ CANDIDATE_NOTES : writes
    STAFF o|--o{ STATUS_HISTORY : records
    STAFF o|--o{ AUDIT_LOGS : acts
    STAFF o|--o{ PRIVACY_REQUESTS : reviews
    CANDIDATES ||--o{ CANDIDATE_ASSIGNMENTS : has
    CANDIDATES ||--o{ RESUMES : versions
    RESUME_OBJECTS ||--o{ RESUMES : stores
    CANDIDATES ||--o{ APPLICATIONS : submits
    CANDIDATES ||--o{ CANDIDATE_NOTES : receives
    CANDIDATES ||--o{ CONSENT_RECORDS : grants
    NOTICE_VERSIONS ||--o{ CONSENT_RECORDS : governs
    CANDIDATES o|--o{ PRIVACY_REQUESTS : subject
    COMPANIES o|--o{ CORPORATE_ENQUIRIES : linked
    COMPANIES ||--o{ HIRING_REQUIREMENTS : opens
    CORPORATE_ENQUIRIES o|--o| HIRING_REQUIREMENTS : converts
    HIRING_REQUIREMENTS ||--o{ REQUIREMENT_ASSIGNMENTS : has
    HIRING_REQUIREMENTS ||--o{ APPLICATIONS : fills
    HIRING_REQUIREMENTS o|--o{ CANDIDATE_NOTES : scopes
    APPLICATIONS ||--o{ STATUS_HISTORY : tracks
    CANDIDATES o|--o| SUBMISSION_REQUESTS : creates
    CORPORATE_ENQUIRIES o|--o| SUBMISSION_REQUESTS : creates
    RESUME_OBJECTS o|--o{ BACKGROUND_JOBS : processed_by
~~~

Use UUID primary keys, `timestamptz` in UTC, explicit nullability and checked status domains. Give mutable records `created_at` and `updated_at`. Immutable event rows use `occurred_at` or `created_at`. In the proposal below, FK columns point to their named tables unless described otherwise. Use DB constraints for pair uniqueness, valid state transitions through transactional services, and foreign keys across related resources.

| Table | Proposed fields and invariants |
| --- | --- |
| `staff` | Unique provider user UUID, display name, role `owner/admin/recruiter`, state `invited/active/inactive`, issuer-owned invitation reference and invited-by staff FK. Roles come from this table. Prevent disabling the last active owner in a transaction. |
| `staff_sessions` | Session ID using the session library, nullable staff FK for pre-auth, explicit stage, encrypted provider token material when needed, provider session ID, CSRF state, idle/absolute expiry and revocation time. Index staff and expiry. Pre-auth, recovery and invitation sessions remain purpose-bound and short-lived. |
| `candidates` | Full name, canonical email, normalized phone, location, experience in years, preferred role, optional qualifications, intake status, retention due date and restricted/purge state. Index email, phone and `(created_at DESC, id DESC)` for authorized lookup. Neither contact value is unique. |
| `resume_objects` | Candidate FK, immutable quarantine/approved object keys, SHA-256, size, PDF media type, lifecycle `pending/scanning/approved/rejected/purging/deleted`, scan version and verdict time. Keys are unique when present. Deduplicate approved storage only within one candidate and only for identical verified bytes. The same bytes under different candidate identities remain isolated. |
| `resumes` | Candidate FK, object FK, monotonically increasing version and added time. Unique `(candidate_id, version)` and composite FK to `(candidate_id, id)` on `resume_objects` prevent cross-candidate references. Lock the candidate row when allocating version numbers. |
| `corporate_enquiries` | Company name, contact name, business email, normalized phone, estimated volume, requirement details, state `new/reviewing/confirmed/closed/converted` and nullable company FK. Index state and creation date. |
| `companies` | Display name, optional verified domain, active state and contact metadata added by authorized staff. Company identity linkage requires explicit review. |
| `hiring_requirements` | Company FK, nullable unique source enquiry FK, immutable conversion fingerprint when created from an enquiry, title, details, target headcount, owner staff FK and state `draft/open/paused/filled/closed`. Check positive bounded headcount. |
| `applications` | Candidate and requirement FKs, state `new/screening/shortlisted/interview/offered/placed/closed`, optional assigned staff, optimistic version and timestamp. Unique candidate/requirement pair for the initial lifecycle. Index `(requirement_id, status, updated_at)` and `(candidate_id, created_at)`. |
| `candidate_assignments`, `requirement_assignments` | Staff and resource FKs, grantor and timestamps. Resource/staff pair unique. Index by staff and resource. Reassignment revokes prior resource access on subsequent requests. |
| `candidate_notes` | Candidate, author and optional requirement FKs, bounded plain text and creation timestamp. Requirement-scoped notes reference the matching candidate/requirement application pair. Internal notes without a requirement are limited to owners and admins. |
| `status_history` | Application FK, prior/new status, actor FK and time. Append with application update under the same row lock. |
| `notice_versions`, `consent_records` | Version, locale, purpose and published notice reference or digest. Candidate consent records bind notice version, purpose, decision and time. Withdrawal is a new event. |
| `privacy_requests` | Type `access/correction/withdrawal/deletion`, nullable candidate/reviewer FKs, workflow state, verified timestamp, delivery route reference and deadline. Keep verification challenges in a separately scoped short-lived table with token digest, expiry, usage time and attempt limits. |
| `audit_logs` | Actor UUID or system identity, action, resource type and optional UUID, outcome, narrow metadata, correlation ID and timestamp. Append-only grant for runtime, restricted reads, timestamp/actor/resource indexes. Retain limited identifiers according to approved audit policy. |
| `background_jobs` | Type, versioned minimal payload, nullable object FK, dedupe key, state, attempt count, run-after time, lease token and expiry, and bounded error code. Partial index on runnable jobs and lease expiry. Keep deletion metadata until cleanup completes. |
| `submission_requests` | Operation plus opaque key digest, request fingerprint, status, fenced lease and expiry, nullable candidate/enquiry receipt FKs, and temporary object key. Unique `(operation, key_digest)`. A check ties the receipt type to the operation. Expire resolved rows when the retry window closes. |
| `rate_limit_windows` | Route scope, protected limiter key digest, count and window expiry, with a unique key per bucket/window. Atomic updates and bounded cleanup support multiple API instances. |
| `deletion_markers` and `retention_policy` | Minimal resource IDs and purge times for restore reconciliation, plus audited versioned retention policy and hold metadata. Keep an independent encrypted deletion ledger across restores. |

Keep operational recruitment tables in a non-exposed `recruitment` schema and apply the separate runtime grant model in [SECURITY.md](SECURITY.md). Use parameterized Drizzle queries. Default candidate listing order is `created_at DESC, id DESC`, with a cursor scoped to the filter and resource permissions. Prefer index-backed exact contact filters for authorized users. Keep browser filters holding contact data out of query strings and logs. No cascading database action should be expected to delete a storage object. Purge uses a durable manifest with idempotent worker deletion and confirms cleanup before final database removal.

## Role and resource matrix

| Operation | Public | Recruiter | Admin | Owner |
| --- | --- | --- | --- | --- |
| Submit application, enquiry or privacy request | Allowed | Public contract | Public contract | Public contract |
| List or read candidates | Denied | Assigned candidate or candidate attached to an assigned requirement | All | All |
| Read application and status history | Denied | Assigned requirements only | All | All |
| Read approved résumé attachment | Denied | Accessible candidate and exact approved version | All accessible versions | All accessible versions |
| Add notes or update application status | Denied | Scoped application only | All | All |
| Read global recruiter notes | Denied | Denied | Allowed | Allowed |
| Review or convert enquiries | Denied | Denied | Allowed | Allowed |
| Create or edit requirements and assign staff | Denied | Denied | Allowed | Allowed |
| Review and resolve verified privacy requests | Denied | Denied | Assigned case handler | Allowed |
| Bulk export, irreversible manual purge approval | Denied | Denied | Denied | Allowed with recent MFA and audit |
| View full security audit, change policy, invite or deactivate staff, change roles | Denied | Denied | Denied | Allowed with recent MFA |

Within a recruiter-scoped candidate record, return only applications and notes for that recruiter's assigned requirements. Do not expose other assignments, corporate contacts or global notes. Reapply scope on lists, nested resources and exports. Admin candidate or requirement assignments cannot create a staff account or change its role. Proposed owner MFA freshness for especially sensitive actions is five minutes, verified on the server using the timestamp of a completed MFA challenge.

## HTTP API

The [OpenAPI contract](docs/openapi.yaml) is the endpoint specification. Public intake and privacy initiation return uniform generic 202 responses. Protected reads use field allowlists. Cookie-authenticated mutations require an origin check and CSRF token, including login and recovery completion. `404` conceals out-of-scope resource existence, `403` denotes a denied permission, `409` denotes a conflicting retry or state transition, and `503` denotes a retryable infrastructure failure. Error shapes include a generated request ID and safe field-level codes. Never include credentials, signed links, candidate existence or raw stack traces in errors. [OpenAPI 3.1.1](https://spec.openapis.org/oas/v3.1.1.html).

## Local and future production deployment

| Concern | Local target after approval | Future production proposal |
| --- | --- | --- |
| Browser origin | `http://localhost:3000`, with Vite restricted to loopback and `/api/v1` proxied internally. A separate local Docker HTTPS profile verifies secure-cookie behavior. | Existing site origin, TLS reverse proxy serves hashed assets and routes API requests internally. SPA shell and admin/API responses receive different cache policies. |
| Runtime | Host API, worker and private directories. Docker Compose runs the PDF validator, native ClamAV, test mail and local Supabase Auth. Native PostgreSQL holds recruitment data. Bind development services to loopback. | Pinned app containers plus worker and restricted scanner on a private network, with private R2 storage. One 8 GiB host as a benchmark starting point. Move scan capacity when the measured backlog or resource budget requires it. |
| External dependencies | Local verifier stub with deterministic synthetic fixtures. Optional official Turnstile sandbox tests only when outbound access is approved. Use synthetic candidate/staff data, local DB, storage and test inbox. | Independent Supabase, R2, Turnstile, managed key, SMTP and monitoring settings. Production startup rejects test CAPTCHA and local bypass settings. |
| Service checks | Process liveness and safe readiness output. Integration tests exercise both dependency failure and clean shutdown. | Health, readiness, separate scan readiness, queue lag, stale signatures and alerting. Pause unsafe ingress if quota or quarantine readiness fails. Drain HTTP and worker leases during shutdown. |
| Delivery and rollback | Reproducible lockfile, migrations and container images. CI tasks use temporary local services and synthetic fixtures. | Versioned images, expand/contract migrations, separately run migration job, tested restore and previous image rollback with compatible schema. No automatic database rollback on image failure. |
| Recovery | Restore a synthetic database and an approved object manifest into an isolated stack. | DB backups plus encrypted approved-file copies in isolated storage/credentials. Restore to a separate environment, apply deletion ledger, reconcile objects, verify permissions and switch only after review. |

In production allow ingress only through the reverse proxy. Configure proxy trust by a specific internal peer or network, strip untrusted forwarded headers, and mirror upload/time limits at edge and API. Use separate credentials, storage and identity projects for any future staging environment. [Supabase local development](https://supabase.com/docs/guides/local-development), [ClamAV Docker sizing](https://docs.clamav.net/manual/Installing/Docker.html), [Supabase backups](https://supabase.com/docs/guides/platform/backups).

## Infrastructure cost estimate

Illustrative USD monthly budget checked 5 December 2026. Assumptions are 1,000 submissions per month, 400 in a busy intake window, 0.75 MB average PDF, five to ten staff, one production database and about six months of files solely for pricing. Those assumptions yield roughly 4.5 GB active files, 9 GB including one full backup copy, plus transient quarantine. No retention period is approved by this estimate. For a 400-file peak at the cap, plan for up to 2 GB of quarantine data while uploads and scans settle.

| Item | Monthly starting estimate | Assumptions |
| --- | --- | --- |
| Supabase Pro | USD 25 | One small project and daily backups with a seven-day provider window at the time of review. [Supabase pricing](https://supabase.com/pricing) |
| Container host and ClamAV | USD 48 | Example 8 GiB shared-CPU DigitalOcean host running proxy, API and scanner workloads. Benchmark concurrency and budget separate compute if needed. [Droplet pricing](https://www.digitalocean.com/pricing/droplets), [ClamAV sizing](https://docs.clamav.net/manual/Installing/Docker.html) |
| Cloudflare R2 Standard | USD 0 at modeled primary volume | Within the published Standard free allowance if other projects share little usage. Overage starts at USD 0.015 per GB-month plus operations after allowances. Independent backup pricing depends on the provider and account. [R2 pricing](https://developers.cloudflare.com/r2/pricing/) |
| Turnstile | USD 0 at modeled volume | Free plan, subject to provider terms. [Turnstile plans](https://developers.cloudflare.com/turnstile/plans/) |
| Transactional mail, keys, independent backups and monitoring | USD 5–40 planning allowance | Vendor and volume dependent. Confirm quotations, transfer, keys, retention and delivery before purchase. |
| Modeled production total | **USD 78–113** | Excludes taxes, staff time, existing domain, a second environment and high availability. Daily-backup recovery and a single compute host are accepted only after RPO/RTO review. |

Point-in-time recovery is an optional budget increase from about USD 100 per month plus any required compute changes. Test on the local machine without new hosted spend. Monitor scanned requests, queue lag, storage bytes, email volume and bills. Approve quotas and alert thresholds before deployment. [Supabase PITR pricing](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery).

## Implementation roadmap and verification

| Phase | Deliverable | Verification before moving forward |
| --- | --- | --- |
| 0 | Architecture, schemas, diagrams, API contract, threat model, security and cost review | Review assumptions, route boundaries and failure scenarios. Approve architecture before backend coding. |
| 1 | Strict TypeScript Fastify workspace, local topology, database grants, versioned migrations and health | Clean migration, repeat run, restricted credential tests, log redaction, readiness and strict build. |
| 2 | Owner provisioning, staff login, MFA, recovery, sessions and scoped permission enforcement | Wrong signature/issuer/audience, expired sessions, unavailable JWKS, missing MFA, CSRF, throttling, deactivation and every denied role/resource combination. |
| 3 | Candidate intake, PDF verification, quarantine and scan/promotion worker | Valid and malformed fields, invalid CAPTCHA, duplicate and concurrent retries, volume limits, oversized and spoofed files, encrypted or unsafe documents, scanner unavailability, R2 and SQL failure, and orphan reconciliation. |
| 4 | Candidate detail/listing, applications, approved résumé retrieval, scoped notes and status history | Cursor isolation, cross-resource access denial, unscanned/withdrawn download denial, audit before streaming and safe output. |
| 5 | Enquiry intake, staff review and conversion, requirement assignment | Duplicate conversion, contention, foreign keys, permissions and durable notification retries. |
| 6 | Remaining job types, retention, verified privacy processing, audit and operational alerts | Worker crashes/leases, wrong mailbox verification, deletion and file cleanup, restoration with deletion markers, audit coverage and redaction. |
| 7 | Preserve public design while integrating forms and protected console | Playwright with synthetic data for public forms, staff login, responsive layout, keyboard navigation, accessible validation and existing animations. |
| 8 | Hardening, release verification and deployment/rollback readiness | Parameter binding, safe rendering and CSV formula mitigation, dependency and secret scans, concurrency that represents a 400-person campaign, backup and restore drill, incident response and rollback. |

Each phase records decisions, changed files, relevant test evidence, residual risk and unresolved assumptions. Maintain the OpenAPI contract and threat model alongside changes. Compile production release evidence before considering any deployment.

## Decisions and unresolved questions

| Decision | Review required |
| --- | --- |
| Single origin and modular monolith with a PostgreSQL queue | Confirm the owner of the existing domain and reverse proxy. Local work requires no change to either. |
| Private, PDF-only intake and backend downloads | Confirm PDF-only launch is acceptable, the applicant notice covers that limit, and a separately reviewed résumé version upload workflow is required for launch or can follow. |
| No anonymous identity merges | Confirm which staff may resolve duplicates and which records can be linked manually. |
| Explicit resource assignment | Confirm the role matrix, admin privacy case assignment, owner succession and the company owner identity for provisioning. |
| TOTP MFA and server-side sessions | Approve recovery verification, session expiry, recent-MFA window, and whether mandatory dual review for irreversible actions is practical. |
| Privacy requests and retention | Approve notice language, lawful purposes, candidate verification, preservation holds, deletion schedule, backup exception periods, target response times and independent privacy review. |
| Private data geography | Approve Supabase/project, R2, host, key, mail, backup and monitoring regions and access controls. R2 location hints alone provide no residency guarantee. [Supabase regions](https://supabase.com/docs/guides/platform/regions), [R2 data location](https://developers.cloudflare.com/r2/reference/data-location/) |
| Cost and availability | Confirm monthly budget, peak upload pattern, shared recruiter-office networks, recovery objectives, acceptable downtime and whether PITR or additional scan capacity is needed. |
| External mail and share policy | Select a transactional provider and approved notification recipients. Résumé sharing with prospective employers stays a separate reviewed process. |
