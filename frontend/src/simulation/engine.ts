import type { SimParams } from '@/config/sim';
import { resultConfig } from '@/config/domain';
import type { Language } from '@/domain/types';

export interface SimCase {
  id: number;
  urgency: 'urgent' | 'priority' | 'routine';
  language: Language;
  literacy: 'standard' | 'needs_support';
  resultType: string;
  leakedBaseline: boolean;
  leakedSystem: boolean;
  closureTimeBaseline: number;
  closureTimeSystem: number;
  stallReason: string | null;
  escalated: boolean;
  falseEscalation: boolean;
}

export interface SimResults {
  seed: string;
  cohortSize: number;
  baseline: ScenarioSummary;
  system: ScenarioSummary;
  equity: EquityResult[];
  stallReasons: { reason: string; baseline: number; system: number }[];
  sensitivity: { param: string; minus50: number; baseline: number; plus50: number }[];
  params: SimParams;
}

export interface ScenarioSummary {
  loopClosureRate: number;
  verifiedClosureRate: number;
  medianTimeToNotify: number;
  medianTimeToReview: number;
  medianTimeToReferral: number;
  medianTimeToAppointment: number;
  medianTimeToClosure: number;
  p90TimeToClosure: number;
  referralCompletion: number;
  unresolved30: number;
  unresolved90: number;
  escalations: number;
  falseEscalations: number;
}

