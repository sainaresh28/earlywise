/**
 * Mock-mode Care Loop Agent. Runs the SAME pure planner and guardrails as the server (`@/domain/agent`) over the
 * synthetic cases, so a reviewer can watch the agent react as the simulated clock moves. Nothing is ever sent.
 * There is no language model here: wording comes from the standard templates, and the screen says so.
 */
import { useSyncExternalStore } from 'react';
import { planDeterministic, planViolations, validateOutgoingMessage, type AgentFacts, type AgentPlan, type Autonomy } from '@/domain/agent';
import { deriveTimeline } from '@/domain/engine';
import { calculateSla, isResultDelayed } from '@/domain/sla';
import { STAGE_LABELS, type SyntheticCase } from '@/domain/types';

export interface AgentActionView {
  id: string; caseId: string; status: 'pending' | 'approved' | 'edited' | 'rejected' | 'auto_executed' | 'failed'; createdAt: string;
  decidedAt?: string; decidedBy?: string; outcome?: string; finalText?: string; rejectNote?: string; plan: AgentPlan;
}

/** The redacted fact sheet for a synthetic case. Same shape the server builds from a real case. */
export function mockFacts(c: SyntheticCase, now: Date): AgentFacts {
  const sla = calculateSla(c, now);
  const fired = deriveTimeline(c, now).filter((e) => e.fired && e.stage === c.stage).map((e) => e.key.split(':')[1] ?? '');
  const attempts = fired.filter((k) => /^REMINDER_[12]/.test(k)).length;
  const stallOpen = Boolean(c.stallReason) || Boolean(c.stallOpen) || fired.includes('STALL_OPENED') || fired.includes('APPT_MISSED');
  return {
    caseId: c.id, urgency: c.urgency, stage: c.stage, stageLabel: STAGE_LABELS[c.stage], closed: c.stage === 'CLOSED',
    slaStatus: sla.status, slaPercent: sla.percent, elapsedHours: sla.elapsedHours, limitHours: sla.limitHours,
    hasOwner: Boolean(c.owner), ownerRole: c.owner?.role, stallOpen, stallReason: c.stallReason, stallAttempts: stallOpen ? Math.max(attempts, c.stallReason ? 1 : 0) : 0,
    proposalPending: Boolean(c.stallReason), teachBackPassed: Boolean(c.teachBackPassed), consentContact: c.consentContact !== false,
    routes: c.contactRoutes ?? { email: true, telegram: false, preferred: 'email' }, language: c.language, literacy: c.literacy,
    resultDelayed: isResultDelayed(c, now), missedAppointment: fired.includes('APPT_MISSED'), promiseMissed: c.promise?.status === 'missed', escalationLevel: sla.escalationLevel,
  };
}

/* ---- autonomy switch (mock only; the real server reads AGENT_AUTONOMY) ---- */
let autonomy: Autonomy = 'suggest';
const listeners = new Set<() => void>();
export const getAutonomy = () => autonomy;
export function setAutonomy(a: Autonomy) { autonomy = a; listeners.forEach((l) => l()); }
export const useAutonomy = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => autonomy);

/* ---- decisions are remembered per (case, situationKey), exactly like the server's unique index ---- */
const decided = new Map<string, AgentActionView>();
const key = (caseId: string, situationKey: string) => `${caseId}|${situationKey}`;
export const resetMockAgent = () => decided.clear();
/** Patient messages staff approved from an agent suggestion, for the FHIR export (when and how, never the text). */
export const mockApprovedMessages = (caseId: string) => [...decided.values()].filter((d) => d.caseId === caseId && d.plan.tool === 'message_patient' && (d.status === 'approved' || d.status === 'edited')).map((d) => ({ id: d.id, at: d.decidedAt ?? d.createdAt, channel: d.plan.channel ?? null, sent: false }));

const EFFECT: Record<string, string> = {
  message_patient: 'Message queued for the patient (mock mode: nothing was sent).',
  schedule_staff_call: 'The case owner was asked to phone the patient (simulated).',
  escalate_to_clinician: 'A human escalation was raised (simulated).',
  nudge_owner: 'The case owner was notified (simulated).',
  request_owner_assignment: 'Supervisors were asked to assign an owner (simulated).',
};

export function mockAgentSweep(cases: SyntheticCase[], now: Date, mode: Autonomy): { pending: AgentActionView[]; decided: AgentActionView[] } {
  const pending: AgentActionView[] = [];
  for (const c of cases) {
    if (c.stage === 'CLOSED') continue;
    const facts = mockFacts(c, now);
    const plan = planDeterministic(facts, mode);
    if (!plan || plan.tool === 'wait' || planViolations(facts, plan).length) continue;
    const k = key(c.id, plan.situationKey);
    if (decided.has(k)) continue;
    const base: AgentActionView = { id: k, caseId: c.id, status: 'pending', createdAt: now.toISOString(), plan };
    if (!plan.requiresApproval) decided.set(k, { ...base, status: 'auto_executed', decidedAt: now.toISOString(), decidedBy: 'Care Loop Agent', outcome: EFFECT[plan.tool] });
    else pending.push(base);
  }
  // Newest first, urgent and high-risk at the top.
  const rank = { high: 0, medium: 1, low: 2 } as const;
  pending.sort((a, b) => rank[a.plan.risk] - rank[b.plan.risk]);
  return { pending, decided: [...decided.values()].sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? '')) };
}

export function mockDecide(a: AgentActionView, decision: 'approve' | 'edit' | 'reject', text: string | undefined, now: Date): AgentActionView {
  const base = { ...a, decidedAt: now.toISOString(), decidedBy: 'You (demo)' };
  let out: AgentActionView;
  if (decision === 'reject') out = { ...base, status: 'rejected', rejectNote: text?.trim() || undefined };
  else {
    if (decision === 'edit' && (a.plan.tool !== 'message_patient' || !text?.trim())) throw new Error('Only patient messages can be edited. Write the message to send.');
    if (decision === 'edit') { const problems = validateOutgoingMessage(text!); if (problems.length) throw new Error(`This message cannot be sent: it ${problems.join('; ')}.`); }
    out = { ...base, status: decision === 'edit' ? 'edited' : 'approved', outcome: EFFECT[a.plan.tool], finalText: decision === 'edit' ? text!.trim() : undefined, plan: decision === 'edit' ? { ...a.plan, message: text!.trim() } : a.plan };
  }
  decided.set(a.id, out);
  return out;
}
