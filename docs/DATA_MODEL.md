# Data model

EARLYWISE stores workflow data in MongoDB (replica set, so transactions are available). The platform stores only what it needs to run the loop. All data in this prototype is synthetic.

| Collection | Holds | Notes |
|---|---|---|
| `cases` | One record per care loop: result type, urgency tier, stage and history, owner, SLA status and escalation level, stall state, teach-back, promise, confidence, closure record, audit head hash and sequence, version | Indexed by stage and urgency, owner, patient and issue date. Optimistic concurrency on `version`. |
| `audit_events` | Append-only, hash-chained, server-signed events per case | Unique on (`caseId`, `seq`). Each event carries the previous hash, its own hash and an HMAC signature. |
| `patients` | Identifier, age band, preferred language and channel, literacy level, consent flags | Contact details are kept in a separate record so analytics never touch them. |
| `users` | Staff accounts, role, active state, token version | Unique on email. Passwords hashed with scrypt. |
| `refresh_tokens` | Rotating refresh tokens | Expire automatically. |
| `patient_codes` | Hashed one-time portal codes | Expire automatically. |
| `telegram_links` | One-time Telegram connect links | Expire automatically. |
| `checkins` | Channel, language, sent and answered times, reason, teach-back result | Indexed by case and sent time. |
| `notifications` | The outbox and in-app notifications: channel, recipient reference, status, attempts, next attempt, error | Retries with growing delays, gives up after five attempts. |
| `escalations` | Reason, assigned human, status, outcome | Human Escalation Queue. |
| `consults` | Case, question, asked by, addressed to, urgency, due time, answer, status | Indexed by status and due time. |
| `autopsies` | De-identified summary per handoff, with status | Unique per (`caseId`, `handoff`). Refers to roles and handoffs, never individuals. |
| `process_fixes` | A recorded fix and its date against a handoff | Drives the before-and-after leak rate. |
| `agent_actions` | Care Loop Agent proposals and their decisions | Unique per (`caseId`, `situationKey`), so a decided suggestion is not proposed again. |
| `ml_predictions` | Latest attention scores and stall suggestions | Advisory only. |
| `config`, `config_events` | Versioned SLA configuration and its change history | Every change is an audited event. |
| `scheduler_locks` | Lease that makes the scheduler safe to run on more than one instance | |
| `idempotency` | Idempotency keys for case writes | Expire after 24 hours. |
| `counters` | Sequence counters | |

## Principles

- **One write path.** Every case change is validated, appended to the audit chain and stored in one transaction.
- **Derived evidence.** Attendance, care start, teach-back and contact attempts are read from system records, never typed in.
- **Minimum necessary.** Patient-facing views never expose other patients' data, staff alerts carry a case ID and urgency only, and analytics use aggregates with small-cell suppression (fewer than five cases shows "insufficient data").
- **Access by role.** Rules are enforced in the data layer. Administrators see no patient data.
- **Synthetic only.** The dataset used for the ML models and the simulation is described in [`ml/DATA_DICTIONARY.md`](ml/DATA_DICTIONARY.md).
