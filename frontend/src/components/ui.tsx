import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CountUp } from '@/lib/motion';
import { ArrowUpRight, Check, ChevronDown, CircleAlert, Search, X } from 'lucide-react';

/* ---------- buttons, cards, badges ---------- */
export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' | 'outline' | 'dark' | 'lime' | 'yellow'; size?: 'sm' | 'md' | 'lg'; children: ReactNode }) {
  const styles = {
    primary: 'bg-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_22px_-12px_rgba(26,111,143,0.85)] hover:bg-night',
    dark: 'bg-night text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_22px_-12px_rgba(10,42,67,0.9)] hover:bg-blue',
    lime: 'bg-yellow text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_12px_22px_-12px_rgba(26,111,143,0.9)] hover:brightness-95',
    yellow: 'bg-yellow text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_12px_22px_-12px_rgba(26,111,143,0.9)] hover:brightness-95',
    quiet: 'bg-lavender text-deep hover:bg-lilac',
    outline: 'border border-line bg-white text-ink hover:border-night hover:bg-mist',
  };
  const sizes = { sm: 'px-3.5 py-2 text-xs', md: 'px-5 py-3 text-sm', lg: 'px-7 py-4 text-base' };
  return <button className={`group/btn inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 active:translate-y-px active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow/60 [&_svg]:transition-transform hover:[&_svg:last-child]:translate-x-0.5 ${styles[variant]} ${sizes[size]} ${className}`} {...props}>{children}</button>;
}

export function Card({ children, className = '', ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactNode; className?: string }) { return <div className={`rounded-[26px] border border-white/70 bg-white shadow-[0_18px_40px_-26px_rgba(10,42,67,0.4)] ${className}`} {...props}>{children}</div>; }

export function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'yellow' | 'mint' | 'coral' | 'dark' }) {
  const tones = { blue: 'bg-lavender text-deep', yellow: 'bg-yellow text-ink', mint: 'bg-mint text-ink', coral: 'bg-coral text-white', dark: 'bg-night text-white' };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold leading-none ${tones[tone]}`}>{children}</span>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-lavender py-1.5 pe-3.5 ps-2.5 text-xs font-semibold text-night"><span className="h-2 w-2 rounded-[2px] bg-yellow ring-2 ring-night" />{children}</p>;
}

export function ArrowLink({ children, href = '#' }: { children: ReactNode; href?: string }) { return <a href={href} className="group inline-flex items-center gap-2 text-sm font-semibold text-ink transition-colors hover:text-blue">{children}<ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></a>; }

export function IconBox({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'yellow' | 'coral' }) {
  const styles = { blue: 'bg-night text-white', yellow: 'bg-yellow text-ink', coral: 'bg-coral text-white' };
  return <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${styles[tone]}`}>{children}</div>;
}

export function SearchBox({ placeholder = 'Search', value, onChange }: { placeholder?: string; value?: string; onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (e.key === '/' && t && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  }, []);
  const clear = () => { if (onChange && ref.current) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set; set?.call(ref.current, ''); ref.current.dispatchEvent(new Event('input', { bubbles: true })); ref.current.focus(); } };
  return (
    <label className="group flex w-full items-center gap-2.5 rounded-full border border-line bg-white py-1.5 pe-2 ps-1.5 text-sm shadow-[0_8px_20px_-16px_rgba(10,42,67,0.6)] transition-all focus-within:border-blue focus-within:shadow-[0_0_0_4px_rgba(143,211,234,0.45)]">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender text-deep transition-colors group-focus-within:bg-night group-focus-within:text-yellow"><Search className="h-4 w-4" /></span>
      <input ref={ref} aria-label={placeholder} placeholder={placeholder} value={value} onChange={onChange} className="min-w-0 flex-1 bg-transparent py-1 outline-none !shadow-none !ring-0 placeholder:text-[#9DB4C0]" style={{ boxShadow: 'none', borderColor: 'transparent', backgroundColor: 'transparent' }} />
      {value ? <button type="button" onClick={clear} aria-label="Clear search" className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-night hover:text-white"><X className="h-3.5 w-3.5" /></button> : <kbd className="me-1 hidden rounded-md border border-line bg-mist px-1.5 py-0.5 text-[10px] font-semibold text-muted sm:block">/</kbd>}
    </label>
  );
}

