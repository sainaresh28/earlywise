/** A believable, invented set of past results, so the leak scan has something real to find. Nothing here is a real record. */
export function sampleCsv(): string {
  let seed = 20260; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const day = 86400000; const base = Date.UTC(2026, 0, 5); const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const rows = ['result_id,result_date,notified_date,reviewed_date,referral_date,appointment_date,attended_date,closed_date'];
  const stages: [number, number, number][] = [[0.97, 0, 3], [0.93, 1, 9], [0.9, 2, 16], [0.86, 3, 26], [0.82, 1, 22], [0.8, 4, 44]];
  for (let n = 1; n <= 140; n++) {
    let t = base + Math.floor(rnd() * 150) * day; const cols = [fmt(t)]; let alive = true;
    for (const [p, lo, hi] of stages) { if (alive && rnd() < p) { t += (lo + Math.floor(rnd() * (hi - lo + 1))) * day; cols.push(fmt(t)); } else { alive = false; cols.push(''); } }
    rows.push(`R-${String(n).padStart(3, '0')},${cols.join(',')}`);
  }
  return `${rows.join('\n')}\n`;
}
/** Choose the sample file in the page's real "Choose CSV" control, exactly as if a person had picked it. */
export function attachCsv(): void {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]'); if (!input) return;
  const dt = new DataTransfer(); dt.items.add(new File([sampleCsv()], 'past-results-2026.csv', { type: 'text/csv' }));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
}
export function ensureCsv(): void { const ta = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="CSV data"]'); if (ta && !ta.value.trim()) attachCsv(); }
