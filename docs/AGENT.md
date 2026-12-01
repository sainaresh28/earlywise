# Care Loop Agent and FHIR export

## What it is
An agent that watches every open follow-up case, notices what is going wrong, decides the next step, drafts it, and hands it to a person.
It sits on top of the rules engine. It does not replace it, and it never changes a case itself.

```
 scheduler tick ─▶ redacted facts ─▶ detect situation ─▶ choose ONE tool ─▶ draft ─▶ policy check ─▶ PENDING suggestion
                                          (rules; optional LLM inside the allowed set)                      │
 person: approve / edit / reject ◀────────────────────────────────────────────────────────────────────────┘
        └▶ executes through the same consent-checked services a person would use ─▶ one signed audit event
```

| Situation | What the agent proposes | Risk |
|---|---|---|
| No owner | Ask a supervisor to assign one | low |
| Patient gave a reason | Draft a tailored reply (plain-language if the patient needs support) | medium |
| Silent after one attempt (priority/urgent) | Owner phones the patient | medium |
| Silent after two attempts | Urgent: clinician. Otherwise: owner phones | high / medium |
| Missed appointment | Owner phones to rebook | medium |
| Urgent result overdue or clock breached | Clinician escalation | high |
| Routine clock breached | Nudge the owner | low |

## Guardrails (enforced in code, tested)
1. **Redacted input.** The agent, and any model, sees only `AgentFacts`: urgency, stage, clock, consent flag, channel flags, language, counts. No names, contact details or patient text.
2. **Closed tool set.** Six tools. None closes a case, changes a stage or contacts anyone directly.
3. **Consent.** `message_patient` is unavailable without consent and a contact route.
4. **Message check.** Every outgoing message, from rules or a model, must pass `validateOutgoingMessage`: no condition names, result interpretation, medication advice, outcome promises, links or contact details, and it must name a person who will help.
5. **Forced escalation.** Urgent cases that are late or unreachable can only escalate. A model cannot downgrade it.
6. **Human in the loop.** Patient-facing and clinical steps always need approval. Only internal nudges may run alone, and only if `AGENT_AUTONOMY=assisted`.
7. **Stale-proof.** A suggestion is re-checked against the case at decision time. If the case moved on, it is withdrawn, not executed.
8. **Idempotent.** One suggestion per case state (unique index). No spam, no duplicate patient messages.
9. **Audit.** Every proposal and decision is a signed audit event. Message text is not written to the audit log.
10. **Fails safe.** No key, timeout, bad JSON or open circuit breaker: the deterministic plan is used. The product works the same.

## What a model may do
Only if `AGENT_LLM_API_KEY` is set. It may pick a tool from the allowed set and reword the draft (including in the patient's language). Output that breaks a rule is discarded, never repaired. Model-written drafts are labelled "Model-assisted" and still need approval.
Any OpenAI-compatible API works. Defaults: Groq (`openai/gpt-oss-120b`, free without a card), with Cerebras as an optional fallback (it now needs a payment method on file).

## Is it real, and what does it cost?
- **Rules path: real.** Suggestions, approvals, execution and audit work against the database, with no external service.
- **Model path: real but optional.** It is called only when replying to a patient's own reason (every other situation is fully decided by rules), so most cases cost zero tokens.
- **Tokens per call:** about 470 input + up to 600 output (a cap, not the norm), so roughly 1,000 per call.
- **Free-tier headroom (published limits, which change):** Groq ~200K tokens/day is about 180 calls/day. Cerebras, if you add a card, has more headroom but is no longer free of setup. With the default budget of 150,000 tokens per provider per day, that is roughly 150 model calls per provider per day.
- **When the budget is spent, the provider is rate-limited, or it is down:** the next provider is tried, then the rules plan stands. The product never blocks on a model.
- **Scaling beyond free:** raise `AGENT_LLM_DAILY_TOKEN_BUDGET` and use a paid key. At a few thousand stalled patients a day this is still low, because only replies to patient reasons use the model.
- **Throughput:** the scheduler handles at most `AGENT_MAX_PER_TICK` new suggestions per run (default 25), so load is bounded by design.

## FHIR R4 export
`GET /api/v1/cases/:id/fhir` (staff, case-visibility rules apply, every export audited) and `GET /api/v1/fhir/metadata`.
Bundle: Patient (pseudonymous), ServiceRequest, DiagnosticReport (status only), Task, Appointment, Communication, Provenance (carries the audit-chain head hash).
Workflow only: no name, contact, result values or conclusion text.

## Honest limits
- Not clinically validated. Suggestions are workflow prompts, not medical advice, and nothing here is a medical device.
- Rule thresholds are the project's configured values. They need tuning with a real programme's data.
- The browser demo uses synthetic cases and rules only (no model). The model client is tested against local fake OpenAI-compatible servers (auth, redaction, fallback, rate limit, budget), not against a live provider, so check your key with one real call before the demo.
- Free tiers can change limits or terms without notice. Gemini's and Mistral's free tiers may use prompts for training; the default providers do not, and the agent only sends a redacted fact sheet in any case.
- FHIR output is R4-shaped and structurally tested. It has not been run through the HL7 validator. Result types use free text; mapping to SNOMED CT or LOINC is a pilot task.
- Non-English drafts from the rules path are English and flagged for human translation.

## Two-minute demo
1. Open **Agent Desk** (Mock mode). Highest-risk suggestions are first.
2. Expand "Why the agent suggests this" and read the trace and safety checks.
3. Approve one; see it move to History with who/when/outcome.
4. Switch autonomy to **Assisted**: internal nudges run alone, escalations still wait for you.
5. Open a case, click **FHIR bundle**.
6. Real mode: set `AGENT_ENABLED=true`, let the scheduler run, review the same screen against the database.
