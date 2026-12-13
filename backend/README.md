# ProStaffino local backend

This is the local development foundation for [the approved architecture](../ARCHITECTURE.md). It provides liveness, PostgreSQL readiness, staff authentication, TOTP MFA, staff role enforcement, and anonymous candidate intake with private résumé scanning. Staff résumé retrieval and recruitment management APIs remain future phases. Existing recruitment panels marked as demo data still use browser storage.

## Start locally

Use Node.js 24 and either local PostgreSQL 16 utilities or Docker Compose. From the repository root:

```bash
npm ci --prefix backend
npm run db:local --prefix backend
npm run db:migrate --prefix backend
npm run auth:local --prefix backend
npm run resume:local --prefix backend
npm run dev --prefix backend
```

Start the frontend separately with `npm run dev`. The Vite server listens on `127.0.0.1:3000` and proxies `/api/v1` to Fastify at `127.0.0.1:4001`.

In another terminal, start the résumé worker with `npm run resume:worker --prefix backend` after the backend build. The worker polls PostgreSQL for new uploads and can be restarted independently.

```bash
curl -fsS http://localhost:3000/api/v1/health/live
curl -fsS http://localhost:3000/api/v1/health/ready
```

Both endpoints return `{"status":"ok"}` when ready. Liveness is independent of the database. Readiness returns a generic 503 if the runtime login cannot read the expected migration marker. Unknown API paths return a generic JSON 404.

The setup command creates a dedicated PostgreSQL database at `127.0.0.1:55432` and saves its data in `backend/.local/postgres`. It uses `pg_config --bindir` by default. Set `PG_BIN` to the PostgreSQL 16 binary directory when several versions are installed. The commands can be rerun without resetting data or reapplying completed migrations. To stop native PostgreSQL without removing data:

```bash
"$(pg_config --bindir)/pg_ctl" -D backend/.local/postgres -m fast stop
```

For a fresh workspace using Docker, replace the native database startup command with `npm run db:local --prefix backend -- docker`. The Compose service uses a private host-loopback port mapping and a named data volume. Choose one database driver per workspace. To stop the Docker database, run `docker compose --env-file backend/.local/database.env -f backend/compose.yaml stop`.

The setup commands generate read-restricted configuration files for the local API, migration login, Auth and bootstrap credentials. These files are ignored by Git. Example files are safe to share. Keep the databases private and use synthetic data in development.

## Staff sign-in and local email

Run Docker before starting Auth. `auth:local` starts Supabase Auth and a separate identity database in Docker. The Auth service listens on `127.0.0.1:54321`. A Mailpit test inbox listens on `127.0.0.1:55026`. SMTP and browser traffic both stay on the machine. Stopping the Auth stack preserves its identity volume.

The local Auth container keeps up to two idle PostgreSQL connections and allows four open connections. This lets password sign-in and consecutive TOTP requests reuse connections. A provider timeout returns a temporary service error. A rejected authenticator code still returns an MFA verification error.

Open `http://localhost:3000/admin/login`. In a fresh workspace, run `npm run auth:owner --prefix backend -- <staff-id>` once. The script reads the password from the terminal without echo and gives the owner a local `.test` email alias. The staff ID is case-insensitive. On first sign-in, scan the QR code in an authenticator app and enter its current code. The API requires Supabase assurance level AAL2 before granting a staff session.

Owners can invite staff and change access under **Staff & Access**. Invitation and password reset links are available in the local test inbox and expire after ten minutes. Staff can receive the Owner, Admin or Recruiter role. Recruiters see counts for assigned work. Management of staff accounts requires an active Owner and an authenticator check within five minutes. All privileged API routes derive staff identity and role on the server. Logout, password changes and role/access changes revoke the affected application sessions.

The local HTTP profile uses a signed HttpOnly, SameSite cookie, exact Origin checks, and a session-bound CSRF token. Provider sessions are encrypted in PostgreSQL. This Phase 2 local profile uses a 30-minute staff session capped by the verified provider token expiry. Staff sign in again when it expires. The longer session renewal policy, production Secure cookies and asymmetric signing remain deployment work.

## Schema, access and migration workflow