/** Custom dropdown. Keyboard friendly (arrows, enter, escape) and styled to match the rest of the UI. */
export function Select<T extends string>({ value, onChange, options, label, icon, disabled = false, className = '', yellow = false, tall = false, up = false, align = 'end' }: { value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode; hint?: string }[]; label: string; icon?: ReactNode; disabled?: boolean; className?: string; yellow?: boolean; tall?: boolean; up?: boolean; align?: 'start' | 'end' }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const openList = () => { setIdx(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList(); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(options.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange(options[idx].value); setOpen(false); }
  };
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKey} className={`flex w-full items-center gap-2 rounded-full border ${yellow ? 'bg-yellow text-ink' : 'bg-white'} ${tall ? 'py-3 pe-3 ps-4 text-[13px]' : 'py-2 pe-2.5 ps-3.5 text-xs'} font-semibold transition-all hover:border-night focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow/60 disabled:cursor-not-allowed disabled:opacity-60 ${open ? 'border-blue shadow-[0_0_0_4px_rgba(143,211,234,0.45)]' : yellow ? 'border-yellow' : 'border-line'}`}>
        {icon && <span className={yellow ? 'text-ink' : 'text-blue'}>{icon}</span>}
        <span className="truncate">{current?.label}</span>
        <ChevronDown className={`ms-auto h-4 w-4 shrink-0 ${yellow ? 'text-ink' : 'text-blue'} transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul role="listbox" aria-label={label} initial={{ opacity: 0, y: up ? 6 : -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: up ? 6 : -6, scale: 0.97 }} transition={{ duration: 0.16 }} className={`absolute z-50 ${up ? 'bottom-full mb-2' : 'mt-2'} max-h-72 min-w-full overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-soft ${align === 'end' ? 'end-0' : 'start-0'}`}>
            {options.map((o, i) => (
              <li key={o.value} role="option" aria-selected={o.value === value}>
                <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => { onChange(o.value); setOpen(false); }} className={`flex w-full items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-start text-xs transition-colors ${i === idx ? 'bg-lavender' : ''} ${o.value === value ? 'font-bold text-night' : 'font-medium'}`}>
                  {o.label}{o.hint && <span className="text-[10px] text-muted">{o.hint}</span>}
                  {o.value === value && <Check className="ms-auto h-3.5 w-3.5 text-blue" strokeWidth={3} />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Toggle chip for filters. Shows a tick when active. */
export function Chip({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-all active:scale-95 ${active ? 'border-night bg-night text-white' : 'border-line bg-white text-ink hover:border-night'}`}>{active && <Check className="h-3 w-3 text-yellow" strokeWidth={3} />}{children}{count !== undefined && <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${active ? 'bg-white/15' : 'bg-lavender text-deep'}`}>{count}</span>}</button>;
}

export function Skeleton({ className = '' }: { className?: string }) { return <div aria-hidden className={`skeleton ${className}`} />; }
export function SkeletonRows({ rows = 5 }: { rows?: number }) { return <div role="status" aria-label="Loading" className="space-y-3 p-5">{Array.from({ length: rows }).map((_, i) => <div key={i} className="flex items-center gap-3"><Skeleton className="h-9 w-9 !rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/3" /><Skeleton className="h-3 w-2/3" /></div><Skeleton className="h-6 w-16 !rounded-md" /></div>)}</div>; }

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="relative flex min-h-56 flex-col items-center justify-center overflow-hidden p-8 text-center"><span className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-night text-yellow"><CircleAlert className="h-5 w-5" /></span><h3 className="font-semibold text-ink">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-muted">{children}</p></Card>;
}

export function CloseButton({ onClick }: { onClick: () => void }) { return <button onClick={onClick} aria-label="Close" className="rounded-lg p-2 text-muted transition-colors hover:bg-night hover:text-white"><X className="h-4 w-4" /></button>; }
export function Tick() { return <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-yellow text-ink"><Check className="h-3 w-3" strokeWidth={3} /></span>; }

/* ---------- signature elements ---------- */
type NotchTone = 'white' | 'blue' | 'yellow' | 'night' | 'mist';
const notchTone: Record<NotchTone, string> = { white: 'bg-white text-ink', blue: 'bg-blue text-white', yellow: 'bg-yellow text-ink', night: 'bg-night text-white', mist: 'bg-mist text-ink' };
const notchBtn: Record<NotchTone, string> = { white: 'bg-night text-white', blue: 'bg-yellow text-ink', yellow: 'bg-night text-white', night: 'bg-yellow text-ink', mist: 'bg-night text-white' };

/** Card with a circular bite out of its top-right corner. The action button sits in the bite. */
export function Notch({ children, tone = 'white', to, onClick, label = 'Open', className = '', bodyClassName = 'p-5 sm:p-6', icon }: { children: ReactNode; tone?: NotchTone; to?: string; onClick?: () => void; label?: string; className?: string; bodyClassName?: string; icon?: ReactNode }) {
  const btn = `absolute -right-3.5 -top-3.5 z-10 flex h-11 w-11 items-center justify-center rounded-lg transition-transform duration-200 hover:rotate-45 ${notchBtn[tone]}`;
  const glyph = icon ?? <ArrowUpRight className="h-[18px] w-[18px]" />;
  return (
    <div className={`relative drop-shadow-[0_16px_22px_rgba(10,42,67,0.14)] ${className}`}>
      <div className={`notch h-full rounded-lg ${notchTone[tone]} ${bodyClassName}`}>{children}</div>
      {to ? <Link to={to} aria-label={label} className={btn}>{glyph}</Link> : onClick ? <button type="button" onClick={onClick} aria-label={label} className={btn}>{glyph}</button> : <span aria-hidden className={`${btn} hover:rotate-0`}>{glyph}</span>}
    </div>
  );
}

/** Black segmented pill. The active segment is a sliding white pill. */
export function PillTabs<T extends string>({ tabs, value, onChange, className = '', tone = 'dark' }: { tabs: { value: T; label: ReactNode }[]; value: T; onChange: (value: T) => void; className?: string; tone?: 'dark' | 'light' | 'yellow' }) {
  const id = useId();
  const shell = tone === 'dark' ? 'bg-night text-white/75' : tone === 'yellow' ? 'bg-yellow text-ink/75' : 'bg-lavender text-night/70';
  const active = tone === 'dark' ? 'bg-yellow' : 'bg-night';
  const activeText = tone === 'dark' ? 'text-ink' : 'text-white';
  return (
    <div role="tablist" className={`rail-scroll inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1 ${shell} ${className}`}>
      {tabs.map((t) => {
        const on = t.value === value;
        return (
          <button key={t.value} role="tab" aria-selected={on} onClick={() => onChange(t.value)} className={`relative whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors sm:px-4 ${on ? activeText : 'hover:text-current'}`}>
            {on && <motion.span layoutId={`pill-${id}`} transition={{ type: 'spring', stiffness: 480, damping: 36 }} className={`absolute inset-0 rounded-lg ${active}`} />}
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Five-dot urgency meter: the leftmost dots light up, the colour warms as the level rises. */
export function DotMeter({ level, max = 5, label }: { level: number; max?: number; label?: string }) {
  const palette = ['bg-[#1FB58A]', 'bg-[#1FB58A]', 'bg-yellow', 'bg-coral', 'bg-coral'];
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={label ?? `${level} of ${max}`}>
      {Array.from({ length: max }).map((_, i) => <span key={i} className={`h-2.5 w-2.5 rounded-[2px] ${i < level ? palette[Math.min(i, palette.length - 1)] : 'bg-line'}`} />)}
    </span>
  );
}

/** Grey tile with a black icon disc, used for compact stats. */
export function StatTile({ icon, label, value, tone = 'mist' }: { icon: ReactNode; label: string; value: ReactNode; tone?: 'mist' | 'yellow' | 'blue' | 'night' }) {
  const shell = { mist: 'bg-mist text-ink', yellow: 'bg-yellow text-ink', blue: 'bg-blue text-white', night: 'bg-night text-white' }[tone];
  const disc = tone === 'night' ? 'bg-yellow text-ink' : tone === 'blue' ? 'bg-yellow text-ink' : 'bg-night text-white';
  return <div className={`flex items-center gap-3 rounded-md p-3.5 ${shell}`}><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${disc}`}>{icon}</span><div className="min-w-0"><p className="truncate text-[11px] opacity-70">{label}</p><p className="font-display text-lg font-semibold leading-tight">{typeof value === 'string' ? <CountUp value={value} /> : value}</p></div></div>;
}