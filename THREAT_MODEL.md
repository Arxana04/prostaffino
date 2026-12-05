# ProStaffino threat model

**Phase 0 STRIDE analysis · 5 December 2026**

The planned application accepts anonymous uploads and employer submissions, manages a staff-only recruitment console and processes candidate privacy requests. This analysis covers the proposed design. See [architecture and data flows](ARCHITECTURE.md), [security controls](SECURITY.md) and the [API contract](docs/openapi.yaml).

## Assets and adversaries

| Asset | Harm if compromised |
| --- | --- |
| Candidate identity, contact details and résumés | Exposure, targeted fraud, unauthorized sharing, or wrongful recruitment decisions |
| Corporate enquiries, requirements and notes | Commercial confidentiality loss and incorrect hiring activity |
| Account credentials, MFA factors, sessions and signing keys | Staff impersonation and broad data access |
| Storage objects, checksums, scan results and queue state | Malware exposure, document substitution or lost applications |
| Authorization, audit, consent and privacy records | Misuse that is hard to detect, incorrect deletion or inability to demonstrate processing history |
| Availability, backup state and deletion ledger | Interrupted intake, data loss and reappearance of purged records on restore |

Model anonymous abuse, compromised browsers or staff accounts, malicious or mistaken insiders, compromised third-party access, dependency failures and outright provider outages. Public input is untrusted at every boundary. Legitimate staff still require authorization for each resource and action.

## Trust boundaries

| Boundary | Data crossing | Guard |
| --- | --- | --- |
| Browser → reverse proxy → Fastify | Forms, files, cookies, API paths and filters | TLS, host/origin policy, constrained forwarding, admission limits, schema validation, CSRF and session/role checks |
| Browser and API → Turnstile | Challenge context and verification token | Expected host and action, short-lived verification, service timeout and strict CSP |
| API → Supabase Auth and key service | Credentials, MFA/recovery data, verified tokens and encrypted session storage operations | HTTPS, pinned issuer/JWKS, separate credentials, purpose-bound sessions and log redaction |
| API/worker → private PostgreSQL | Applicant/staff data, roles, queue and audit | Separate grants, TLS, private schema, transactions and scoped queries |
| API → parser and worker → scanner | Untrusted bounded PDF bytes | Private interface, independent resource limits, filesystem/process isolation and no storage/SQL credentials |
| API/worker → object storage | Quarantined bytes, approved bytes and object metadata | Private buckets, least privilege, immutable keys, digest verification and lifecycle reconciliation |
| Worker/Auth → SMTP and telemetry | Verification delivery, minimal notifications and alerts | Allowlisted providers and recipients, short-lived links, no candidate files, redacted events |
| Operational backup → isolated restore | Encrypted databases, approved files and deletion ledger | Independent credentials, integrity checks, deletion reconciliation and manual cutover |

## STRIDE risks and planned controls

Risk reflects a qualitative design review of likely impact and exposure. Residual levels assume successful implementation and verification.