- `src/db/schema.ts` defines the 24 tables, PostgreSQL enums, foreign keys, checks and indexes. Drizzle's SQL, snapshot and journal files are in `drizzle/`. Generate new changes with `npm run db:generate --prefix backend -- --name change_name`, review the SQL and then migrate. Use a new migration for corrections after a migration has been applied.
- The local bootstrap identity provisions the database and login roles. A separate, non-superuser migrator owns the schema and migration journal. The HTTP process loads a read-only health login and, when Auth is configured, restricted login/session and staff administration credentials. Migration and recruitment bootstrap credentials are kept separate.
- The second migration grants narrowly scoped privileges for future intake, authentication, administration, workers, purging and audit access. The intake login can create a quarantined object record but cannot set its approval fields or read candidate contact data. Audit writers cannot alter audit rows. Local Supabase-style roles model negative privilege tests. Recruitment remains in a private schema. Hosted Supabase configuration and identity verification are deferred to their approved phases.
- SQL permissions define service boundaries. The Phase 2 dashboard checks recruiter assignments. Detailed recruiting endpoints, job execution, storage reconciliation, and privacy workflows require later application logic. The local IP limit is per process. Credential, MFA and recovery attempt limits use PostgreSQL counters keyed without recording the submitted identifier.

## Verify

```bash
npm run typecheck --prefix backend
npm test --prefix backend
npm run test:db --prefix backend
npm run test:auth --prefix backend
npm run build
```

The database integration tests use separate restricted local logins and roll back synthetic inserts. They check the migration count and schema, denied public reads, scoped runtime grants, cross-candidate résumé ownership, audit separation, and queue/idempotency constraints. The API tests cover readiness failure, graceful pool closure, security headers, basic throttling and log redaction. Compose configuration can be validated without starting its database by supplying a non-secret placeholder to `docker compose config --quiet`.

## Phase 1 implementation record

| Files | Purpose |
| --- | --- |
| `package.json`, `package-lock.json`, `tsconfig*.json` | Independent, pinned backend workspace and strict TypeScript checks |
| `src/app.ts`, `src/config.ts`, `src/server.ts` | Loopback-only Fastify startup, health responses, safe logging, and shutdown |
| `src/db/`, `drizzle.config.ts`, `drizzle/` | Typed schema, PostgreSQL readiness probe, and versioned migrations |
| `scripts/local-db.mjs`, `compose.yaml`, `.env*.example` | Isolated database provisioning and configuration templates |
| `test/` | API and database permission tests with synthetic data |
| Root `vite.config.js`, `.gitignore`, `README.md` | Same-origin proxy, protection for backend files and local secrets, and setup link |

