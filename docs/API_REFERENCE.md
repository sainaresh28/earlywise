# API reference

The EARLYWISE platform API is published here as a **contract**: what each endpoint is for and who may call it. The implementation is kept in a private repository (see the root README).

- **Base path:** `/api/v1`
- **Format:** JSON. Errors use one shape: `{ "error": { "code": "...", "message": "..." } }`. Unknown paths return `NOT_FOUND`.
- **Staff authentication:** `Authorization: Bearer <access token>` (15-minute tokens, rotating refresh tokens). Role and active state are re-checked on every request, so deactivation takes effect within seconds.
- **Patient authentication:** passwordless email code for the portal, or a signed single-purpose link for the Patient Link. Neither carries health data in the address.
- **Writes** to a case go through one transactional path and each appends one signed audit event. Case writes accept an idempotency key.
- **Rate limits** apply to the API overall, to sign-in endpoints and to public patient endpoints.

**Role groups used below**

| Name | Roles |
|---|---|
| Care staff | coordinator, patient_navigator, nurse, clinician |
| All staff | Care staff + quality_lead + administrator |

---

## Authentication (staff)

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/auth/login` | Public, rate-limited | Sign in. Five failed attempts lock the account for 15 minutes. |
| POST | `/auth/refresh` | Public, rate-limited | Rotate the refresh token. Reuse of an old token closes every session for that user. |
| POST | `/auth/logout` | Public | End the session. |
| GET | `/auth/me` | Signed-in staff | Current user. |
| POST | `/auth/change-password` | Signed-in staff | Change password (required on first sign-in). |

## Cases

All case endpoints require a signed-in user who has changed their initial password. Visibility is filtered by role in the data layer.

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/cases` | All staff (filtered by role) | List cases visible to the caller. |
| POST | `/cases` | coordinator, clinician | Open a case for an actionable result. |
| GET | `/cases/:id` | All staff (if visible) | Case detail with timeline, clocks and attention score. |
| POST | `/cases/:id/assign` | coordinator, clinician, navigator, nurse, administrator | Set the single accountable owner. |
| POST | `/cases/:id/transition` | Care staff | Move the case to another stage. Validated by the state machine. |
| POST | `/cases/:id/result-received` | Care staff | Record that a pending result has arrived (delayed-result clock). |
| POST | `/cases/:id/missed-appointment` | coordinator, navigator, nurse, clinician | Record a missed appointment. |
| POST | `/cases/:id/rebook` | coordinator, navigator | Rebook after a miss. |
| POST | `/cases/:id/patient-link` | Care staff | Create a secure Patient Link. |
| POST | `/cases/:id/checkins` | Care staff | Record or send a patient check-in. |
| POST | `/cases/:id/stall` | Care staff | Flag a stall manually. |
| POST | `/cases/:id/stall/proposal` | Care staff | Accept, edit or override the proposed response to a stall reason. |
| POST | `/cases/:id/stall/suggestion` | Care staff | Ask for an advisory stall-reason suggestion from free text. |
| POST | `/cases/:id/promise` | Care staff | Record a promise to the patient with an owner and a time. |
| POST | `/cases/:id/promise/keep` | Care staff | Mark a promise kept. |
| GET | `/cases/:id/closure-check` | Care staff | What evidence is derived, and what is still missing. |
| POST | `/cases/:id/close` | Care staff (clinician sign-off enforced) | Close with one of five closure types. Fails until evidence is complete. |
| GET | `/cases/:id/receipt` | coordinator, clinician, navigator, nurse | Signed receipt link for a closed case. |
| GET | `/cases/:id/fhir` | coordinator, clinician, navigator, nurse | Pseudonymous FHIR R4 bundle (workflow data only). |
| GET | `/cases/:id/audit` | coordinator, clinician, administrator | Audit trail. |
| POST | `/cases/:id/audit/verify` | coordinator, clinician, quality_lead, administrator | Re-verify the hash chain and signatures on the server. |
| GET | `/cases/:id/audit/export` | clinician, administrator | Export the audit trail. |

## Care Loop Agent

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/agent/status` | Care staff, quality_lead, administrator | Whether the agent is on, its autonomy mode and summary counts. |
| GET | `/agent/actions` | Care staff | Pending and decided proposals. |
| GET | `/cases/:id/agent` | Care staff | Proposals for one case. |
| POST | `/cases/:id/agent/run` | Care staff | Ask the agent to look at one case now. |
| POST | `/agent/actions/:id/decide` | Care staff | Approve, edit or reject a proposal. Nothing runs until a person decides. |

## Consultations

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/consults` | Care staff | Consultation inbox. |
| GET | `/cases/:id/consults` | Care staff | Consultations on one case. |
| POST | `/cases/:id/consults` | Care staff | Ask a question, addressed to a named clinician, with a response clock. |
| POST | `/consults/:id/answer` | clinician | Answer a consultation. |

## Patients (staff side)

All endpoints in this group are limited to Care staff.

