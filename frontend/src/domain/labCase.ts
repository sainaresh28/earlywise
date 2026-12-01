import { resultConfig, type Stage, type Urgency } from '@/config/domain';
import { turnaroundHours } from '@/config/care-rules';
import { STAGES, type Language, type Owner, type SyntheticCase } from './types';

const H = 3600000;

/** What a reviewer can choose when they bring their own case to the sandbox. */
export interface LabInput {
  name: string;
  resultTypeKey: string;
  urgency?: Urgency;
  language?: Language;
  channel?: 'email' | 'telegram';
  consent?: boolean;
  literacy?: 'standard' | 'needs_support';
  owner?: Owner;
  /** Where the case is now. Ignored while a result is still pending. */
  stage?: Stage;
  /** How long ago the case entered that stage. */
  stageHoursAgo?: number;
  /** The test has been ordered but the result has not come back. */
  awaitingResult?: boolean;
  /** Hours ago the test was ordered (pending results). */
  orderedHoursAgo?: number;
  /** Hours from now until the result is expected (pending results). Defaults to the test type's turnaround. */
  resultExpectedInHours?: number;
  /** Hours from now until the booked appointment (stage APPOINTMENT_BOOKED). */
  appointmentInHours?: number;
}

export function buildLabCase(id: string, input: LabInput, now: Date): SyntheticCase {
  const cfg = resultConfig.find((r) => r.result_type_key === input.resultTypeKey) ?? resultConfig[0];
  const urgency = input.urgency ?? cfg.urgency_tier;
  const nowMs = now.getTime();
  const channel = input.channel ?? 'email';
  const base: SyntheticCase = {
    id, patientName: input.name.trim(), resultTypeKey: cfg.result_type_key, resultTypeName: cfg.name, urgency,
    stage: 'RESULT_ISSUED', owner: input.owner, language: input.language ?? 'English', literacy: input.literacy ?? 'standard',
    createdAt: now.toISOString(), currentStageStartedAt: now.toISOString(), stageHistory: [], escalationLevel: 0, escalations: [], evidence: [],
    consentContact: input.consent ?? true, contactRoutes: { email: true, telegram: channel === 'telegram', preferred: channel }, version: 1, lab: true
  };

  if (input.awaitingResult) {
    const orderedAt = new Date(nowMs - Math.max(0, input.orderedHoursAgo ?? 0) * H);
    const expectedIn = input.resultExpectedInHours ?? Math.max(1, turnaroundHours(cfg.result_type_key) - Math.max(0, input.orderedHoursAgo ?? 0));
    const expectedAt = new Date(nowMs + expectedIn * H);
    return { ...base, createdAt: orderedAt.toISOString(), currentStageStartedAt: orderedAt.toISOString(), pendingResult: { orderedAt: orderedAt.toISOString(), expectedAt: expectedAt.toISOString() }, stageHistory: [{ stage: 'RESULT_ISSUED', enteredAt: orderedAt.toISOString(), owner: input.owner, reason: 'Awaiting result' }] };
  }

  const stage = input.stage && STAGES.includes(input.stage) ? input.stage : 'RESULT_ISSUED';
  const idx = STAGES.indexOf(stage);
  const startedAt = new Date(nowMs - Math.max(0, input.stageHoursAgo ?? 0) * H);
  const stageHistory = STAGES.slice(0, idx + 1).map((s, i) => ({ stage: s, enteredAt: new Date(startedAt.getTime() - (idx - i) * 6 * H).toISOString(), owner: input.owner }));
  const appointmentAt = stage === 'APPOINTMENT_BOOKED' ? new Date(nowMs + (input.appointmentInHours ?? 48) * H).toISOString() : undefined;
  return { ...base, stage, currentStageStartedAt: startedAt.toISOString(), createdAt: stageHistory[0].enteredAt, stageHistory, appointmentAt };
}