The implementation uses native PostgreSQL 16 for the running local instance. Compose configuration was checked separately. Provider-specific Supabase access, scanner isolation, deployment controls, and application-level authorization require verification in the later phases identified by the [architecture roadmap](../ARCHITECTURE.md#implementation-roadmap-and-verification).

## Phase 2 implementation record

The Auth Compose stack and scripts start the isolated provider, deliver local test email, and provision the first owner. Migrations `0002` and `0003` add staff ID and email fields and scoped access grants. `src/auth/` implements provider claim verification, the encrypted database session store, MFA, staff provisioning and permissions. The admin React screens use the real API for authentication and staff access. `test/auth.integration.test.ts` covers the local service flow using synthetic accounts, including wrong TOTP codes, stale cookies, role restrictions, scope, invitation, recovery and deactivation.

## Phase 3 candidate intake

Open `http://localhost:3000/apply` or use **Apply Now** on a job to open the Talent Network form with the listing attached. Submit the candidate's details, declaration and recruitment consent with one unencrypted PDF or DOCX up to 5,000,000 bytes. Use sample candidate information and documents in this environment. The active retention setting controls the candidate's due date.

`resume:local` starts the isolated qpdf validator and ClamAV on `127.0.0.1:55028` and `127.0.0.1:55029`. Both images use small Alpine bases, and the scanner builds for the Docker host's architecture. `npm run resume:local --prefix backend -- --prepare` creates the local storage directories and builds the images without starting the services or downloading malware signatures. ClamAV downloads public signatures via FreshClam into one named volume on startup. Résumé bytes remain on this machine. The worker requires a parseable signature timestamp no older than seven days and a definitive clean verdict. Run `docker compose -f backend/compose.resume.yaml logs scanner` to see scanner initialization status.

Local storage uses separate `backend/.local/resumes/resume-quarantine/` and `resume-approved/` directories. The directories use `0700`, the files use `0600`, and writes publish atomically without replacing existing objects. Git ignores this data, and Vite denies web access. The intake API receives only a quarantine-write operation. The worker receives promotion and cleanup operations. These local processes run as the same operating-system user. Production R2 will supply its own credential boundary. The local challenge uses a deterministic test token and validates loopback origin. Real Turnstile challenges and Cloudflare R2 provisioning remain outside this local profile.

Fastify validates the form, file size, digest and type before writing into private quarantine. The isolated validator checks PDFs and limits DOCX archive size, expanded size, XML complexity and embedded content. A transaction records the candidate, consent, document version and durable scan job. The API returns a generic receipt and allows an unchanged request to be retried safely. A scanning failure leaves the submitted file inaccessible. Approved DOCX files can be downloaded by authorised staff. Automatic skills extraction still processes PDFs only.

The implementation lives in `src/intake/`, `resume-services/`, `compose.resume.yaml`, `scripts/local-resume.mjs`, and migration `0004`. The React form and `/apply` entry point live in `../src/components/`. The candidate file is no longer written by the job application form into browser storage. For the integrated scan tests, stop only the worker process so the test owns the queue, leave the API and dependency containers running, and run `npm run test:resume --prefix backend`. Fixtures use synthetic records. The suite checks a real clean scan and uses injected scanner outcomes for deterministic outage and rejection tests.

## Phase 4 candidate review

Sign in at `http://localhost:3000/admin/candidates`. Owners and admins can review current submissions and grant direct candidate access from the profile. Recruiters see candidates assigned directly or through an assigned requirement. Recruiter application history and notes are limited to their assigned requirements. The Candidates screen can link a profile to an open database requirement and update its status with a recorded history. General intake creates a candidate and résumé first. Phase 7 connects the Pipeline and reports to these records.

The API hides expired, restricted, purging and verified withdrawal or deletion records from recruitment. Search sends exact contact filters in the protected request body. Signed cursors are scoped to the staff member, role, route and filters, and the database reapplies current assignments on each page. Approved version downloads verify the file size and digest against the recorded scan, commit an audit event, and stream an attachment from private storage. All other scan states and out-of-scope requests are denied. This phase uses the existing PostgreSQL grants and approved storage directory.

With the local web app, Auth, API, scanner and résumé worker running, run `npm run test:recruitment --prefix backend`. The suite uses a synthetic public submission and disposable staff accounts.

## Phase 5 corporate enquiries

Open the [local employers section](http://localhost:3000/#employers) and choose **Start Hiring**. The form sends a same-origin JSON request and receives a generic receipt. It keeps the same submission key when retrying unchanged details. The public intake profile uses the existing local-only challenge substitute and PostgreSQL. Contact details stay in the recruitment database.

Owners and admins can open [Corporate Enquiries](http://localhost:3000/admin/enquiries), start review, confirm the enquiry, and convert it into a draft [Hiring Requirement](http://localhost:3000/admin/requirements). Conversion can create a company from the enquiry or explicitly link an existing company. The transaction saves the company link, requirement, conversion fingerprint, and audit entries together. Matching replays return the same requirement. An open requirement becomes available to link from Candidates. Recruiters can read only their assigned requirements and receive no employer contact fields.

The existing résumé worker also delivers enquiry alerts to the [local test inbox](http://127.0.0.1:55026). Alerts go to `recruitment@prostaffino.test` and contain a staff sign-in link. The worker retries SMTP failures with backoff and records the final queue result. SMTP delivery is at least once, with a stable message ID for retry identification. No new containers or database migrations are required.

With the API, Auth, local inbox, and worker running, run `npm run test:employers --prefix backend` to verify intake, review, conversion under contention, role scope, and notification delivery.

## Phase 6 privacy, retention, audit and alerts

After the Phase 6 migration, run `npm run privacy:local --prefix backend` to configure the existing API and worker with their separate local audit-read and purge credentials. Restart the API and `resume:worker` to pick up the files. The worker also handles retention and mail with the existing containers. The setup script preserves the local verification key on repeat runs.

- [Privacy requests](http://localhost:3000/privacy) accepts access, correction, withdrawal and deletion requests with a generic receipt. A matched address receives a one-use, 30-minute proof in [Mailpit](http://127.0.0.1:55026). The database stores the proof digest. Verified requests enter staff review. Shared addresses create an unlinked review case for manual identity checks.
- [Privacy Requests in the console](http://localhost:3000/admin/privacy-requests) shows verified cases to owners and assigned admin reviewers. Verification makes verified withdrawal or deletion cases unavailable to ordinary recruiting views. Staff record decisions without automatically disclosing data or editing contacts. An owner with recent MFA can approve the separate purge action or set a preservation hold. Reviewers retain a limited case view while recruiting access is restricted.
- [Security & Audit](http://localhost:3000/admin/security) requires an owner with recent MFA. The owner can activate a versioned retention policy, browse audit events and see recent delivery status for alerts. The initial candidate period uses the existing local setting of 30 days. Changes apply to new submissions. Audit expiry begins when the owner activates a policy. The backup reconciliation window informs marker retention. The local app does not create backups.
- The worker checks expired candidates every 30 seconds and skips active holds and open verified cases. During deletion, candidate access is blocked. Database rows keep the list of file keys until both private directories are clean. Successful purges add a minimal deletion marker that also blocks access if the same candidate ID is restored.
- The worker checks scanner readiness, overdue or dead jobs, detected malware, storage pressure, sign-in denials, download volume and overdue privacy cases every 45 seconds. Alerts are deduplicated by condition and hour and go to `ops@prostaffino.test` in Mailpit. Verification and alert jobs use bounded retries with lease checks.

Run `npm run test:privacy --prefix backend` with the local API, worker, ClamAV and Mailpit running. The suite submits synthetic résumés and verifies mailbox proof redemption, role scope, recent MFA, holds, purge and restore protection, retention policy versioning, audit visibility and local alert delivery.

## Phase 7 frontend integration

- [Apply](http://localhost:3000/apply) is the Talent Network page. Apply Now on a sample listing opens the same page with the role attached as context. Staff link candidates to private requirements from Candidates.
- [Employers](http://localhost:3000/employers), [Contact](http://localhost:3000/contact), and the **Start Hiring** dialog share corporate enquiry intake. The [About page](http://localhost:3000/about) reuses the site's existing sections. The navigation and footer link to the [staff sign-in](http://localhost:3000/admin/login) for password and MFA.
- The console reads Candidates, Enquiries, Requirements, Pipeline, reports, and security settings through the same-origin API. Admins and owners can create a draft requirement. Recruiters see only scoped records. [Settings](http://localhost:3000/admin/settings) opens the existing Security & Audit view for authorized owners.
- Website metrics accept only fixed event and page or form categories. PostgreSQL stores daily counts without cookies, contact fields, full URLs, or identifying values. The worker trims activity older than 90 days. Metrics count recorded activity, including repeated page views. Local challenges continue to use the existing localhost substitutes.
- Admins and owners can generate live aggregate reports for CSV or browser print/PDF. Candidate contact export has a 2,000-row cap and requires the owner role and a recent authenticator check. Both report generation and candidate exports create audit events.
- Apply migration `0006_public_and_console_integration` with `npm run db:migrate --prefix backend` and restart the API and résumé worker. No extra containers or dependencies are needed. Run `npm run test:integration --prefix backend` with the local services running.

## Phase 8 verification and deployment readiness

Use [the local release and rollback runbook](../docs/DEPLOYMENT.md) for the build, integration suites, synthetic backup restore and hosted release gates. Apply migrations through `0010_talent_network_applications` and rebuild the isolated validator before starting the updated API and worker.

## Provider integrations

See the [Turnstile and private R2 settings](../docs/DEPLOYMENT.md#turnstile-and-private-r2-storage). Use `PUBLIC_CHALLENGE=turnstile-test` to rehearse Cloudflare's dummy widget on localhost and `npm run test:r2 --prefix backend` to rehearse the private buckets with synthetic files.

## Structured employer intake

Start Hiring, Employers and Contact submit structured briefs through the existing corporate enquiry route. In **Client Submissions**, owners and admins can search, filter, inspect, assign, annotate, archive or convert them. Recruiters use their assigned internal requirements. Owners with recent MFA can export the applied filters as a bounded CSV without contact information or notes. See [Supabase staging](../docs/SUPABASE_STAGING.md) for a separate gated environment.

## PDF skills extraction

Rebuild the isolated validator before starting the updated worker. It uses `pdftotext` for at most the first ten pages of an approved PDF and retains only explicit skills from a bounded vocabulary. Files with no recognized skills are marked for manual review. The worker verifies the approved object's digest and size again and releases the temporary file. Staff can search within their existing candidate scope by a declared professional keyword or an exact extracted skill.

To test the sandbox with synthetic files, run `docker build --tag prostaffino-resume-validator:skill-rehearsal --file backend/resume-services/Dockerfile.pdf backend/resume-services` from the repository root, then run `node backend/scripts/test-pdf-extraction.mjs`. The rehearsal container runs without networking and is removed afterwards.
