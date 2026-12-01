import { z } from 'zod';
import raw from './sim-defaults.json';

const paramSchema = z.object({
  param_key: z.string(),
  value: z.number(),
  unit: z.string(),
  source_id: z.string(),
  confidence: z.string(),
  notes: z.string(),
});

export const simDefaults = z.array(paramSchema).parse(raw);
export type SimParam = z.infer<typeof paramSchema>;

export interface SimParams {
  cohortSize: number;
  urgentMix: number;
  priorityMix: number;
  routineMix: number;
  leakNotify: number;
  leakReview: number;
  leakReferral: number;
  leakCare: number;
  literacyAdjust: number;
  languageAdjust: number;
  recoveryOwnership: number;
  recoveryReasonResponse: number;
  recoveryTeachBack: number;
  recoveryHumanEscalation: number;
  durationNotify: number;
  durationReview: number;
  durationReferral: number;
  durationAppointment: number;
  durationClosure: number;
  durationReductionClock: number;
}

const map: Record<keyof SimParams, string> = {
  cohortSize:'cohort_size', urgentMix:'urgent_mix', priorityMix:'priority_mix', routineMix:'routine_mix',
  leakNotify:'leak_notify', leakReview:'leak_review', leakReferral:'leak_referral', leakCare:'leak_care',
  literacyAdjust:'literacy_adjust', languageAdjust:'language_adjust',
  recoveryOwnership:'recovery_ownership', recoveryReasonResponse:'recovery_reason_response',
  recoveryTeachBack:'recovery_teach_back', recoveryHumanEscalation:'recovery_human_escalation',
  durationNotify:'duration_notify', durationReview:'duration_review', durationReferral:'duration_referral',
  durationAppointment:'duration_appointment', durationClosure:'duration_closure', durationReductionClock:'duration_reduction_clock',
};

export function paramsFromDefaults(overrides: Partial<SimParams> = {}): SimParams {
  const lookup = Object.fromEntries(simDefaults.map((p) => [p.param_key, p.value]));
  const base = {} as SimParams;
  (Object.keys(map) as (keyof SimParams)[]).forEach((key) => { base[key] = lookup[map[key]]; });
  return { ...base, ...overrides };
}

export function paramsToParamList(params: SimParams): SimParam[] {
  return simDefaults.map((p) => {
    const key = (Object.keys(map) as (keyof SimParams)[]).find((k) => map[k] === p.param_key);
    return { ...p, value: key ? params[key] : p.value };
  });
}