export interface EquityResult {
  group: string;
  type: 'language' | 'literacy';
  baselineClosure: number;
  systemClosure: number;
  gap: number;
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeedString(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return hash >>> 0;
}

const languages: Language[] = ['English', 'Arabic', 'Spanish', 'Mandarin', 'French'];
const stallReasons = ['FEAR_ANXIETY', 'COST_INSURANCE', 'TIME_WORK', 'DIDNT_UNDERSTAND', 'THOUGHT_NOT_SERIOUS', 'ACCESS_TRANSPORT', 'FAMILY_CULTURAL', 'ALREADY_SEEING_OTHER', 'OTHER'];

function pickUrgency(rand: () => number, params: SimParams): SimCase['urgency'] {
  const r = rand();
  if (r < params.urgentMix) return 'urgent';
  if (r < params.urgentMix + params.priorityMix) return 'priority';
  return 'routine';
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[index];
}

function runScenario(cases: SimCase[], withSystem: boolean, params: SimParams): ScenarioSummary {
  const closed = cases.filter((c) => withSystem ? !c.leakedSystem : !c.leakedBaseline);
  const closureTimes = closed.map((c) => withSystem ? c.closureTimeSystem : c.closureTimeBaseline);
  const loopClosureRate = closed.length / cases.length;
  const verifiedClosureRate = loopClosureRate * (withSystem ? 0.95 : 0.82);
  const referralCompletion = withSystem
    ? cases.filter((c) => !c.leakedSystem).length / cases.length
    : cases.filter((c) => !c.leakedBaseline && c.closureTimeBaseline < params.durationClosure * 1.5).length / cases.length;

  const durFactor = withSystem ? (1 - params.durationReductionClock) : 1;
  const notifyTimes = cases.map((_, i) => (withSystem ? 4 : params.durationNotify) * (0.5 + (i % 7) / 10));
  const reviewTimes = cases.map((_, i) => (withSystem ? params.durationReview * durFactor : params.durationReview) * (0.5 + (i % 5) / 10));
  const referralTimes = cases.map((_, i) => (withSystem ? params.durationReferral * durFactor : params.durationReferral) * (0.5 + (i % 6) / 10));
  const appointmentTimes = cases.map((_, i) => (withSystem ? params.durationAppointment * durFactor : params.durationAppointment) * (0.5 + (i % 4) / 10));

  const unresolved30 = cases.filter((c) => {
    const t = withSystem ? c.closureTimeSystem : c.closureTimeBaseline;
    return (withSystem ? c.leakedSystem : c.leakedBaseline) || t > 720;
  }).length / cases.length;

  const unresolved90 = cases.filter((c) => {
    const t = withSystem ? c.closureTimeSystem : c.closureTimeBaseline;
    return (withSystem ? c.leakedSystem : c.leakedBaseline) || t > 2160;
  }).length / cases.length;

  return {
    loopClosureRate,
    verifiedClosureRate,
    medianTimeToNotify: median(notifyTimes),
    medianTimeToReview: median(reviewTimes),
    medianTimeToReferral: median(referralTimes),
    medianTimeToAppointment: median(appointmentTimes),
    medianTimeToClosure: median(closureTimes.length ? closureTimes : [0]),
    p90TimeToClosure: percentile(closureTimes.length ? closureTimes : [0], 90),
    referralCompletion,
    unresolved30,
    unresolved90,
    escalations: withSystem ? cases.filter((c) => c.escalated).length : 0,
    falseEscalations: withSystem ? cases.filter((c) => c.falseEscalation).length : 0,
  };
}

export function runSimulation(seed: string, params: SimParams, includeSensitivity = true): SimResults {
  const seedNum = hashSeedString(seed);
  const rand = mulberry32(seedNum);
  const cohort: SimCase[] = [];

  const recoveryProduct =
    (1 - params.recoveryOwnership) *
    (1 - params.recoveryReasonResponse) *
    (1 - params.recoveryTeachBack) *
    (1 - params.recoveryHumanEscalation);

  for (let i = 0; i < params.cohortSize; i++) {
    const urgency = pickUrgency(rand, params);
    const language = languages[Math.floor(rand() * languages.length)];
    const literacy = rand() < 0.2 ? 'needs_support' : 'standard';
    const resultType = resultConfig[i % resultConfig.length].result_type_key;

    const adj = (literacy === 'needs_support' ? params.literacyAdjust : 0) + (language !== 'English' ? params.languageAdjust : 0);

    const baseLeak = (p: number) => Math.min(1, p + adj);

    const leakNotifyB = rand() < baseLeak(params.leakNotify);
    const leakReviewB = rand() < baseLeak(params.leakReview);
    const leakReferralB = rand() < baseLeak(params.leakReferral);
    const leakCareB = rand() < baseLeak(params.leakCare);
    const leakedBaseline = leakNotifyB || leakReviewB || leakReferralB || leakCareB;

    const leakSystem = (base: number) => base * recoveryProduct;
    const leakedSystem = (leakNotifyB && rand() < leakSystem(params.leakNotify)) ||
      (leakReviewB && rand() < leakSystem(params.leakReview)) ||
      (leakReferralB && rand() < leakSystem(params.leakReferral)) ||
      (leakCareB && rand() < leakSystem(params.leakCare));

    const durFactor = 1 - params.durationReductionClock;
    const baseTime = (params.durationNotify + params.durationReview + params.durationReferral + params.durationAppointment + params.durationClosure) * (0.6 + rand() * 0.8);
    const closureTimeBaseline = leakedBaseline ? baseTime * 3 : baseTime;
    const closureTimeSystem = leakedSystem ? baseTime * 2 : baseTime * durFactor;

    const hasStall = !leakedBaseline && rand() < 0.3;
    const stallReason = hasStall ? stallReasons[Math.floor(rand() * stallReasons.length)] : null;
    const escalated = !leakedSystem && rand() < 0.12;
    const falseEscalation = escalated && rand() < 0.2;

    cohort.push({ id: i, urgency, language, literacy, resultType, leakedBaseline, leakedSystem, closureTimeBaseline, closureTimeSystem, stallReason, escalated, falseEscalation });
  }

  const baseline = runScenario(cohort, false, params);
  const system = runScenario(cohort, true, params);

  const equity: EquityResult[] = [];
  for (const lang of languages) {
    const group = cohort.filter((c) => c.language === lang);
    if (group.length < 5) continue;
    const bc = group.filter((c) => !c.leakedBaseline).length / group.length;
    const sc = group.filter((c) => !c.leakedSystem).length / group.length;
    equity.push({ group: lang, type: 'language', baselineClosure: bc, systemClosure: sc, gap: Math.abs(sc - bc) });
  }
  for (const lit of ['standard', 'needs_support'] as const) {
    const group = cohort.filter((c) => c.literacy === lit);
    if (group.length < 5) continue;
    const bc = group.filter((c) => !c.leakedBaseline).length / group.length;
    const sc = group.filter((c) => !c.leakedSystem).length / group.length;
    equity.push({ group: lit === 'standard' ? 'Standard literacy' : 'Needs support', type: 'literacy', baselineClosure: bc, systemClosure: sc, gap: Math.abs(sc - bc) });
  }

  const stallCounts = stallReasons.map((reason) => ({
    reason,
    baseline: cohort.filter((c) => c.stallReason === reason && c.leakedBaseline).length,
    system: cohort.filter((c) => c.stallReason === reason && c.leakedSystem).length,
  }));

  const sensitivityKeys: { key: keyof SimParams; label: string }[] = [
    { key: 'recoveryOwnership', label: 'Ownership & clocks' },
    { key: 'recoveryReasonResponse', label: 'Reason-based response' },
    { key: 'recoveryTeachBack', label: 'Teach-back' },
    { key: 'recoveryHumanEscalation', label: 'Human escalation' },
  ];
  // Nested runs skip sensitivity; otherwise each run spawns more runs forever (freezes the page).
  const sensitivity = !includeSensitivity ? [] : sensitivityKeys.map(({ key, label }) => {
    const minus = { ...params, [key]: params[key] * 0.5 };
    const plus = { ...params, [key]: params[key] * 1.5 };
    const minusResult = runSimulation(seed, minus, false);
    const plusResult = runSimulation(seed, plus, false);
    return { param: label, minus50: minusResult.system.loopClosureRate, baseline: system.loopClosureRate, plus50: plusResult.system.loopClosureRate };
  });

  return { seed, cohortSize: params.cohortSize, baseline, system, equity, stallReasons: stallCounts, sensitivity, params };
}
