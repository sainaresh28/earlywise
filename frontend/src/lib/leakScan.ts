/**
 * Retrospective leak scan. Takes a CSV of past results and shows where results never became care.
 * Pure functions: runs in the browser, nothing is uploaded or stored.
 */
export const STEPS = [
  { key: 'issued', label: 'Result issued', aliases: ['result_date', 'issued_date', 'issued', 'result_issued', 'date_issued'] },
  { key: 'notified', label: 'Patient notified', aliases: ['notified_date', 'patient_notified', 'notified', 'notification_date'] },
  { key: 'reviewed', label: 'Clinician reviewed', aliases: ['reviewed_date', 'clinician_reviewed', 'reviewed', 'review_date'] },
  { key: 'referral', label: 'Referral made', aliases: ['referral_date', 'referral_made', 'referred_date', 'referred'] },
  { key: 'appointment', label: 'Appointment booked', aliases: ['appointment_date', 'appointment_booked', 'booked_date', 'booking_date'] },
  { key: 'attended', label: 'Appointment attended', aliases: ['attended_date', 'appointment_attended', 'attended', 'seen_date'] },
  { key: 'closed', label: 'Closed with care or decision', aliases: ['closed_date', 'closure_date', 'closed', 'care_started_date', 'treatment_date'] },
] as const;
export type StepKey = (typeof STEPS)[number]['key'];

/** Days allowed at each handoff before a result counts as leaked. Placeholders: set them with clinical governance. */
export const DEFAULT_LIMITS_DAYS: Record<StepKey, number> = { issued: 0, notified: 1, reviewed: 3, referral: 7, appointment: 14, attended: 14, closed: 30 };
export const MIN_CELL = 5;

export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0]![0];
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i += 1; row.push(cell); cell = ''; if (row.some((c) => c.trim() !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  row.push(cell); if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

/** ISO (2026-03-04, with or without time) and day/month/year (04/03/2026). Anything else is invalid. */
export function parseDate(raw: string | undefined): number | null | 'invalid' {
  const v = (raw ?? '').trim();
  if (!v || /^(null|na|n\/a|none|-)$/i.test(v)) return null;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (m) { const t = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0)); return Number.isNaN(t) || +m[2]! > 12 || +m[3]! > 31 ? 'invalid' : t; }
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) { const d = +m[1]!, mo = +m[2]!; if (mo < 1 || mo > 12 || d < 1 || d > 31) return 'invalid'; return Date.UTC(+m[3]!, mo - 1, d); }
  return 'invalid';
}

const DAY = 86_400_000;
const pct = (sorted: number[], q: number) => (sorted.length ? sorted[Math.min(sorted.length, Math.max(1, Math.ceil(q * sorted.length))) - 1]! : null);
const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

export interface HandoffResult { from: StepKey; to: StepKey; label: string; entered: number; progressed: number; leaked: number; inProgress: number; leakPct: number | null; medianDays: number | null; p90Days: number | null; limitDays: number }
export interface ScanResult {
  rows: number; usedRows: number; invalidDates: number; missingColumns: string[]; stepsFound: StepKey[];
  handoffs: HandoffResult[]; closedCount: number; closurePct: number | null; neverProgressed: number; worst: HandoffResult | null; oldestOpenDays: number | null;
}

export function scan(table: string[][], limits: Record<StepKey, number> = DEFAULT_LIMITS_DAYS, asOf = Date.now()): ScanResult {
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const col = new Map<StepKey, number>();
  for (const s of STEPS) { const i = header.findIndex((h) => h === s.key || (s.aliases as readonly string[]).includes(h)); if (i >= 0) col.set(s.key, i); }
  const found = STEPS.filter((s) => col.has(s.key)).map((s) => s.key);
  const missing = STEPS.filter((s) => !col.has(s.key)).map((s) => s.label);
  const data = table.slice(1);
  let invalid = 0;
  const parsed = data.map((r) => {
    const out = {} as Record<StepKey, number | null>;
    for (const k of found) { const v = parseDate(r[col.get(k)!]); if (v === 'invalid') { invalid += 1; out[k] = null; } else out[k] = v; }
    return out;
  });
  const handoffs: HandoffResult[] = [];
  for (let i = 0; i < found.length - 1; i += 1) {
    const from = found[i]!, to = found[i + 1]!;
    const limit = (limits[to] ?? 7) * DAY;
    let entered = 0, progressed = 0, leaked = 0, inProgress = 0; const days: number[] = [];
    for (const r of parsed) {
      const a = r[from]; if (a == null) continue;
      entered += 1;
      const b = r[to];
      if (b != null) { progressed += 1; days.push((b - a) / DAY); if (b - a > 2 * limit) leaked += 1; }
      else if (asOf - a > limit) leaked += 1; else inProgress += 1;
    }
    days.sort((x, y) => x - y);
    const f = STEPS.find((s) => s.key === from)!.label, t = STEPS.find((s) => s.key === to)!.label;
    handoffs.push({ from, to, label: `${f} to ${t.toLowerCase()}`, entered, progressed, leaked, inProgress, leakPct: entered < MIN_CELL ? null : Math.round((leaked / entered) * 100), medianDays: entered < MIN_CELL ? null : round1(pct(days, 0.5)), p90Days: entered < MIN_CELL ? null : round1(pct(days, 0.9)), limitDays: limits[to] ?? 7 });
  }
  const first = found[0], last = found[found.length - 1];
  const issued = first ? parsed.filter((r) => r[first] != null) : [];
  const closed = last ? issued.filter((r) => r[last] != null).length : 0;
  const lastStep = found.length > 1 ? last : undefined;
  const open = issued.filter((r) => !lastStep || r[lastStep] == null);
  const oldest = open.length && first ? Math.max(...open.map((r) => (asOf - (r[first] as number)) / DAY)) : null;
  const eligible = handoffs.filter((h) => h.leakPct !== null);
  const worst = eligible.length ? eligible.reduce((a, b) => ((b.leakPct ?? 0) > (a.leakPct ?? 0) ? b : a)) : null;
  return { rows: data.length, usedRows: issued.length, invalidDates: invalid, missingColumns: missing, stepsFound: found, handoffs, closedCount: closed, closurePct: issued.length < MIN_CELL ? null : Math.round((closed / issued.length) * 100), neverProgressed: issued.length - closed, worst, oldestOpenDays: oldest === null ? null : Math.round(oldest) };
}

export const TEMPLATE_CSV = 'result_id,result_date,notified_date,reviewed_date,referral_date,appointment_date,attended_date,closed_date\nR-001,2026-01-05,2026-01-05,2026-01-08,2026-01-12,2026-01-20,2026-01-22,2026-02-01\nR-002,2026-01-06,2026-01-07,,,,,\nR-003,2026-01-07,,,,,,\n';
