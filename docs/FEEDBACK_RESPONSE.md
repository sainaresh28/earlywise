# Response to the review team's feedback

Future Health Digital Innovation Challenge, Challenge 05. Team MEDSKD Labs. Final iteration before 20 November 2026.

The review team said the platform has solid architecture and reliability rules, but leans on pre-configured synthetic cases. They asked for three things. This page shows what changed for each, where to find it, and how to check it in under two minutes.

## 1. "Let users upload or input custom test cases and watch the tracking engine respond dynamically"

| What | Where in the app | Where in the code |
|---|---|---|
| **Case Lab** page: four ready-made stories, a one-case form and a spreadsheet import | Sidebar, **Case Lab** (`/case-lab`) | `frontend/src/pages/CaseLab.tsx` |
| **Simulated clock** (+1h, +6h, +1d, +3d, +7d, reset) that moves every screen forward in time | The bar at the bottom of every page in Mock mode | `frontend/src/lib/simClock.ts`, `components/ClockBar.tsx` |
| **New case** now works in Mock mode, with urgency, pending result, stage and timing options | Dashboard, **New case**, then "Test the engine" | `pages/AppPages.tsx` (`NewCaseModal`), `api/client.ts` |
| **CSV import** with a template, line-by-line error messages and no data leaving the browser | Case Lab, "Many cases from a spreadsheet" | `lib/labCsv.ts` |
| Cases created here appear in the registry, work queues, referral tracker and dashboard, and react to the clock | Everywhere | `api/mockStore.ts`, `hooks/data.ts` |

The tracking engine itself is a pure function of (case, time): `frontend/src/domain/engine.ts`. The same case at the same moment always gives the same answer, which is what makes the clock demonstrable and testable.

## 2. "Expand the follow-up tracker and referral status monitor: delayed results, urgent cases, automated patient reminders"

| Capability | What it does | Where |
|---|---|---|
| **Delayed results** | A case can be created as "ordered, result pending". A turnaround clock runs for the test type. After the limit the result is flagged as delayed, the patient is told, an urgent case goes to a clinician, and at 150% a supervisor is alerted. | Queue tab **Delayed**; `domain/sla.ts`; backend `domain/sla.ts`, `domain/reminders.ts` |
| **Urgent cases** | Shorter limits (from the program's rules file), escalation to a clinician at breach, a care team phone call at 125%. | Queue tab **Urgent**; dashboard tile; `domain/engine.ts` |
| **Automated patient reminders** | Reminder 1 at 75% of a clock, reminder 2 on the other channel at 100%, appointment reminders 24h and 2h before, a rebooking message after a missed appointment. | `ReminderTimeline` on every case; backend `services/reminders.ts` |
| **No consent or no contact route** | Messages become a documented staff phone call, never a silent skip. | `domain/engine.ts`; backend `services/reminders.ts` |
| **Missed appointments** | Detected automatically two hours after the appointment time. A stall check-in is opened. | Backend `domain/reminders.ts` (`APPT_MISSED`) |
| **Referral status monitor** | One column per step from clinical review to care started. Each card shows how long the case has waited against its limit, with filters for Stuck, Urgent, Stalled and Rejected. | Sidebar, **Referral Tracker** (`/referrals`); `pages/Referrals.tsx` |

In Real mode the same rules run on the server clock, once per stage entry. Every reminder is written to the case's reminder log and to the signed audit trail, so a reviewer can see exactly what was sent, to whom, and when.

## 3. "As long as every case reaches documented closure"

- A case can only close through one of five closure types, and each needs specific evidence attached. The server refuses anything else (unchanged, and still the core rule).
- New: the **Documented closure assurance** card on the dashboard shows closed with evidence, closed without documentation (always 0), open with an owner, open with no owner, cases aging past twice their limit, and delayed results. `components/ClosureAssurance.tsx`.
- New: at 200% of a clock the engine schedules a **documented closure review** (for an unreachable patient) or a blameless leak review, so a case cannot sit open without a decision.
- New: the full engine history (delays, reminders, escalations and the closure itself) is kept on the case after it closes.

## Two-minute demo

1. Open **Case Lab**. Choose **Silent urgent patient**, then **Create this case**.
2. In the clock bar press **+6h** twice. Reminder 1 fires. Press **+6h** once more. The clock breaches: a second reminder goes out on the other channel, a stall check-in opens and the case is escalated to a clinician.
3. Create **Result that never arrives**. Press **+1d**. Open the **Work Queues** page, tab **Delayed**: the case is there. Press **+1d** again to see the supervisor alert.
4. Open **Referral Tracker**: the Missed appointment story shows a referral waiting for its visit.
5. On any case press **Record that the result arrived**, move it through the stages, and **Close** it. The system refuses until the evidence is attached. Open the dashboard: the closure assurance card shows 0 closed without documentation.
6. Open **Case Lab**, **Use sample rows**, **Import 4 cases**, and press **+1d**: four custom cases react at once.

## What changed in the rules, honestly

- The Mock-mode clock rule now matches the server: a clock runs from entering a stage to reaching the **next tracked stage**. Previously a few stages (referral made, appointment booked, confirmatory testing) used the wrong limit in Mock mode only.
- Seeded synthetic cases are now anchored to today, with most clocks on time, some nearly due and some over limit. Before, their timestamps were fixed in January, so almost every case read as breached.
- All time limits remain **placeholders** for the screening program's governance group to replace (`config/sla.json`, `config/care-rules.json`, backend `domain/reminders.ts`). Nothing here is a clinical standard.

## Running the checks

```bash
# front end: engine rules and the sandbox API (no browser needed)
cd frontend && npm ci && npm test && npm run typecheck && npm run build
```

The back-end suites (reminder rules, result clock, agent, audit) run in the private implementation, which is not part of this public repository.
