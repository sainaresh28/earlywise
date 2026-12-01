import { resultConfig, type Stage, type Urgency } from '@/config/domain';
import { parseCsv } from '@/lib/leakScan';
import { STAGES, type Language } from '@/domain/types';
import type { LabInput } from '@/domain/labCase';

export const LAB_TEMPLATE_CSV = [
  'patient_name,result_type,urgency,stage,stage_hours_ago,awaiting_result,ordered_hours_ago,result_expected_in_hours,appointment_in_hours,channel,consent',
  'Amina Rahman,LUNG_SCREENING_FOLLOWUP,urgent,PATIENT_NOTIFIED,3,no,,,,telegram,yes',
  'Jonas Meyer,BREAST_SCREENING_FOLLOWUP,priority,,,yes,60,12,,email,yes',
  'Lucia Ortega,COLORECTAL_SCREENING_FOLLOWUP,routine,APPOINTMENT_BOOKED,20,no,,,30,email,yes',
  'Wei Chen,LUNG_SCREENING_FOLLOWUP,urgent,REFERRAL_ACCEPTED,13,no,,,,email,no'
].join('\n');

const yes = (v: string) => ['yes', 'y', 'true', '1'].includes(v.trim().toLowerCase());
const num = (v: string | undefined): number | undefined | 'bad' => { const t = (v ?? '').trim(); if (!t) return undefined; const n = Number(t); return Number.isFinite(n) ? n : 'bad'; };
const LANGS: Language[] = ['English', 'Arabic', 'Spanish', 'Mandarin', 'French'];

export interface LabCsvResult { rows: LabInput[]; errors: string[] }

/** Turns a pasted or uploaded CSV into sandbox cases. Every problem is reported with its line number. */
export function parseLabCsv(text: string, maxRows = 100): LabCsvResult {
  const table = parseCsv(text).filter((r) => r.some((c) => c.trim()));
  const errors: string[] = []; const rows: LabInput[] = [];
  if (table.length < 2) return { rows, errors: ['The file needs a header row and at least one case.'] };
  const header = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const col = (name: string) => header.indexOf(name);
  if (col('patient_name') < 0) errors.push('Missing the patient_name column.');
  if (col('result_type') < 0) errors.push('Missing the result_type column (use a key such as LUNG_SCREENING_FOLLOWUP or the full name).');
  if (errors.length) return { rows, errors };
  const get = (r: string[], name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '');
  table.slice(1, maxRows + 1).forEach((r, i) => {
    const line = i + 2; const problems: string[] = [];
    const name = get(r, 'patient_name'); if (name.length < 2) problems.push('patient_name is empty');
    const rt = get(r, 'result_type').toLowerCase();
    const cfg = resultConfig.find((x) => x.result_type_key.toLowerCase() === rt || x.name.toLowerCase() === rt);
    if (!cfg) problems.push(`result_type "${get(r, 'result_type')}" is not one of: ${resultConfig.map((x) => x.result_type_key).join(', ')}`);
    const urgencyRaw = get(r, 'urgency').toLowerCase(); let urgency: Urgency | undefined;
    if (urgencyRaw) { if (['urgent', 'priority', 'routine'].includes(urgencyRaw)) urgency = urgencyRaw as Urgency; else problems.push(`urgency "${urgencyRaw}" must be urgent, priority or routine`); }
    const stageRaw = get(r, 'stage').toUpperCase(); let stage: Stage | undefined;
    if (stageRaw) { if ((STAGES as string[]).includes(stageRaw) && stageRaw !== 'CLOSED') stage = stageRaw as Stage; else problems.push(`stage "${stageRaw}" is not a valid open stage`); }
    const nums: Record<string, number | undefined> = {};
    for (const k of ['stage_hours_ago', 'ordered_hours_ago', 'result_expected_in_hours', 'appointment_in_hours']) { const n = num(get(r, k)); if (n === 'bad') problems.push(`${k} must be a number`); else nums[k] = n; }
    const channelRaw = get(r, 'channel').toLowerCase(); const channel = channelRaw === 'telegram' ? 'telegram' : 'email';
    const langRaw = get(r, 'language'); const language = LANGS.find((l) => l.toLowerCase() === langRaw.toLowerCase());
    if (problems.length || !cfg) { errors.push(`Line ${line}: ${problems.join('; ')}.`); return; }
    rows.push({
      name, resultTypeKey: cfg.result_type_key, urgency, stage, stageHoursAgo: nums.stage_hours_ago, awaitingResult: yes(get(r, 'awaiting_result')),
      orderedHoursAgo: nums.ordered_hours_ago, resultExpectedInHours: nums.result_expected_in_hours, appointmentInHours: nums.appointment_in_hours,
      channel, consent: get(r, 'consent') ? yes(get(r, 'consent')) : true, language
    });
  });
  if (table.length - 1 > maxRows) errors.push(`Only the first ${maxRows} cases were read.`);
  return { rows, errors };
}
