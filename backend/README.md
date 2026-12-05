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

Open `http://localhost:3000/apply` or use **Apply Now** on a job. Both forms send the application directly to Fastify and collect the current privacy acknowledgement and recruitment consent. Upload one unencrypted PDF up to 5,000,000 bytes. Use sample candidate information and sample documents in this environment. The local 30-day retention value sets the candidate's due date. Scheduled deletion of candidate records belongs to Phase 6.

`resume:local` starts the isolated qpdf validator and ClamAV on `127.0.0.1:55028` and `127.0.0.1:55029`. Both images use small Alpine bases, and the scanner builds for the Docker host's architecture. `npm run resume:local --prefix backend -- --prepare` creates the local storage directories and builds the images without starting the services or downloading malware signatures. ClamAV downloads public signatures via FreshClam into one named volume on startup. Résumé bytes remain on this machine. The worker requires a parseable signature timestamp no older than seven days and a definitive clean verdict. Run `docker compose -f backend/compose.resume.yaml logs scanner` to see scanner initialization status.

Local storage uses separate `backend/.local/resumes/resume-quarantine/` and `resume-approved/` directories. The directories use `0700`, the files use `0600`, and writes publish atomically without replacing existing objects. Git ignores this data, and Vite denies web access. The intake API receives only a quarantine-write operation. The worker receives promotion and cleanup operations. These local processes run as the same operating-system user. Production R2 will supply its own credential boundary. The local challenge uses a deterministic test token and validates loopback origin. Real Turnstile challenges and Cloudflare R2 provisioning remain outside this local profile.

Fastify checks the request limit, validates the strict form and PDF, checks a content digest, and reserves an idempotency key before writing private quarantine storage. A transaction records the candidate, consent, document version, and durable scan job. The API returns a generic receipt. If storage or the validator is unavailable, retry with the same form and file. Unavailable scanning leaves a submitted PDF pending. The worker retries with bounded backoff, isolates PDF validation from scanning, and cleans up unreferenced objects after a grace period. Exhausted scan jobs are retained for inspection in state `dead` without making the files available.

The implementation lives in `src/intake/`, `resume-services/`, `compose.resume.yaml`, `scripts/local-resume.mjs`, and migration `0004`. The React form and `/apply` entry point live in `../src/components/`. The candidate file is no longer written by the job application form into browser storage. For the integrated scan tests, stop only the worker process so the test owns the queue, leave the API and dependency containers running, and run `npm run test:resume --prefix backend`. Fixtures use synthetic records. The suite checks a real clean scan and uses injected scanner outcomes for deterministic outage and rejection tests.
