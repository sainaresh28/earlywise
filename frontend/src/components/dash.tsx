import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';

/** Circular progress with a centre label. Draws itself when it scrolls into view. */
export function Donut({ value, size = 76, stroke = 9, tone = 'yellow', dark = false, label }: { value: number; size?: number; stroke?: number; tone?: 'yellow' | 'violet' | 'coral'; dark?: boolean; label?: ReactNode }) {
  const r = 50 - stroke / 2;
  const color = { yellow: '#F5A623', violet: '#1A6F8F', coral: '#F2544B' }[tone];
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(value * 100)}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke={dark ? 'rgba(255,255,255,.16)' : '#E4F1F6'} strokeWidth={stroke} />
        <motion.circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: Math.max(0.02, value) }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-display text-sm font-semibold ${dark ? 'text-white' : 'text-ink'}`}>{label ?? `${Math.round(value * 100)}%`}</span>
    </div>
  );
}

/** Labelled horizontal meter with a rounded yellow fill. */
export function Meter({ label, value, note, tone = 'yellow' }: { label: string; value: number | null; note?: ReactNode; tone?: 'yellow' | 'violet' | 'coral' }) {
  const fill = { yellow: 'bg-yellow', violet: 'bg-blue', coral: 'bg-coral' }[tone];
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs"><span className="font-medium text-ink/80">{label}</span><span className="font-bold">{value == null ? <span className="font-normal text-muted">insufficient data</span> : <>{Math.round(value * 100)}%{note && <span className="ms-1 font-normal text-muted">{note}</span>}</>}</span></div>
      <div className="h-2.5 overflow-hidden rounded-[2px] bg-lavender"><motion.div initial={{ width: 0 }} whileInView={{ width: `${Math.round((value ?? 0) * 100)}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className={`h-full rounded-lg ${fill}`} /></div>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-md transition-colors duration-200 ${checked ? 'bg-yellow' : 'bg-line'}`}><span className={`absolute top-0.5 h-5 w-5 rounded-md bg-night shadow transition-all duration-200 ${checked ? 'start-[22px]' : 'start-0.5'}`} /></button>;
}

export function Avatar({ initials, tone = 0, size = 'md' }: { initials: string; tone?: number; size?: 'sm' | 'md' | 'lg' }) {
  const tones = ['bg-yellow text-ink', 'bg-night text-yellow', 'bg-lilac text-night', 'bg-coral text-white'];
  const dim = { sm: 'h-7 w-7 text-[10px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' }[size];
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-lg font-bold ${dim} ${tones[tone % tones.length]}`}>{initials}</span>;
}

/** Green or red change chip, like a market ticker. */
export function Trend({ value, goodWhenUp = true }: { value: string; goodWhenUp?: boolean }) {
  const up = !value.startsWith('-');
  const good = up === goodWhenUp;
  return <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] font-bold leading-none text-white ${good ? 'bg-[#1FB58A]' : 'bg-coral'}`}>{up ? <ArrowUp className="h-3 w-3" strokeWidth={3} /> : <ArrowDown className="h-3 w-3" strokeWidth={3} />}{value.replace('-', '')}</span>;
}

/** Monday to Sunday strip. Today is a tall violet pill, other days carry a small colour dot. */
export function WeekStrip({ className = '' }: { className?: string }) {
  const today = new Date();
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const dots = ['bg-yellow', 'bg-blue', 'bg-coral', 'bg-yellow', 'bg-coral', 'bg-blue', 'bg-yellow'];
  return (
    <div className={`flex items-center gap-1.5 ${className}`} aria-label="This week">
      {Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(monday); d.setDate(monday.getDate() + i);
        const isToday = d.toDateString() === today.toDateString();
        return (
          <div key={i} className={`flex w-11 flex-col items-center gap-1 rounded-2xl py-2 text-center transition-colors ${isToday ? 'bg-blue pb-3 text-white shadow-[0_12px_20px_-10px_rgba(26,111,143,0.8)]' : 'text-ink/70'}`}>
            <span className="text-[10px] font-medium opacity-70">{d.toLocaleDateString('en', { weekday: 'short' })}</span>
            <span className="font-display text-base font-semibold leading-none">{d.getDate()}</span>
            <span className={`h-1.5 w-1.5 rounded-[2px] ${isToday ? 'bg-yellow' : dots[i]}`} />
          </div>
        );
      })}
    </div>
  );
}

/** Tall rounded vertical bars with one highlighted column. */
export function MiniBars({ data, height = 140 }: { data: { label: string; value: number; active?: boolean }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-2" style={{ height }}>
      {data.map((d) => (
        <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <div className="relative flex w-full max-w-[1.1rem] flex-1 items-end overflow-hidden rounded-lg bg-lavender">
            <motion.div initial={{ height: 0 }} whileInView={{ height: `${(d.value / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className={`w-full rounded-lg ${d.active ? 'bg-yellow' : 'bg-blue/70'}`} />
          </div>
          <span className={`text-[10px] ${d.active ? 'font-bold text-ink' : 'text-muted'}`}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Coloured tile with a glossy icon disc, used for quick actions. Scroll-snaps in a row on phones. */
export function QuickTile({ icon, label, hint, tone, to, onClick }: { icon: ReactNode; label: string; hint: string; tone: 'yellow' | 'violet' | 'mist' | 'night'; to?: string; onClick?: () => void }) {
  const shell = { yellow: 'bg-yellow text-ink', violet: 'bg-blue text-white', mist: 'bg-mist text-ink border border-line', night: 'bg-night text-white' }[tone];
  const disc = { yellow: 'bg-night text-yellow', violet: 'bg-yellow text-ink', mist: 'bg-night text-white', night: 'bg-yellow text-ink' }[tone];
  const cls = `group relative flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl p-2.5 text-start transition-transform duration-200 active:scale-[0.97] sm:block sm:rounded-2xl sm:p-4 sm:hover:-translate-y-1 ${shell}`;
  const inner = <><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:rotate-12 sm:h-11 sm:w-11 ${disc}`}>{icon}</span><span className="min-w-0 flex-1 sm:block"><span className="block truncate font-display text-sm font-bold leading-tight sm:mt-5 sm:text-base">{label}</span><span className="mt-0.5 block truncate text-[10px] opacity-70 sm:text-[11px]">{hint}</span></span></>;
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}