| ID | STRIDE | Scenario and potential impact | Planned control and verification | Residual |
| --- | --- | --- | --- | --- |
| S1 | Spoofing | Staff impersonation through compromised credentials, a stale session or an identity token issued elsewhere | Supabase Auth and mandatory AAL2, verify signature/issuer/audience/expiry/subject, rotate sessions and recheck active staff per request. Test invalid token claims, refresh races, inactivity and deactivation. | Medium. Endpoint compromise and coerced MFA remain possible. |
| S2 | Spoofing | Fraudulent candidate contact or privacy request claims another person's identity | No automatic contact-based merge. Uniform receipts, verify stored mailbox possession, escalate ambiguous requests to staff and validate high-risk identity separately. Exercise shared addresses and transaction retries. | Medium. Account or mailbox compromise requires review. |
| T1 | Tampering | Uploaded content differs from the declared file or changes between verification, quarantine and approval | Bound upload, inspect PDF structure, independently compute digest, enforce immutable objects and compare digests before promotion. Test mismatched metadata, corrupt files, scanner failure and storage races with safe fixtures. | Medium. Unknown parser defects remain possible. |
| T2 | Tampering | Concurrent retries, stale jobs or overlapping status updates corrupt or duplicate records | Unique business/queue keys, optimistic versions, row locks, fenced leases and reconciliation. Test duplicate concurrent intake, enquiry conversion and expired worker lease handling. | Low to medium, depending on tested recovery windows. |
| T3 | Tampering | An authenticated browser request alters records without clear staff intent | Exact origin and CSRF token, strict input allowlists and explicit transactional state transitions. Verify denied cross-origin and missing-token requests on login and protected mutations. | Low. Browser compromise can act with a live session. |
| R1 | Repudiation | Applicant consent or staff action cannot be reconstructed | Immutable notice/consent records, append-only audit, actor/request identifiers and fail-closed logging for sensitive actions. Test audit coverage and denied ordinary edits. | Medium. Privileged operators still require oversight. |
| I1 | Information disclosure | Candidate PII or résumé leaks through public API, a cross-resource read, logs or caching | Explicit DTOs, private schemas, scoped queries, private buckets, attachment streaming, no-store and redaction. Test public access and mismatched candidate/résumé IDs across roles. | Medium. An authorized download can be copied. |
| I2 | Information disclosure | Recovery links, audit data or exports contain excessive personal data | Purpose-bound links with short expiry, referrer controls, low-PII notifications, allowlisted audit fields and owner-only exports with recent MFA. Verify outputs and log redaction. | Medium. SMTP and endpoint access are separate trust boundaries. |
| I3 | Information disclosure | Backup restoration reintroduces purged data or exposes snapshots | Independent encrypted backups, deletion ledger, isolated restore, object verification and reviewed cutover. Test restoration with synthetic purged records. | Medium. Backup retention policy and provider geography need approval. |
| D1 | Denial of service | Traffic or expensive files exhaust app, scanner, database or storage budgets | Apply layered rate/size/timeout/slot controls, bounded scanner and queue concurrency, storage quotas, alerts and controlled retry responses. Test representative peak and synthetic oversized cases. | Medium. A single host and shared provider remain availability dependencies. |
| D2 | Denial of service | CAPTCHA, SQL, storage or scan services become unavailable | Tight dependency timeouts, admission control, durable retries, health reporting, backups and explicit failed states. No clean approval from unavailable dependencies. | Medium. Public submissions may pause and scans may accumulate. |
| E1 | Elevation of privilege | Recruiter views another assignment or a staff member changes their role | Deny by default, current database roles, assignment predicates, owner-only staff operations and MFA freshness. Exercise all role and resource decisions, including nested endpoints. | Low to medium with assignment drift and insider risk. |
| E2 | Elevation of privilege | Hostile files or dependencies run code in an application process or access credentials | Isolated parser/scanner, non-root containers, resource limits, narrow storage grants, patching and dependency/image/secret checks. Verify filesystem, network and credential isolation with local synthetic tests. | Medium. Runtime and supply-chain defects remain possible. |
| E3 | Elevation of privilege | Overprivileged runtime database or service identity bypasses policy | Distinct migration and process roles, no runtime ownership or RLS bypass, private schema without Data API grants and isolated provider administration. Verify real test-role denial and default grants after migrations. | Medium. Privileged service compromise crosses some boundaries. |

## Failure decisions

| Failure | Expected response and reconciliation |
| --- | --- |
| CAPTCHA verification fails or is unavailable | Stop new or retried intake before file work. Return a safe validation or retry response. Prior committed matching requests may replay their uniform receipt. |
| Request drops or limits are exceeded | Close the bounded upload and remove the temporary file. Keep no candidate record unless the durable transaction committed. |
| Upload succeeds and DB write fails or result is uncertain | Keep the object private. Use the fenced idempotency reservation plus a grace-period sweeper to determine whether to preserve or delete it. |
| Worker fails after scanning or approved write | Retry or reconcile the object under a new fenced lease. Expose no download until a valid DB approval is committed. |
| Scanner unavailable, signature database stale, file unsafe or malformed | Keep scan failures pending for retry and alert after bounds. Mark unsafe files rejected and dispose of or isolate them according to the approved incident policy. |
| Session verification, role lookup or download audit write unavailable | Fail closed for the privileged operation. Return generic errors with a correlation ID. |
| SMTP outage or ambiguous privacy proof | Retry minimal notifications with dedupe where supported. Keep privacy case unverified or under manual review. |
| Privacy purge or restoration partially fails | Keep the record inaccessible, retain the deletion manifest, retry and reconcile before marking completion or reopening service. |

## Review gates

Approve PDF scope, staff assignment model, ownership and recovery, peak controls, retention, data region and backup objectives before their implementation phases. Before deployment, require evidence for private database/storage access, authorization tests, CAPTCHA and upload limits, scanning isolation and failure behavior, audit and logging, restore drill, data-handling review and incident ownership. Track residual risks and compensating measures by ID. A working build alone cannot establish that the planned controls are effective.
