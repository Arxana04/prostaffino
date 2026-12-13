# ProStaffino Product Requirements Document

**Status** — Draft for review

**Last updated** — 10 December 2026

## Product overview

ProStaffino is a recruitment website and staff console. Candidates can explore example roles and submit a résumé. Employers can describe a hiring need. ProStaffino staff can review both submissions, turn confirmed enquiries into internal hiring requirements, and track candidates through placement.

Candidates need a clear way to submit their details and understand how their résumé will be handled. Employers need to provide enough context for a recruiter to follow up. Staff need a shared record of each handoff, with access limited to the people who need it.

## Users and goals

| User | Goal |
| --- | --- |
| Candidate | Find relevant roles, submit a résumé without creating an account, and request access to or changes to personal data. |
| Employer contact | Submit hiring needs and contact details so the recruitment team can follow up. |
| Recruiter | Review assigned candidates and requirements, add notes, and move applications through the pipeline. |
| Admin | Review incoming candidates and enquiries, manage requirements and assignments, and review assigned privacy cases. |
| Owner | Oversee recruitment, manage staff access, and authorize sensitive actions such as candidate exports and purges. |

## Release scope

The first release focuses on public intake and staff-led recruitment. The current repository includes the public site, backend-connected forms, staff console, and local release tooling. The public job section uses sample listings. A listing can prefill a role on the application form. Staff explicitly link a submitted candidate to an open internal requirement, and the requirement stays private.

Candidate and employer accounts, employer self-service job publishing, live publication of staff requirements, automated matching, interview scheduling, and external résumé sharing are outside this release scope. The staff console demo uses sample data for previewing workflows.

## Functional requirements

### Public site and candidate intake

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| PUB-01 | Provide public Home, About, Apply, Employers, Contact, and Privacy pages with clear entry points for candidates and employers. | A visitor can reach the relevant form on desktop and mobile. Staff sign-in opens independently of the public forms. |
| CAN-01 | Show searchable sample roles with industry filters and an Apply action. | Search matches title, location, or skill. The selected sample role prefills the form. A visitor can also apply directly at `/apply`. |
| CAN-02 | Accept an application with name, email, phone, location, experience, preferred role, optional qualifications, and one unencrypted PDF résumé up to 5,000,000 bytes. Record acknowledgement of the recruitment privacy notice and consent. | The form identifies invalid input and issues a generic receipt after acceptance. An unchanged retry after a temporary failure reuses the submission key and creates at most one record. |
| CAN-03 | Keep uploaded résumés in private quarantine until structural validation and malware scanning have cleared the file for access. | Staff can see scan state within their access scope. A pending, rejected, or unavailable résumé cannot be downloaded. An authorized approved download is checked for file integrity and audited before streaming. |

### Employer intake and staff recruitment

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| EMP-01 | Collect company and contact details, role title, estimated hires, industry, and location, with optional pay range and requirements. | Employers can submit from Employers, Contact, or Start Hiring and receive a generic receipt. Staff receive a notification containing a sign-in link. |
| REC-01 | Let admins and owners review employer enquiries and convert a confirmed enquiry into a draft requirement for a new or existing company. | Competing or repeated conversion requests produce at most one requirement for the enquiry. Staff can also create a draft requirement directly. |
| REC-02 | Let admins and owners manage internal requirements and assign staff to candidates and requirements. | Requirements support Draft, Open, Paused, Filled, and Closed states with valid transitions. Only open requirements can receive a newly linked application. Changing a requirement leaves the public sample listings unchanged. |
| REC-03 | Let staff review in-scope candidate records and résumé versions, record internal notes, and progress linked applications. | One candidate can have applications for multiple requirements. Each linked application has its own status history. The pipeline supports New, Screening, Shortlisted, Interview, Offered, Placed, and Closed. Invalid transitions are rejected. |
| REC-04 | Enforce access based on staff role and current assignments. | A recruiter can read a candidate through a direct assignment or an assigned requirement. Application history and notes are limited to the recruiter's assigned requirements. Employer contact details and out-of-scope records stay private. |

