import { careRules } from '@/config/care-rules';
import { calculateSla } from './sla';
import { STAGE_LABELS, type EngineEvent, type SyntheticCase } from './types';

/**
 * The tracking engine, as a pure function of (case, time).
 * Given a case and "now", it lists everything the rules say should have happened
 * (clock warnings, patient reminders, escalations, delayed-result flags) and what is still scheduled.
 * Because it is derived from timestamps only, the same case at the same time always gives the same answer,
 * and moving the simulated clock forward shows the engine reacting.
 */
const H = 3600000;
const ms = (iso: string) => new Date(iso).getTime();

const REMINDER_TEXT: Record<string, string> = {
  PATIENT_NOTIFIED: 'Please open our message and confirm you have seen it.',
  REFERRAL_ACCEPTED: 'Your referral has been accepted. Please choose an appointment time.',
  APPOINTMENT_BOOKED: 'Please confirm that you can attend your appointment.'
};

function channels(c: SyntheticCase): { first: 'email' | 'telegram'; second: 'email' | 'telegram'; consent: boolean } {
  const preferred = c.contactRoutes?.preferred === 'telegram' ? 'telegram' : 'email';
  return { first: preferred, second: preferred === 'email' ? 'telegram' : 'email', consent: c.consentContact !== false };
}

/** Events for the case's current phase only (awaiting a result, or the clock of its current stage). */
export function phaseEvents(c: SyntheticCase, now: Date): EngineEvent[] {
  const out: EngineEvent[] = [];
  const nowMs = now.getTime();
  const stageKey = c.stage;
  const push = (e: Omit<EngineEvent, 'fired' | 'at' | 'stage'> & { atMs: number }) => {
    const { atMs, ...rest } = e;
    out.push({ ...rest, key: `${stageKey}:${rest.key}`, at: new Date(atMs).toISOString(), fired: atMs <= nowMs, stage: c.stage });
  };
  const ch = channels(c);
  const patientMsg = (key: string, atMs: number, channel: 'email' | 'telegram', title: string, detail: string) => {
    if (ch.consent) push({ key, atMs, kind: 'reminder', audience: 'patient', channel, title, detail });
    else push({ key: `${key}_NOCONSENT`, atMs, kind: 'reminder', audience: 'staff', channel: 'call', title: `${title} (by phone)`, detail: 'No consent to message this patient, so a staff member phones instead and documents the call.' });
  };

  if (c.stage === 'CLOSED') {
    if (c.closure) push({ key: 'CLOSED', atMs: ms(c.closure.signedAt), kind: 'closure', audience: 'clinician', channel: 'dashboard', title: 'Closed with documented evidence', detail: `Closure type ${c.closure.type.replace(/_/g, ' ').toLowerCase()}, signed by ${c.closure.signedBy.name}.` });
    return out;
  }

  const p = c.pendingResult;
  if (p && !p.receivedAt) {
    const ordered = ms(p.orderedAt); const total = Math.max(1, (ms(p.expectedAt) - ordered) / H); const r = careRules.delayed_result;
    push({ key: 'RESULT_REQUESTED', atMs: ordered, kind: 'clock', audience: 'staff', channel: 'dashboard', title: 'Result requested', detail: `The result is expected within ${Math.round(total)}h. The case is tracked from this moment.` });
    push({ key: 'RESULT_DUE_SOON', atMs: ordered + total * r.due_soon_at * H, kind: 'clock', audience: 'staff', channel: 'dashboard', title: 'Result due soon', detail: 'The owner is asked to chase the laboratory before the limit passes.' });
    push({ key: 'RESULT_DELAYED', atMs: ordered + total * H, kind: 'delay', audience: 'staff', channel: 'dashboard', title: 'Result delayed', detail: 'The result is still missing after its expected turnaround. The case joins the Delayed queue.' });
    if (c.urgency === 'urgent') push({ key: 'RESULT_URGENT_ESCALATION', atMs: ordered + total * H, kind: 'escalation', audience: 'clinician', channel: 'dashboard', title: 'Urgent delay escalated', detail: 'An urgent result that is overdue goes to a clinician at once.' });
    patientMsg('RESULT_PATIENT_UPDATE', ordered + total * r.patient_update_at * H, ch.first, 'Patient told the result is delayed', 'We are still waiting for your result. We will contact you as soon as it arrives.');
    push({ key: 'RESULT_SUPERVISOR', atMs: ordered + total * r.supervisor_at * H, kind: 'escalation', audience: 'supervisor', channel: 'dashboard', title: 'Delay escalated to a supervisor', detail: 'The delay has reached 150% of the expected turnaround.' });
    return out.sort((a, b) => ms(a.at) - ms(b.at));
  }

  const start = ms(c.currentStageStartedAt);
  const limit = calculateSla(c, new Date(start)).limitHours || 72;
  const label = STAGE_LABELS[c.stage];
  const patientStage = careRules.patient_action_stages.includes(c.stage);
  const k = careRules.clock_rules;
  const reminder = REMINDER_TEXT[c.stage];

  push({ key: 'CLOCK_WARNING', atMs: start + limit * k.warning_at * H, kind: 'clock', audience: 'staff', channel: 'dashboard', title: 'Clock at 75%', detail: `${label}: the owner is warned before the ${Math.round(limit)}h limit passes.` });
  if (patientStage && reminder) patientMsg('REMINDER_1', start + limit * k.warning_at * H, ch.first, 'Patient reminder 1', reminder);
  push({ key: 'CLOCK_BREACH', atMs: start + limit * k.breach_at * H, kind: 'clock', audience: 'supervisor', channel: 'dashboard', title: 'Clock breached', detail: `${label} took longer than ${Math.round(limit)}h. The case joins the Overdue queue.` });
  if (careRules.stall_stages.includes(c.stage)) push({ key: 'STALL_OPENED', atMs: start + limit * k.breach_at * H, kind: 'stall', audience: 'staff', channel: 'dashboard', title: 'Stall check-in opened', detail: 'The patient is asked why they have not acted, with fixed choices. A person reviews the answer.' });
  if (patientStage) {
    patientMsg('REMINDER_2', start + limit * k.breach_at * H, ch.second, 'Patient reminder 2 (other channel)', 'We have not heard from you. If something is in the way, tell us and we will help.');
  }
  if (c.urgency === 'urgent') push({ key: 'URGENT_ESCALATION', atMs: start + limit * k.breach_at * H, kind: 'escalation', audience: 'clinician', channel: 'dashboard', title: 'Urgent case escalated', detail: 'A clinician must respond. An urgent case cannot sit silently.' });
  if (c.urgency === 'urgent' && patientStage) push({ key: 'CARE_TEAM_CALL', atMs: start + limit * k.urgent_call_at * H, kind: 'reminder', audience: 'staff', channel: 'call', title: 'Care team phones the patient', detail: 'Messages did not work, so a person calls and records the outcome.' });
  if (patientStage) push({ key: 'UNREACHABLE_REVIEW', atMs: start + limit * k.unreachable_review_at * H, kind: 'closure', audience: 'clinician', channel: 'dashboard', title: 'Documented closure review', detail: 'After three attempts on two channels with no response, a clinician can sign off an unreachable closure with evidence. The case is never dropped.' });
  else push({ key: 'AUTOPSY_REVIEW', atMs: start + limit * k.unreachable_review_at * H, kind: 'escalation', audience: 'supervisor', channel: 'dashboard', title: 'Leak review opened', detail: 'The case has run past twice its limit. A blameless review looks for the cause.' });

  if (c.appointmentAt && c.stage === 'APPOINTMENT_BOOKED') {
    const appt = ms(c.appointmentAt); const a = careRules.appointment;
    patientMsg('APPT_DAY_BEFORE', appt - a.day_before_hours * H, ch.first, 'Appointment reminder', 'Your appointment is tomorrow. Reply if you need to change it.');
    patientMsg('APPT_SAME_DAY', appt - a.same_day_hours * H, ch.first, 'Appointment today', 'Your appointment is today. Tell us if you cannot come.');
    push({ key: 'APPT_MISSED', atMs: appt + a.missed_after_hours * H, kind: 'stall', audience: 'staff', channel: 'dashboard', title: 'Appointment missed', detail: 'Nobody attended. The case moves to a stall check-in instead of waiting quietly.' });
    patientMsg('APPT_REBOOK', appt + a.missed_after_hours * H, ch.second, 'Rebooking message', 'We missed you today. Choose a new time and we will arrange it.');
  }
  return out.sort((a, b) => ms(a.at) - ms(b.at));
}

