import { buildLabCase } from '@/domain/labCase';
import { owners } from '@/domain/seed';
import { calculateSla } from '@/domain/sla';
import { allowedTools, planDeterministic, validateOutgoingMessage } from '@/domain/agent';
import { toFhirBundle } from '@/domain/fhir';
import { mockAgentSweep, mockDecide, mockFacts, resetMockAgent } from '@/lib/agentMock';

let failed = 0;
const ok = (name: string, cond: boolean, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!cond) failed++; };
const H = 3600000;
const t0 = new Date('2026-11-18T09:00:00Z');
const at = (h: number) => new Date(t0.getTime() + h * H);
const owner = owners[0];

// Silent urgent patient: the agent must bring a clinician in once the clock is breached and both attempts went unanswered.
const silent = buildLabCase('EW-1', { name: 'Test A', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', owner }, t0);
const L = calculateSla(silent, t0).limitHours;
ok('healthy case: agent stays quiet', planDeterministic(mockFacts(silent, at(L * 0.2))) === null);
ok('a warning alone is not worth a suggestion', planDeterministic(mockFacts(silent, at(L * 0.8))) === null);
const late = planDeterministic(mockFacts(silent, at(L * 1.05)));
ok('urgent + silent + breached -> escalate to a clinician', late?.tool === 'escalate_to_clinician' && late.risk === 'high' && late.requiresApproval, JSON.stringify(late && [late.situation, late.tool]));
ok('only the escalation tool is allowed there', JSON.stringify(allowedTools(mockFacts(silent, at(L * 1.05)))) === JSON.stringify(['escalate_to_clinician']));

// The same story for a routine patient needs a human voice, not a clinician.
const routine = buildLabCase('EW-2', { name: 'Test B', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', urgency: 'routine', stage: 'PATIENT_NOTIFIED', owner }, t0);
const Lr = calculateSla(routine, t0).limitHours;
const rp = planDeterministic(mockFacts(routine, at(Lr * 1.05)));
ok('routine + silent -> a staff phone call', rp?.tool === 'schedule_staff_call', JSON.stringify(rp && [rp.situation, rp.tool]));

// Delayed urgent result
const delayed = buildLabCase('EW-3', { name: 'Test C', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', awaitingResult: true, resultExpectedInHours: 24, owner }, t0);
ok('delayed urgent result -> escalate', planDeterministic(mockFacts(delayed, at(25)))?.tool === 'escalate_to_clinician');
ok('result not yet due -> quiet', planDeterministic(mockFacts(delayed, at(10))) === null);

// No owner
const orphan = buildLabCase('EW-4', { name: 'Test D', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED' }, t0);
ok('no owner -> ask a supervisor to assign one', planDeterministic(mockFacts(orphan, at(1)))?.tool === 'request_owner_assignment');

// No consent: no message, ever
const noConsent = buildLabCase('EW-5', { name: 'Test E', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', consent: false, owner }, t0);
const nf = { ...mockFacts(noConsent, at(1)), stallOpen: true, stallReason: 'COST_INSURANCE', proposalPending: true, stallAttempts: 1 };
ok('no consent: message_patient is not allowed', !allowedTools(nf).includes('message_patient'));

// Sweep: idempotent, decisions are remembered, assisted mode only automates internal nudges
resetMockAgent();
const cases = [silent, routine, delayed, orphan];
const s1 = mockAgentSweep(cases, at(L * 1.05 + 30), 'suggest');
ok('sweep finds work for the late cases', s1.pending.length >= 3, `pending=${s1.pending.length}`);
ok('highest risk is listed first', s1.pending[0]!.plan.risk === 'high');
ok('every suggestion passed its policy checks', s1.pending.every((a) => a.plan.checks.every((c) => c.pass)));
const first = s1.pending[0]!;
const done = mockDecide(first, 'approve', undefined, at(100));
ok('approving records who, when and what happened', done.status === 'approved' && Boolean(done.outcome) && Boolean(done.decidedAt));
const s2 = mockAgentSweep(cases, at(L * 1.05 + 30), 'suggest');
ok('a decided suggestion is not proposed again', !s2.pending.some((a) => a.id === first.id) && s2.decided.some((a) => a.id === first.id));
ok('reject keeps the note', mockDecide(s2.pending[0]!, 'reject', 'Already phoned', at(101)).rejectNote === 'Already phoned');
const replyPlan = planDeterministic({ ...mockFacts(noConsent, at(1)), consentContact: true, stallOpen: true, stallReason: 'COST_INSURANCE', proposalPending: true, stallAttempts: 1 })!;
const replyAction = { id: 'x', caseId: 'EW-5', status: 'pending' as const, createdAt: at(1).toISOString(), plan: replyPlan };
ok('a reason reply is a patient message that needs approval', replyPlan.tool === 'message_patient' && replyPlan.requiresApproval);
let threw = false; try { mockDecide(replyAction, 'edit', 'Your result shows cancer. Call 0123456789.', at(102)); } catch { threw = true; }
ok('an unsafe edited message is refused', threw);
ok('a safe edited message is accepted', mockDecide(replyAction, 'edit', 'Thanks for telling us. A patient navigator from our care team will call you about cost options.', at(103)).status === 'edited');

resetMockAgent();
const nudgeCase = buildLabCase('EW-6', { name: 'Test F', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', urgency: 'routine', stage: 'CLINICIAN_REVIEWED', owner, stageHoursAgo: 0 }, t0);
const Ln = calculateSla(nudgeCase, t0).limitHours;
const a1 = mockAgentSweep([nudgeCase], at(Ln * 1.1), 'assisted');
ok('assisted mode: a breached routine clock is nudged without waiting', a1.pending.length === 0 && a1.decided.some((d) => d.status === 'auto_executed' && d.plan.tool === 'nudge_owner'), JSON.stringify(a1.decided.map((d) => d.plan.tool)));
resetMockAgent();
const a2 = mockAgentSweep([silent], at(L * 1.05), 'assisted');
ok('assisted mode never acts alone on escalations', a2.pending.length === 1 && a2.decided.length === 0);

// Message safety
ok('safe wording passes', validateOutgoingMessage('A patient navigator from our care team will contact you about coverage and lower-cost options.').length === 0);
ok('clinical wording is refused', validateOutgoingMessage('Your result shows a tumour. A nurse will call you.').length > 0);

// FHIR
const b = toFhirBundle({ id: 'EW-1', pseudonym: 'PT-1', language: 'English', resultTypeName: 'Lung', urgency: 'urgent', stage: 'PATIENT_NOTIFIED', stageLabel: 'Patient notified', issuedAt: t0.toISOString(), stageEnteredAt: t0.toISOString(), stageHistory: [], now: at(1).toISOString() });
ok('FHIR bundle has a pseudonymous patient and a task', b.entry[0]!.resource.resourceType === 'Patient' && b.entry.some((e) => e.resource.resourceType === 'Task') && !JSON.stringify(b).includes('"name"'));

console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exit(failed ? 1 : 0);
