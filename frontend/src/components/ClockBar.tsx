import { Clock3, RotateCcw } from 'lucide-react';
import { advanceClock, formatOffset, resetClock, simNow, useSimOffset } from '@/lib/simClock';
import { useMode } from '@/lib/mode';

const STEPS: [string, number][] = [['+1h', 1], ['+6h', 6], ['+1d', 24], ['+3d', 72], ['+7d', 168]];

/** Moves the synthetic clock so reviewers can watch clocks, reminders and escalations react. Mock mode only.
 *  Sits directly under the dashboard header; scrolls sideways on narrow screens instead of wrapping. */
export function ClockBar({ className = '' }: { className?: string }) {
  const mode = useMode(); const offset = useSimOffset();
  if (mode !== 'mock') return null;
  const shown = simNow().toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div role="group" aria-label="Simulated clock" className={`rail-scroll flex items-stretch gap-1.5 overflow-x-auto rounded-xl border border-violet-200 bg-white/95 p-1.5 text-xs text-ink shadow-[0_14px_30px_-22px_rgba(10,42,67,0.55)] backdrop-blur ${className}`}>
      <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-violet-night px-3 font-semibold text-white"><Clock3 size={14} aria-hidden="true" className="text-yellow" />Simulated time</span>
      <span className="flex shrink-0 items-center rounded-lg bg-violet-50 px-3 py-2 font-medium tabular-nums" aria-live="polite">{shown}{offset > 0 && <span className="ms-1.5 font-semibold text-violet-700">({formatOffset(offset)})</span>}</span>
      <span className="mx-0.5 hidden w-px shrink-0 bg-violet-200 sm:block" aria-hidden="true" />
      {STEPS.map(([label, hours]) => <button key={label} type="button" onClick={() => advanceClock(hours)} className="shrink-0 rounded-lg border border-violet-200 px-3 py-2 font-semibold text-violet-night transition active:scale-95 hover:bg-violet-night hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500" aria-label={`Move the simulated clock forward ${label.slice(1)}`}>{label}</button>)}
      <button type="button" onClick={resetClock} disabled={offset === 0} className="ms-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 font-semibold text-ink/70 transition hover:bg-violet-50 hover:text-violet-night disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"><RotateCcw size={12} aria-hidden="true" />Reset</button>
    </div>
  );
}