/** Archived events from earlier phases plus the current phase, oldest first. */
export function deriveTimeline(c: SyntheticCase, now: Date): EngineEvent[] {
  const archived = (c.engineLog ?? []).map((e) => ({ ...e, fired: true }));
  const seen = new Set(archived.map((e) => e.key));
  const current = phaseEvents(c, now).filter((e) => !seen.has(e.key));
  return [...archived, ...current].sort((a, b) => ms(a.at) - ms(b.at));
}

/** Keep what already fired before the case changes phase, so the history is not lost. */
export function archiveFired(c: SyntheticCase, now: Date): EngineEvent[] {
  const archived = c.engineLog ?? [];
  const seen = new Set(archived.map((e) => e.key));
  const fired = phaseEvents(c, now).filter((e) => e.fired && !seen.has(e.key));
  return [...archived, ...fired];
}

export const isPatientReminder = (e: EngineEvent) => e.kind === 'reminder' && e.audience === 'patient';

export interface EngineSummary { fired: number; reminders: number; next?: EngineEvent; delayed: boolean; escalated: boolean }
export function summarize(c: SyntheticCase, now: Date): EngineSummary {
  const all = deriveTimeline(c, now);
  const fired = all.filter((e) => e.fired);
  return {
    fired: fired.length,
    reminders: fired.filter(isPatientReminder).length,
    next: all.find((e) => !e.fired),
    delayed: fired.some((e) => e.kind === 'delay'),
    escalated: fired.some((e) => e.kind === 'escalation')
  };
}

/** A case is aging when it has been in its current phase for more than twice its limit. */
export function isAging(c: SyntheticCase, now: Date): boolean {
  if (c.stage === 'CLOSED') return false;
  const sla = calculateSla(c, now);
  return sla.limitHours > 0 && sla.percent >= careRules.clock_rules.unreachable_review_at;
}
