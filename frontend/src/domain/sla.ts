import { slaConfig } from '@/config/domain';
import { simNow } from '@/lib/simClock';
import { STAGES, type SlaResult, type SyntheticCase } from './types';

function pendingResultSla(caseRecord: SyntheticCase, now: Date): SlaResult | null {
  const p = caseRecord.pendingResult; if (!p || p.receivedAt || caseRecord.stage === 'CLOSED') return null;
  const limitHours = Math.max(1, (new Date(p.expectedAt).getTime() - new Date(p.orderedAt).getTime()) / 3600000);
  const elapsedHours = Math.max(0, (now.getTime() - new Date(p.orderedAt).getTime()) / 3600000);
  const percent = elapsedHours / limitHours; const status = percent >= 1 ? 'breached' : percent >= .75 ? 'warning' : 'ok';
  return { status, elapsedHours, limitHours, percent, escalationLevel: status === 'breached' ? 2 : status === 'warning' ? 1 : 0, shouldCreateHumanEscalation: status === 'breached' && caseRecord.urgency === 'urgent' };
}
/** True while a test has been ordered but its result has not come back. */
export function isAwaitingResult(caseRecord: SyntheticCase): boolean { return Boolean(caseRecord.pendingResult && !caseRecord.pendingResult.receivedAt && caseRecord.stage !== 'CLOSED'); }
/** True when the result is still missing after its expected turnaround. */
export function isResultDelayed(caseRecord: SyntheticCase, now = simNow()): boolean { const r = pendingResultSla(caseRecord, now); return Boolean(r && r.status === 'breached'); }
/** The program's time limit, in hours, for a case at this stage and urgency. */
export function stageLimitHours(stage: SyntheticCase['stage'], urgency: SyntheticCase['urgency']): number { const rule = slaConfig.find((row) => row.urgency === urgency && row.target_stage === nextTrackedStage(stage)) ?? slaConfig.find((row) => row.urgency === urgency); return rule?.limit_hours ?? 72; }
export function calculateSla(caseRecord: SyntheticCase, now = simNow()): SlaResult { const pending = pendingResultSla(caseRecord, now); if (pending) return pending; if (caseRecord.serverSla) return caseRecord.serverSla; if (caseRecord.stage === 'CLOSED') return { status:'ok', elapsedHours:0, limitHours:0, percent:0, escalationLevel:0, shouldCreateHumanEscalation:false }; const rule = slaConfig.find((row) => row.urgency === caseRecord.urgency && row.target_stage === nextTrackedStage(caseRecord.stage)) ?? slaConfig.find((row) => row.urgency === caseRecord.urgency); const limitHours = rule?.limit_hours ?? 72; const elapsedHours = Math.max(0, (now.getTime() - new Date(caseRecord.currentStageStartedAt).getTime()) / 3600000); const percent = elapsedHours / limitHours; const status = percent >= 1 ? 'breached' : percent >= .75 ? 'warning' : 'ok'; const escalationLevel = status === 'breached' ? 2 : status === 'warning' ? 1 : 0; return { status, elapsedHours, limitHours, percent, escalationLevel, shouldCreateHumanEscalation:status === 'breached' && caseRecord.urgency === 'urgent' }; }
function nextTrackedStage(stage: SyntheticCase['stage']): SyntheticCase['stage'] { const order = ['PATIENT_NOTIFIED','PATIENT_ACKNOWLEDGED','CLINICIAN_REVIEWED','REFERRAL_ACCEPTED','APPOINTMENT_ATTENDED','CARE_STARTED'] as const; /* same rule as the server: the clock runs to the next tracked stage after this one */ const index = STAGES.indexOf(stage); return order.find((target) => STAGES.indexOf(target) > index) ?? 'CARE_STARTED'; }

export function formatHours(hours: number): string { if (hours < 1) return `${Math.round(hours * 60)}m`; if (hours < 48) return `${Math.round(hours)}h`; return `${Math.round(hours / 24)}d`; }
