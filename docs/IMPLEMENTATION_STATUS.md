# ProStaffino implementation status

The checked-out application is React and Vite on the frontend, with Fastify, Drizzle, PostgreSQL and Supabase Auth on the backend. The existing public forms, staff console, private scan pipeline, retention jobs and audit trail remain in use. The extended architecture and configuration are in the [Supabase staging guide](SUPABASE_STAGING.md). The [API contract](openapi.yaml) documents the current endpoints.

## Source inventory and legacy migration

Repository source, Git-tracked history in this checkout, dependency manifests and application configuration show a PostgreSQL backend. There is no ProStaffino MongoDB connector, collection definition, query or export available in this workspace. The running MongoDB container belongs to a different application. No records from that container were accessed. There is no source collection mapping to validate or import against this checkout.

| Source available in the repository | Destination and verification |
| --- | --- |
| PostgreSQL corporate enquiries | Keep the same record UUIDs, existing details and conversion relationships. Migration 0008 adds optional structured data, confirmed notice version, acknowledgement time, assignments and internal notes. An older record retains its original content. |
| PostgreSQL candidates and applications | Preserve UUIDs, role assignments and application history. Migration 0009 adds keyword indexing to declared professional fields. |
| PostgreSQL résumé metadata and original PDF objects | Keep the existing object references and digests. Approved objects can acquire a separate digest-linked extraction row. The local filesystem, R2 and Supabase Storage are distinct deployments. Moving files between stores requires a verified copy and inventory reconciliation. |
| Potential external MongoDB export | Blocked pending an authorised source and schema. Inventory collections and encrypted backups first. Map identifiers, timestamps, relationships, document references, nulls and duplicates from actual samples, then run a read-only dry run and replayable staged import. Reconcile counts, files and permissions before approving cutover. |
| Squad Assembler | The repository has a static preset component. The referenced adaptive conversation, ten canonical fields, RAG indexes and generation pipeline are unavailable in this checkout. The structured employer brief supports staff review and conversion into an internal hiring requirement. A delivery squad and client hiring headcount remain separate concepts. |

## Requirement and deliverable status

| Requirement | Status | Evidence or outstanding work |
| --- | --- | --- |
| PostgreSQL schema, migrations and existing flows | Implemented and verified | Versioned migrations 0008 and 0009 preserve earlier records, use UUID relationships and update the readiness marker. Disposable PostgreSQL ran the migration chain and exercised the integrated flows. |
| Replace MongoDB dependencies in this checkout | Not applicable | PostgreSQL is already the application database. |
| Import an external MongoDB database and validate cutover | Blocked | Requires an authorised source, collection samples, counts and a tested backup. No speculative importer or cleanup ran. |
| Supabase PostgreSQL and managed Auth configuration | Implemented but not verified on hosted services | The staging entry points require verified TLS PostgreSQL connections, HTTPS proxying, asymmetric Auth, Turnstile and TLS mail. Local configuration and equivalent integration behavior have test coverage. An actual hosted project still needs to be provisioned and rehearsed. |
| Private database access and staff authorization | Implemented and verified for the existing staff workspace | Restricted database roles, TOTP, CSRF, cookie flags and scoped recruitment operations were exercised on disposable services. Recruitment tables stay outside the Data API. |
| Multi-organisation identity and row isolation | Blocked for a multi-tenant launch | The current app has one staff workspace and tracks companies as internal records. Client memberships, ownership for existing candidates and the target delegation model need to be defined and implemented before tenant users get access. The tests establish staff assignment scope only. |
| Private Supabase Storage | Implemented and verified against local contract and policy tests | The adapter uses three scoped Auth identities. Tests exercise immutable writes, approved-object digest checks, delete confirmation and RLS using PostgreSQL fixtures. Actual operations against hosted Supabase Storage remain unverified. |
| Secure résumé handling | Implemented and verified locally | PDF and DOCX uploads require a matching digest, isolated document validation, malware scanning and audited, scoped downloads. Hosted storage verification remains open. OCR and DOCX skills extraction remain outside the current parser. |
| Résumé parsing and indexed candidate search | Partially implemented | A durable worker reads approved PDFs and indexes explicit skills from a small vocabulary. It stores skill labels, parser version and source digest. Professional keyword search also uses declared role, location and qualifications. Broader extraction, experience and education history, embeddings, hybrid semantic retrieval and human-reviewed candidate merges remain open. |
| Deduplication, retention and capacity | Partially implemented | Idempotency, immutable storage writes, per-candidate digest uniqueness, orphan reconciliation and signed cursors are available. Configurable 70%, 85% and 95% warnings use tracked object bytes. Cross-candidate deduplication and provider-side quota and bandwidth alarms need separate verification and policy. |
| Employer collection form and persistence | Implemented and verified locally | Up to five roles, an objective, location, timeline, budget and optional notes persist with an acknowledgement. Tests cover strict input, rejection of arbitrary organisation IDs, retries and receipt references. A real browser submitted two synthetic roles and displayed a receipt. The database recorded one submission, and the form fit a 390-pixel viewport. Hosted browser and accessibility sign-off remain open. |
| Client Submissions console | Implemented and verified at the API and database | Cursor search, status and date filters, stable sort, detail, assignment, notes, owner CSV, archival and authenticated conversion are implemented. The default table omits contact fields. A conversion carries an active assignment into the private requirement. Employer record erasure and converted-record retention need an approved workflow. |
| Squad Assembler and adaptive RAG | Blocked | The canonical field contract and adaptive implementation are missing. Candidate matching, generated squads, model calls and approval histories were not added. |
| Privacy operations and release security | Partially implemented | The app has verified privacy requests, retention and audited candidate purges. Review legal notices, employer retention, disclosure practices, staffing, incident response, accessibility and deployed cookie behavior before accepting real data. |
| Deployment, backup and performance documentation | Implemented and verified locally | See the staging guide and release runbook. Synthetic recovery verifies files, grants, derived-data deletion and deletion ledger replay. The local benchmark exercises a 10,000-row indexed page and a bounded company-and-role query. Provider backup recovery, traffic capacity, regional obligations and production sign-off remain open. |