### Staff access, privacy, and reporting

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| STF-01 | Use owner-provisioned staff accounts with password and authenticator-based MFA, plus account recovery. | Staff sessions require successful MFA. The server verifies role, scope, and MFA recency for sensitive actions. Deactivating an account revokes access. |
| PRV-01 | Accept public requests for data access, correction, withdrawal, or deletion and verify the requester by email before review. | The initial receipt is generic. Verification uses an expiring, single-use proof. Owners or assigned admin reviewers record the decision. A verified withdrawal or deletion restricts the associated candidate record from ordinary recruitment access. |
| PRV-02 | Support versioned retention policies, preservation holds, and audited candidate purges. | Owners use recent MFA for manual purge approval and hold changes. Scheduled deletion respects active holds and open verified cases. Purge removes private files and records a minimal deletion marker for restore reconciliation. |
| RPT-01 | Give authorized staff date-filtered website activity and recruitment reports with CSV export and printable aggregate views. | Reports show applicable counts for traffic, form activity, requirements, pipeline, and enquiries. Candidate contact exports require an owner with recent MFA. Exports are audited. |

## Quality requirements

- **Accessibility.** Public forms and staff workflows support keyboard navigation, visible focus, labelled controls, and accessible error and success messages. Dialogs manage focus, and motion respects the user's reduced-motion preference.
- **Data protection.** Keep recruitment records and résumé objects private. Apply server-side authorization to lists, detail views, downloads, and exports. Keep personal data out of website analytics and sensitive details out of logs. Hosted staff sessions use HTTPS and secure cookies. Public submissions require server-verified abuse protection.
- **Reliability.** Handle duplicate submissions and conversions safely. Background work survives process restarts and retries temporary failures. Staff can see actionable errors when a dependency is unavailable. Scanner failure leaves affected résumés inaccessible.
- **Operations.** Monitor API readiness, scanner health, job backlog, storage pressure, and overdue privacy cases. Verify backup integrity, deletion reconciliation, and rollback before enabling hosted intake.

## Success measures

Set targets after collecting a pilot baseline and confirming staffing capacity. Use date ranges consistently and label website event counts as activity, since repeat visits and repeated form starts are included.

| Measure | How to track it |
| --- | --- |
| Candidate intake volume and friction | Compare accepted submissions with aggregate form starts and validation or upload errors. Retention can affect historical candidate counts. |
| Employer enquiry follow-through | Track enquiries received, confirmed, and converted. During the pilot, sample time from receipt to first staff review. |
| Pipeline outcomes | Count linked applications by stage and review placements and time spent in each stage using status history. |
| Résumé processing | Track time from upload to scan verdict and the number of overdue or failed scan jobs. |
| Privacy operations | Track open verified cases, overdue reviews, and completed dispositions against the approved response target. |

## Hosted release criteria

1. Verify the candidate journey in staging using synthetic data, from application and scan through authorized download, requirement linking, and a recorded pipeline transition.
2. Verify the employer journey from enquiry and notification through review, conversion, and recruiter assignment. Exercise duplicate submissions and temporary failures.
3. Verify staff MFA, role and assignment boundaries, privacy case handling, purge and restore reconciliation, and audited exports. Check the public forms and core console flows on mobile and with a keyboard.
4. Validate the production domain and TLS proxy, managed Auth, registered Turnstile keys, private R2 credentials and bucket policies, transactional mail, monitoring, and managed backup recovery. Record staging evidence and release sign-off using the [deployment runbook](docs/DEPLOYMENT.md).

## Open decisions

| Decision | Review needed |
| --- | --- |
| Public listings | Decide whether the hosted launch should show clearly labelled sample listings or omit them until verified openings are available. |
| Launch policy | Approve the public privacy notice, candidate and audit retention periods, privacy review targets, and hold and purge procedures. The local 30-day candidate default is an implementation setting. |
| Operating ownership | Confirm who owns recruitment intake, staff provisioning, privacy review, security alerts, and release sign-off. |
| Capacity and recovery | Confirm expected application volume, peak upload demand, infrastructure budget, recovery time, and acceptable data loss. |

## References

- Local setup and implemented flows in the [backend guide](backend/README.md).
- API and permissions in the [OpenAPI contract](docs/openapi.yaml) and [architecture](ARCHITECTURE.md).
- Controls and failure handling in the [security design](SECURITY.md) and [threat model](THREAT_MODEL.md).
