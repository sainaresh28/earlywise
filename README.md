<div align="center">

<img src="frontend/public/logo.png" alt="EARLYWISE logo" width="96" />

# EARLYWISE Care Reliability

**Co-Founded by Sai Naresh & Sivaratri Manish**

**Every actionable result gets an owner, a clock, and a verified ending.**

A reliability layer for screening programmes: it makes sure an abnormal result becomes documented care, and shows exactly where and why patients are lost along the way.

[**Live prototype**](https://earlywisecare.vercel.app) &nbsp;·&nbsp; Team **MEDSKD Labs**

`Working full-stack prototype` &nbsp; `Synthetic data only` &nbsp; `Not a medical device`

</div>


> **About this repository.** This is the public showcase of EARLYWISE. It contains the complete web front end (which runs on its own in Mock mode, including a guided two-minute demo), the documentation, the API contract, the data model and the machine-learning evidence. The **back-end implementation** (API, audit chain, scheduler, messaging, agent runtime) and the **trained model files** are kept in a private repository. Reviewers who need to inspect them can request read access by opening an issue.

---

## The problem

Screening only saves lives if an abnormal result turns into care. In practice a result passes through laboratories, screening programmes, primary care, specialists and the patient, and the journey breaks **silently at the handoffs**: a patient is never reached, a referral never becomes an appointment, or nobody knows whose turn it is.

The gap is not a lack of data. It is a lack of three things at every handoff:

| Missing today | Consequence |
|---|---|
| **A single accountable owner** | Cases wait unseen. Nobody is told that nobody is responsible. |
| **A clock** | Delays are discovered afterwards, if at all. |
| **A verified ending** | A case is "done" when someone stops looking, so programmes cannot say how many results actually became care. |

A fourth gap sits on the patient side: systems record *that* a patient dropped out, almost never *why*.

## What EARLYWISE is

EARLYWISE applies reliability engineering to patient journeys. It does not diagnose, score a patient's clinical risk, or replace any clinical system. It sits across existing systems as the **accountability layer**, and measures one number honestly: of every 100 actionable results, how many ended in documented care or a documented human decision (the **Loop Closure Rate**).

### Three signature ideas

**1. Closure Guarantee.** A case ledger where every actionable result has exactly one accountable owner per stage, a service-level clock, and can only be closed by a clinician. The evidence for closure (attendance, care start, teach-back, contact attempts) is *derived by the server from its own records*, not typed in. The system itself can never close a case.

**2. Stall Reason Engine.** When a case stalls, the system asks the patient *why*, in their language and on their preferred channel, with tap-to-answer options. Each of nine reasons triggers a different, human-reviewed response, confirmed through teach-back. Over time this builds a consented, structured record of why people do not complete care.

**3. Leak Autopsy and Decision Latency Map.** A blameless, root-cause view of where loops lose patients, measured as the time between "information exists" and "someone acts on it" at each handoff. A recorded process fix is followed by a before-and-after leak rate, answering "did the fix work?".

## How a case moves

```mermaid
%%{init: {"flowchart": {"curve": "basis", "nodeSpacing": 28, "rankSpacing": 48}} }%%
flowchart LR
    subgraph G1["Reach the patient"]
        direction TB
        A["1 · Result issued"] --> B["2 · Patient notified"] --> C["3 · Patient acknowledged<br/>teach-back"]
    end
    subgraph G2["Review and refer"]
        direction TB
        D["4 · Clinician reviewed"] --> E["5 · Confirmatory testing<br/>where clinically required"] --> F["6 · Referral made"] --> G["7 · Referral accepted"]
        G -. "rejected: reason required" .-> F
    end
    subgraph G3["Deliver care and close"]
        direction TB
        H["8 · Appointment booked"] --> I["9 · Appointment attended"] --> J["10 · Care started"] --> K["11 · Closed<br/>clinician sign-off + evidence"]
    end
    G1 ==> G2 ==> G3

    classDef step fill:#E8F6FB,stroke:#2C7DA0,color:#0B2E4A,stroke-width:1px;
    classDef done fill:#0B2E4A,stroke:#0B2E4A,color:#FFFFFF,stroke-width:2px;
    class A,B,C,D,E,F,G,H,I,J step;
    class K done;
    style G1 fill:#F4FAFD,stroke:#8FD3EA,color:#0B2E4A
    style G2 fill:#F4FAFD,stroke:#8FD3EA,color:#0B2E4A
    style G3 fill:#F4FAFD,stroke:#8FD3EA,color:#0B2E4A
```

Each stage has one owner and a time limit by urgency tier. A clock turns to **Warning at 75%** (the owner is told) and **Breached at 100%** (supervisors are told; urgent cases enter a Human Escalation Queue). Skipping a stage needs a documented reason. Closed is terminal: a reopened loop becomes a new linked case.

### When a patient goes quiet

```mermaid
%%{init: {"flowchart": {"curve": "basis", "nodeSpacing": 24, "rankSpacing": 36}} }%%
flowchart LR
    subgraph TOP[" "]
        direction LR
        S["Stall detected<br/>breach · no reply · missed visit"] --> A1["Attempt 1<br/>preferred channel"] --> Q{"Patient<br/>responds?"}
    end
    subgraph BOTTOM[" "]
        direction LR
        R["Patient taps<br/>a reason"] --> P["Owner alerted,<br/>response proposed"] --> D["Coordinator accepts,<br/>edits or overrides"]
    end
    subgraph QUIET[" "]
        direction LR
        W["Wait<br/>24 h default"] --> A2["Attempt 2<br/>other channel"] --> Q2{"Still<br/>silent?"}
    end
    Q -- yes --> R
    Q -- no --> W
    Q2 -- no --> R
    Q2 -- yes --> H["Human Escalation Queue<br/>documented outcome"]

    classDef step fill:#E8F6FB,stroke:#2C7DA0,color:#0B2E4A,stroke-width:1px;
    classDef ask fill:#FFF4D6,stroke:#E0A800,color:#4A3500,stroke-width:1px;
    classDef human fill:#0B2E4A,stroke:#0B2E4A,color:#FFFFFF,stroke-width:2px;
    class S,A1,R,P,W,A2 step;
    class Q,Q2 ask;
    class D,H human;
    style TOP fill:none,stroke:none
    style BOTTOM fill:none,stroke:none
    style QUIET fill:none,stroke:none
```

Every attempt, proposal and decision is an audit event.

## What is in the product

| Area | What it does |
|---|---|
| **Case Registry, work queues and clocks** | One registry of every open loop with owner, stage, clock status and urgency. **Work Queues** for unassigned, overdue, rejected, urgent, delayed and escalated cases. A **Referral Tracker** shows each referral's wait against its limit. |
| **Verified closure** | Five closure types, each with required evidence. The Close action stays disabled until the evidence is complete. A **Documented-closure assurance** card shows closed-with-evidence versus closed-without-documentation (always zero by construction). |
| **Tamper-evident audit** | Every case event is written in one transaction to a SHA-256 hash chain with a server-side HMAC signature. The case stores the chain head, so truncation is detectable. |
| **Verifiable closure receipt** | A public `/verify/<code>` page re-checks a closed case's chain and signatures live and shows no names, contact details or free text. Auditors and patients can confirm a closure without access to the record. |
| **Patient experience** | A secure single-purpose **Patient Link**, a passwordless **My care** portal (email + one-time code), and a two-way **Telegram bot**. Patients see only their own cases, can change consent, rate confidence (1 to 5), ask a question, and press **Talk to a person** at any time. |
| **Promises and consultations** | Staff record a promise with an owner and a time; the scheduler marks it kept or missed, tells the patient and escalates. Questions on a case carry response clocks (4 h / 24 h / 72 h placeholders). |
| **Reminders and delayed results** | Rule-based reminders at 75% and 100% of a clock (second one on the other channel), appointment reminders, missed-appointment detection, and a "result ordered, still pending" clock with its own escalation. With no consent or no contact route, a message becomes a documented staff call, never a silent skip. |
| **Insight** | Decision Latency Map (median, p90 and leak rate per handoff), blameless Leak Autopsy library, fix-it loop, stall-reason insights, equity view by language and literacy, and an outcomes dashboard. All aggregates under five cases are suppressed. |
| **Retrospective Leak Scan** | Upload a CSV of past results and see where results were lost, handoff by handoff. It runs entirely in the browser; nothing is uploaded. |
| **Guided demo ("Watch Patient Zero")** | A two-minute narrated walkthrough of one case. It runs the real dashboards, each shown as the person who uses it, against an in-browser demo backend with invented data. Nothing is sent or stored. |
| **Case Lab and simulated clock** | Create custom cases (four ready-made stories, a one-case form, or CSV import) and move a simulated clock forward to watch the engine react. The tracking engine is a pure function of (case, time), so the same case at the same moment always gives the same answer. |
| **Multilingual access** | English and Arabic built in with right-to-left layout, plus whole-site machine translation into 13 languages. Machine translation is clearly labelled as not clinically reviewed. |
| **Public site** | Problem, how-it-works, features, evidence, governance, documentation and contact pages. Installable as a progressive web app, with a working contact form. |
| **Roles** | Six staff roles (coordinator, patient navigator, nurse, clinician, quality lead, administrator) with rules enforced in the data layer. Administrators see no patient data. No view or endpoint ranks individual clinicians. |

### Care Loop Agent

An agent that **proposes the next step for a stalled case; a person approves it.** It looks at a deliberately redacted fact sheet (no names, no contact details, no free text) and picks exactly one tool from a fixed set of six: message the patient, phone the patient, escalate to a clinician, nudge the case owner, ask a supervisor to assign an owner, or wait.

- Works fully **without any language model** (deterministic rules). A model, if configured, can only choose from the same allowed set and tailor wording.
- Urgent cases are always forced to a human; drafted patient messages must pass a safety check; every outbound action goes through the existing consent-checked services.
- The model path degrades safely: if a provider is down, slow, out of budget or returns something malformed, the rule-based plan is kept. Prompts and responses are never logged.
- Every decision (proposed, approved, edited, rejected) becomes one signed audit event. See [`docs/AGENT.md`](docs/AGENT.md).

### Interoperability

Each case can be exported as a **pseudonymous FHIR R4 bundle** (workflow data only, no direct identifiers). Deeper integration with screening, laboratory and referral systems is on the roadmap and is designed to start read-only.

## Humans decide: clinical boundaries

EARLYWISE is built so that it **cannot** overreach.

- It handles screening *workflow*, not diagnosis. It never recommends treatment, and screening information is always labelled as not a diagnosis.
- Urgency tiers come from the originating screening programme; the platform does not assign clinical urgency.
- Automation may propose, flag and route. It **never closes a case** and never gives clinical advice.
- Urgent and ambiguous cases always go to a qualified human. "Talk to a person" is available at all times.
- The machine-learning service produces a *case attention score about a clock*, never a clinical risk score about a person.
- Prohibited uses: results, stall reasons and latency data must not be used for employment, insurance or disciplinary decisions, or to rank clinicians. The product contains no view that supports this.
- All SLA values are **placeholders** to be set through clinical governance. Nothing here is a regulatory claim.

## Privacy and security by design

- Minimum necessary data; patient contact details live in a separate record so analytics never touch them.
- Granular, revocable consent. Consent is re-checked immediately before every message, and revoking it is audited.
- Staff alerts carry a case ID and urgency only. Patient links and receipt codes are signed and carry no health data.
- scrypt password hashing, 15-minute access tokens, rotating refresh tokens with reuse detection, account lockout, rate limits on API, sign-in and public endpoints.
- Messages go through an outbox with retries and exponential back-off, so a provider outage never silently loses a message.

## Architecture

The front end talks to a Node.js API backed by MongoDB. Every case change goes through one transactional write path that appends a signed audit event. A scheduler drives clocks, reminders and stall handling, an outbox delivers email and Telegram messages, and an optional ML service only ever suggests. The full contract is in [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) and [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md). To see it working, open the live prototype and choose **Watch Patient Zero**.

```mermaid
%%{init: {"flowchart": {"curve": "basis", "nodeSpacing": 22, "rankSpacing": 50}} }%%
flowchart LR
    PT["Patients<br/>Patient Link · My care · Telegram"]
    ST["Staff<br/>six roles"]
    AU["Auditors<br/>public closure receipt"]
    FE["Web app · React PWA<br/>public site · staff console<br/>portal · Case Lab · guided demo"]
    subgraph API["API · Node.js, Express, TypeScript"]
        direction TB
        AC["Access control<br/>state machine · closure rules"]
        WR["One write path<br/>validate · sign · store"]
        SC["Scheduler<br/>clocks · reminders · stalls"]
        AG["Care Loop Agent<br/>proposes, a person approves"]
        AC --> WR
        SC --> WR
        AG --> WR
    end
    DB[("MongoDB<br/>cases · signed audit chain")]
    OB["Outbox<br/>retries and back-off"]
    MS["Brevo email<br/>Telegram bot"]
    ML["ML service<br/>suggests only"]

    PT --> FE
    ST --> FE
    AU --> FE
    FE ==> AC
    WR --> DB
    SC --> OB --> MS
    AG -.-> ML

    classDef box fill:#E8F6FB,stroke:#2C7DA0,color:#0B2E4A,stroke-width:1px;
    classDef core fill:#0B2E4A,stroke:#0B2E4A,color:#FFFFFF,stroke-width:2px;
    class PT,ST,AU,FE,AC,SC,AG,OB,ML,MS box;
    class WR,DB core;
    style API fill:#F4FAFD,stroke:#8FD3EA,color:#0B2E4A
```

A temporary **Mock | Real** switch lets the same front end run against either an in-browser synthetic engine (no backend needed) or the live API, so the product can be explored with or without infrastructure.

### Technology

| Layer | Stack |
|---|---|
| Front end | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts, Framer Motion, installable PWA |
| API | Node.js, Express, TypeScript, Zod validation, Helmet |
| Data | MongoDB (replica set, transactions, append-only audit collection) |
| ML service | FastAPI; scikit-learn (TF-IDF + logistic regression), LightGBM with isotonic calibration and TreeSHAP |
| Messaging | Brevo (email), Telegram Bot API |
| Quality | Automated tests for the tracking engine, sandbox API, agent guardrails and the guided demo run in this repository; back-end suites live in the private implementation |
| Hosting (reference) | Vercel (web), Render (API and ML service), MongoDB Atlas |

## Evidence, and how honest we are about it

Everything below was measured on **synthetic data**. It shows the mechanism works, **not** that it improves real-world outcomes. That needs a prospective pilot.

| Claim | What we can say | What we do *not* claim |
|---|---|---|
| **Stall-reason suggestion** from free text | Held-out macro-F1 0.90 against a 0.72 keyword baseline; a more conservative out-of-fold estimate is 0.63. Can abstain; the patient's own tapped reason always wins. | The test set was written by the same author, so 0.90 is optimistic. Mandarin coverage is weak and flagged. Non-English phrases are not native-reviewed. |
| **Case attention score** | Held-out AUROC 0.79 against 0.73 for elapsed time alone. | It learns the synthetic generator and must be re-validated on real data. |
| **Simulation** of loop closure | Deterministic, seeded, with every assumption visible and editable and a sensitivity table. | Only **1 of 20** parameters is literature-calibrated; 19 are placeholders. Depending only on how recovery is modelled, system closure ranges from about **73% to 98%**, so the headline simulated figure is **not** presented as a finding. |
| **Closure evidence** | Enforced by the server and checkable by anyone via the public receipt. | That any given programme's SLA values are clinically appropriate. They are placeholders. |

Model cards, evaluation reports and the data dictionary are in [`docs/ml/`](docs/ml/). No patient text, transcript or audio is ever logged by the ML service, and it calls no external LLM.

## Responding to reviewer feedback

Reviewers asked for custom test cases, a deeper follow-up and referral tracker, and documented closure for every case. [`docs/FEEDBACK_RESPONSE.md`](docs/FEEDBACK_RESPONSE.md) maps each request to what changed, where to find it in the app and the code, and a two-minute demo you can follow on the live prototype.

## Repository map

```
frontend/      Complete React app: public site, staff console, patient surfaces, Case Lab,
               Agent Desk, guided demo. Runs in Mock mode with no back end.
docs/
  API_REFERENCE.md   Every endpoint, who may call it, and what it is for
  DATA_MODEL.md      Collections, indexes and the data principles
  AGENT.md           Care Loop Agent design and guardrails
  FEEDBACK_RESPONSE.md   Reviewer feedback mapped to what changed
  ml/                Model cards, evaluation reports, data dictionary, ML contract
backend/       Not published here (private). See docs/API_REFERENCE.md and docs/DATA_MODEL.md
ml-service/    Not published here (private). Evidence is in docs/ml/
```

## Known limits

**Known limits, stated plainly:** all patient, provider and result data are fictional; clocks run in UTC wall-clock time (service calendars and working hours are future work); whole-site translation is machine translation and not clinically reviewed; browser tokens are in `localStorage` in this prototype (production should use httpOnly cookies and a strict content security policy); the ML models are trained on synthetic data and are advisory only.

## License

Copyright (c) 2026 Sai Naresh (MEDSKD Labs). **All rights reserved.** The code is public so reviewers can read and evaluate it. Copying, reusing, modifying or redistributing any part of it needs written permission. See [LICENSE](LICENSE). To ask for permission, open an issue in this repository.

## Screenshots

Mobile views of the live prototype. All data shown is synthetic.

**Public site:** the landing experience, the guided demo, and the product story.

<p align="center"><img src="docs/screenshots/public-site-mobile.jpg" alt="EARLYWISE public site on mobile: landing, guided demo, problem, features and footer" width="720" /></p>

**Application:** My day, Case Registry, Work Queues, Agent Desk, Delay Map and the patient portal.

<p align="center"><img src="docs/screenshots/staff-console-mobile.jpg" alt="EARLYWISE application on mobile: My day, Case Registry, Work Queues, Agent Desk, Delay Map and patient portal" width="720" /></p>

---

<div align="center">

**EARLYWISE by MEDSKD Labs** · Prototype on synthetic data · Not a medical device

</div>