## Verification and release classification

| Check | How to reproduce | Scope |
| --- | --- | --- |
| Portable checks and source and bundle secret patterns | `npm run verify` | Passed permission unit tests, backend typecheck and unit tests, both builds, code and built-artifact pattern scans. External/live suites are gated separately. |
| HTTPS and database integration | `npm run test:deployment --prefix backend` | Passed with disposable PostgreSQL and GoTrue. Covers RLS allow and deny cases, route and MFA checks, enquiry persistence, assignment, notes, CSV, approved downloads, derived skills and benchmark. This exercises the Supabase Storage policy SQL against a compatible PostgreSQL fixture. |
| PDF extraction sandbox | Build the isolated validator and run `node backend/scripts/test-pdf-extraction.mjs` | Passed with explicit skills in a synthetic PDF, a PDF without text and rejection of active content. |
| Recovery | `npm run test:restore --prefix backend` | Passed encrypted database and object restoration, grants, checksums, and replay of later deletions including extracted skill metadata. |
| Reverse proxy configuration | `caddy validate --config Caddyfile.staging --adapter caddyfile` with synthetic environment settings | Parsed and validated in a disposable container. Live certificates and routing still need a hosted rehearsal. |
| Actual hosted staging | Provision the [gated staging profile](SUPABASE_STAGING.md) and follow the checklist | Blocked pending a project, DNS, mail, billing and access configuration. |

- **Development-ready.** Use a synthetic dataset. Apply the migrations and rebuild the isolated validator before using the updated worker.
- **MVP-ready.** Treat the gated single-workspace staging deployment as the next release gate. Verify the real provider path, browser accessibility, alerts and restore before accepting a pilot.
- **Production-ready.** Pending hosted evidence, policy approval and an agreed sign-off. Any multi-organisation or live automated matching launch has additional blockers described above.

## Change inventory

| Area | Added or updated files |
| --- | --- |
| Data and access | `backend/drizzle/0008_client_submissions.sql`, `backend/drizzle/0009_resume_skill_extraction.sql`, Drizzle journal and snapshots, `backend/src/db/{schema,connection,migrate}.ts`, `backend/src/auth/{access,config,provider,routes}.ts` |
| Intake, work queues and storage | `backend/src/intake/{enquiries,hiring-brief,storage,r2,supabase-storage,config,worker,worker-main,leased-jobs,extraction,enquiry-notifications}.ts`, `backend/src/privacy/maintenance.ts`, `backend/resume-services/{Dockerfile.pdf,pdf-validator.mjs,skills.mjs}` |
| Reporting and console endpoints | `backend/src/recruitment/{repository,routes,employer-repository,employer-routes,submission-search}.ts` |
| Frontend | `src/components/{StartHiringModal,PrivacyPage}.jsx`, `src/admin/{AdminPortal,AdminEnquiries,AdminCandidates,AdminLogin}.jsx`, `src/services/{staffApi,demoStaffApi}.js` |
| Configuration and documentation | `backend/src/{app,server,config,web-profile,mail}.ts`, `backend/.env.staging.example`, `backend/supabase/{bootstrap.sql,storage-policies.sql,Caddyfile.staging}`, `.gitignore`, `README.md`, `backend/README.md`, `docs/{DEPLOYMENT,SUPABASE_STAGING,IMPLEMENTATION_STATUS}.md`, `docs/openapi.yaml` |
| Verification | `package.json`, `scripts/check-local-secrets.mjs`, `backend/scripts/{restore-drill,test-pdf-extraction}.mjs`, `backend/test/{database.integration,deployment.integration,staging-config,supabase-storage}.test.ts`, `backend/test/helpers/{local-submission,storage-policies,submission-benchmark}.ts` |

No repository files were removed by this implementation.