| Method | Path | Purpose |
|---|---|---|
| GET | `/patients` | List patients. |
| POST | `/patients` | Create a patient with consent flags. Contact details are stored in a separate record. |
| GET | `/patients/:id` | Patient summary. |
| PATCH | `/patients/:id` | Update preferences or consent (audited). |
| POST | `/patients/:id/telegram-link` | Create a one-time Telegram connect link. |
| POST | `/patients/:id/portal-invite` | Invite a patient to the My care portal. |

## Queues, metrics and operations

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/queues/:name` | Care staff, quality_lead | Work queues (unassigned, overdue, rejected, urgent, delayed, escalations). |
| PATCH | `/escalations/:id` | Care staff | Record the human outcome of an escalation. |
| GET | `/metrics/closure` | All staff | Loop Closure Rate and related measures. Cells under five cases are suppressed. |
| GET | `/metrics/latency-map` | quality_lead, administrator, coordinator, clinician | Median, p90 and leak rate per handoff. |
| GET | `/metrics/reasons` | quality_lead, administrator, coordinator, clinician | Stall-reason insights by result type and language group. |
| GET | `/autopsies` | All staff | Blameless leak autopsies (roles and handoffs, never individuals). |
| PATCH | `/autopsies/:id` | quality_lead, administrator | Update an autopsy's status. |
| GET / POST | `/fixes` | All staff (read), quality_lead and administrator (write) | Record a process fix and read the before-and-after leak rate. |
| GET | `/notifications` | Signed-in staff | In-app notifications. |
| POST | `/notifications/read` | Signed-in staff | Mark notifications read. |
| GET | `/config/sla` | All staff | Current SLA configuration and version. |
| PUT | `/config/sla` | administrator | Change SLA values. Recorded as an audited config event. |
| GET | `/admin/notifications` | administrator | Delivery log: sent, skipped, failed. |
| GET | `/admin/health` | administrator | Scheduler and dependency health. |
| POST | `/admin/scheduler/run` | administrator | Run one scheduler tick now. |
| GET | `/admin/config-events` | administrator | History of configuration changes. |
| GET | `/ml/status` | All staff | Whether the optional ML service is enabled and healthy. |

## Staff accounts

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/me/telegram-link` | Signed-in staff | Connect staff Telegram alerts. |
| DELETE | `/me/telegram` | Signed-in staff | Disconnect Telegram. |
| PATCH | `/me/notifications` | Signed-in staff | Choose alert channels. |
| POST | `/me/test-notification` | Signed-in staff | Send a test alert. |
| GET | `/users/assignable` | Care staff, administrator | People who can be set as case owner. |
| GET / POST | `/users` | administrator | List and create staff accounts. |
| PATCH | `/users/:id` | administrator | Change role or active state. |
| POST | `/users/:id/reset-password` | administrator | Reset a password. |

## Patient portal (`/portal`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/portal/auth/request` | Request a 6-digit code to the email on file. |
| POST | `/portal/auth/verify` | Verify the code (10-minute validity, 5 attempts). Session lasts 2 hours. |
| POST | `/portal/auth/login`, `/auth/reset`, `/auth/change-password` | Optional password flows. |
| GET | `/portal/me` | The patient's own cases, promises, consent and consultations. |
| POST | `/portal/consent` | Change consent. Revocation is audited and stops contact. |
| POST | `/portal/telegram-link` | Connect Telegram. |
| POST | `/portal/cases/:id/talk` | "Talk to a person". Creates an escalation. |
| POST | `/portal/cases/:id/confidence` | Rate confidence 1 to 5. |
| POST | `/portal/cases/:id/stall` | Report why care is stuck. |
| POST | `/portal/cases/:id/consults` | Ask a question about a case. |
| PUT | `/portal/profile` | Update preferred language and channel. |
| GET | `/portal/messages` | Messages sent to the patient. |

## Public endpoints (no sign-in, rate-limited)

| Method | Path | Purpose |
|---|---|---|
| GET | `/public/p/:token` | Open a Patient Link (signed token, no health data in the address). |
| POST | `/public/p/:token/teachback` | Submit teach-back. A pass acknowledges the case on the server. |
| POST | `/public/p/:token/stall` | Choose a stall reason. |
| POST | `/public/p/:token/consent` | Change consent. |
| POST | `/public/p/:token/talk` | Ask to talk to a person. |
| POST | `/public/contact` | Website contact form. Validated, rate-limited, with a honeypot field and required consent. Goes to the team inbox through the email outbox. Touches no patient data. |
| GET | `/public/receipt/:code` | Verify a closure. Re-checks the hash chain and signatures live and returns no names, contact details or free text. |
| POST | `/telegram/webhook/:secret` | Telegram bot webhook. |

## Service endpoints (no sign-in)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness and database reachability (200 or 503). |
| GET | `/fhir/metadata` | FHIR capability statement for the pseudonymous case export. |

## Optional ML service (called only by the platform API)

The ML service is not exposed to browsers. Its request and response contract is in [`ml/CONTRACT.md`](ml/CONTRACT.md).
