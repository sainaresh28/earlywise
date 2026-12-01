import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Bell, CheckCheck, ChevronDown, ChevronLeft, ChevronsRight, Heart, LayoutGrid, Search, SlidersHorizontal, Star, type LucideIcon } from 'lucide-react';

/* Apple-style kit. Photos are people-free studio images that live in /public/photos. */
export const PHOTOS = {
  ownerHero: '/photos/owner-dashboard.jpg',
  clocks: '/photos/clocks-clipboard.jpg',
  notified: '/photos/patient-notified.jpg',
  lab: '/photos/screening-lab.jpg',
  mri: '/photos/screening-mri.jpg',
  care: '/photos/screening-care.jpg',
  infusion: '/photos/screening-infusion.jpg',
  closureLoop: '/photos/closure-loop.jpg',
  problem: '/photos/problem-lost-result.jpg',
  handoff: '/photos/how-handoff.jpg',
  evidence: '/photos/evidence-notebook.jpg',
  governance: '/photos/governance-lock.jpg',
  about: '/photos/about-lab-bench.jpg',
  reminder: '/photos/patient-reminder.jpg',
  telegram: '/photos/patient-telegram.jpg',
  appointment: '/photos/patient-appointment.jpg',
} as const;

const spring = { type: 'spring', stiffness: 420, damping: 32 } as const;
const glass = 'bg-white/55 backdrop-blur-xl border border-white/60 shadow-[0_18px_40px_-22px_rgba(10,42,67,0.45)]';

/* ---------- Dynamic Island ---------- */
export function DynamicIsland({ label = 'Care loop live', detail = 'Closure guarantee on', className = '' }: { label?: string; detail?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const t = setTimeout(() => setOpen(false), 3200); return () => clearTimeout(t); }, [open]);
  return (
    <motion.button type="button" layout transition={spring} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`${label}. ${detail}`}
      className={`mx-auto flex items-center gap-2.5 overflow-hidden bg-black text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,0.7)] ${open ? 'h-14 rounded-[28px] px-4' : 'h-8 rounded-full px-3.5'} ${className}`}>
      <span className="relative flex h-2.5 w-2.5 shrink-0"><span className="absolute inset-0 animate-pulseRing rounded-full bg-[#34D399]" /><span className="relative h-2.5 w-2.5 rounded-full bg-[#34D399]" /></span>
      <motion.span layout className="whitespace-nowrap text-xs font-semibold">{label}</motion.span>
      <AnimatePresence>{open && <motion.span initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="whitespace-nowrap text-[11px] text-white/65">{detail}</motion.span>}</AnimatePresence>
    </motion.button>
  );
}

/* ---------- Avatar, notification, rating, favorite, circular action ---------- */
const AVATAR_TONES = ['bg-blue text-white', 'bg-night text-white', 'bg-deep text-white'];
function initialsOf(name: string) { const parts = name.trim().split(/\s+/).filter(Boolean); if (!parts.length) return 'EW'; return (parts[0]![0]! + (parts.length > 1 ? parts[parts.length - 1]![0]! : '')).toUpperCase(); }
/** Initials avatar (no photos of people). Tone is picked from the name so the same person always gets the same colour. */
export function PhotoAvatar({ size = 44, name = '', ring = true }: { size?: number; name?: string; ring?: boolean }) {
  const tone = AVATAR_TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  return <span role="img" aria-label={name || 'Account'} className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${tone} ${ring ? 'ring-2 ring-white shadow-[0_6px_14px_-6px_rgba(10,42,67,0.6)]' : ''}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>{initialsOf(name)}</span>;
}

export function NotificationButton({ count = 0, onClick, className = '' }: { count?: number; onClick?: () => void; className?: string }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.88 }} onClick={onClick} aria-label={count ? `${count} notifications` : 'Notifications'} className={`relative flex h-11 w-11 items-center justify-center rounded-full ${glass} text-night ${className}`}>
      <Bell className="h-[18px] w-[18px]" />
      {count > 0 && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-coral ring-2 ring-white" />}
    </motion.button>
  );
}

export function RatingBadge({ value = 4.9, className = '', light = false }: { value?: number; className?: string; light?: boolean }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${light ? 'bg-white/20 text-white backdrop-blur' : 'bg-slate text-night'} ${className}`}><Star className="h-3.5 w-3.5 fill-amber text-amber" />{value.toFixed(1)}</span>;
}

export function FavoriteToggle({ defaultOn = false, onChange, className = '' }: { defaultOn?: boolean; onChange?: (v: boolean) => void; className?: string }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <motion.button type="button" aria-pressed={on} aria-label={on ? 'Remove favorite' : 'Add favorite'} whileTap={{ scale: 0.8 }} onClick={() => { setOn(!on); onChange?.(!on); }} className={`flex h-10 w-10 items-center justify-center rounded-full ${on ? 'bg-lilac' : glass} ${className}`}>
      <motion.span animate={{ scale: on ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.35 }}><Heart className={`h-[18px] w-[18px] transition-colors ${on ? 'fill-blue text-blue' : 'text-night'}`} /></motion.span>
    </motion.button>
  );
}

export function CircularAction({ icon: Icon = ArrowRight, to, onClick, label = 'Open', tone = 'white', size = 40 }: { icon?: LucideIcon; to?: string; onClick?: () => void; label?: string; tone?: 'white' | 'teal' | 'night'; size?: number }) {
  const tones = { white: 'bg-white text-night', teal: 'bg-blue text-white', night: 'bg-night text-white' };
  const cls = `flex shrink-0 items-center justify-center rounded-full shadow-[0_8px_18px_-8px_rgba(10,42,67,0.55)] transition-transform active:scale-90 ${tones[tone]}`;
  const style = { width: size, height: size };
  const inner = <Icon className="h-[18px] w-[18px]" />;
  return to ? <Link to={to} aria-label={label} className={cls} style={style}>{inner}</Link> : <button type="button" onClick={onClick} aria-label={label} className={cls} style={style}>{inner}</button>;
}

/* ---------- Buttons ---------- */
export function FilledButton({ children, icon: Icon, className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon }) {
  return <motion.button whileTap={{ scale: 0.96 }} type="button" {...(p as object)} className={`inline-flex items-center justify-center gap-2 rounded-full bg-blue px-6 py-3.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_14px_24px_-14px_rgba(26,111,143,0.9)] transition-colors hover:bg-deep disabled:opacity-50 ${className}`}>{Icon && <Icon className="h-4 w-4" />}{children}</motion.button>;
}
export function OutlinedButton({ children, icon: Icon, className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon }) {
  return <motion.button whileTap={{ scale: 0.96 }} type="button" {...(p as object)} className={`inline-flex items-center justify-center gap-2 rounded-full border border-white/70 bg-white px-6 py-3.5 text-sm font-semibold text-night shadow-[0_8px_18px_-12px_rgba(10,42,67,0.5)] transition-colors hover:bg-mist disabled:opacity-50 ${className}`}>{Icon && <Icon className="h-4 w-4" />}{children}</motion.button>;
}

/* ---------- Search, filter, dropdown ---------- */
export function SearchField({ value, onChange, placeholder = 'Search patients, cases, doctors…', className = '' }: { value?: string; onChange?: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={`flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-white px-4 shadow-[0_10px_26px_-16px_rgba(10,42,67,0.5)] ring-1 ring-line focus-within:ring-2 focus-within:ring-blue ${className}`}>
      <Search className="h-[18px] w-[18px] shrink-0 text-blue" />
      <input value={value} onChange={(e) => onChange?.(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-sm outline-none !shadow-none !ring-0" style={{ boxShadow: 'none', borderColor: 'transparent', backgroundColor: 'transparent' }} />
    </label>
  );
}
export function FilterButton({ onClick, active = false, label = 'Filters' }: { onClick?: () => void; active?: boolean; label?: string }) {
  return <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={onClick} aria-label={label} aria-pressed={active} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-[0_10px_26px_-16px_rgba(10,42,67,0.5)] ${active ? 'bg-blue text-white' : 'bg-white text-night ring-1 ring-line'}`}><SlidersHorizontal className="h-[18px] w-[18px]" /></motion.button>;
}

export function DropdownPicker<T extends string>({ value, onChange, options, icon, className = '' }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; icon?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const d = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', d); return () => document.removeEventListener('mousedown', d); }, [open]);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-night shadow-[0_8px_18px_-12px_rgba(10,42,67,0.5)]">
        {icon}{options.find((o) => o.value === value)?.label}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>{open && (
        <motion.ul role="listbox" initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.16 }} className={`absolute end-0 top-full z-30 mt-2 min-w-[9rem] overflow-hidden rounded-2xl p-1.5 ${glass} bg-white/85`}>
          {options.map((o) => <li key={o.value}><button type="button" role="option" aria-selected={o.value === value} onClick={() => { onChange(o.value); setOpen(false); }} className={`w-full rounded-xl px-3 py-2 text-start text-xs font-semibold ${o.value === value ? 'bg-blue text-white' : 'text-night hover:bg-lavender'}`}>{o.label}</button></li>)}
        </motion.ul>)}</AnimatePresence>
    </div>
  );
}

/* ---------- Cards ---------- */
export function GlassOverlay({ children, className = '' }: { children: ReactNode; className?: string }) { return <div className={`rounded-[26px] p-4 ${glass} ${className}`}>{children}</div>; }

/** Teal gradient hero with a studio photo fading in on the right. photoPosition picks which part of the photo stays in frame. */
export function HeroCard({ title, subtitle, photo = PHOTOS.ownerHero, photoPosition = 'center', rating, children, className = '' }: { title: ReactNode; subtitle?: ReactNode; photo?: string; photoPosition?: string; rating?: number; children?: ReactNode; className?: string }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className={`relative min-h-[11.5rem] overflow-hidden rounded-[30px] bg-gradient-to-b from-[#1A6F8F] via-[#5E9DB5] to-[#DCE9F0] p-5 text-white shadow-[0_26px_50px_-28px_rgba(10,42,67,0.7)] ${className}`}>
      <div className="relative z-10 max-w-[58%]">
        {rating !== undefined && <RatingBadge value={rating} light className="mb-2" />}
        <h2 className="text-2xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-white/80">{subtitle}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
      <img src={photo} alt="" loading="eager" className="pointer-events-none absolute bottom-0 end-0 h-[108%] w-[48%] photo-fade select-none object-cover" style={{ objectPosition: photoPosition }} />
    </motion.section>
  );
}

/** Wide, rounded photo banner for page headers and sections. */
export function PageImage({ src, alt = '', position = 'center', className = '' }: { src: string; alt?: string; position?: string; className?: string }) {
  return <figure className={`overflow-hidden rounded-[24px] ring-1 ring-line shadow-[0_26px_50px_-34px_rgba(10,42,67,0.55)] sm:rounded-[32px] ${className}`}><img src={src} alt={alt} loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover sm:aspect-[21/9]" style={{ objectPosition: position }} /></figure>;
}

export function ImageCard({ image, title, subtitle, to, onClick, className = '', tall = false, dark = true }: { image: string; title: string; subtitle?: string; to?: string; onClick?: () => void; className?: string; tall?: boolean; dark?: boolean }) {
  const body = (
    <motion.div whileTap={{ scale: 0.97 }} className={`group relative isolate overflow-hidden rounded-[24px] ${tall ? 'aspect-[4/5]' : 'aspect-[16/10]'} ${className}`}>
      <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
      <div className={`absolute inset-0 ${dark ? 'bg-gradient-to-t from-night/75 via-night/10 to-transparent' : 'bg-gradient-to-t from-white/40 to-transparent'}`} />
      <div className="absolute inset-x-3.5 bottom-3.5 flex items-end justify-between gap-2 text-white">
        <div className="min-w-0"><p className="truncate text-sm font-semibold">{title}</p>{subtitle && <p className="truncate text-[11px] text-white/80">{subtitle}</p>}</div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-night"><ArrowRight className="h-4 w-4" /></span>
      </div>
    </motion.div>
  );
  return to ? <Link to={to} className="block">{body}</Link> : <button type="button" onClick={onClick} className="block w-full text-start">{body}</button>;
}

export function BentoGrid({ children, className = '' }: { children: ReactNode; className?: string }) { return <div className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${className}`}>{children}</div>; }
export function BentoTile({ children, span = 1, tone = 'white', className = '' }: { children: ReactNode; span?: 1 | 2 | 4; tone?: 'white' | 'night' | 'sky' | 'teal'; className?: string }) {
  const tones = { white: 'bg-white text-ink', night: 'bg-night text-white', sky: 'bg-lilac/60 text-night', teal: 'bg-blue text-white' };
  const spans = { 1: '', 2: 'col-span-2', 4: 'col-span-2 sm:col-span-4' };
  return <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-6%' }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className={`overflow-hidden rounded-[26px] p-4 shadow-[0_18px_40px_-26px_rgba(10,42,67,0.4)] ${tones[tone]} ${spans[span]} ${className}`}>{children}</motion.div>;
}

export function MetricCard({ label, value, unit, icon: Icon, className = '' }: { label: string; value: ReactNode; unit?: string; icon?: LucideIcon; className?: string }) {
  return (
    <div className={`min-w-0 flex-1 px-3 ${className}`}>
      <p className="truncate text-[11px] font-medium text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold leading-none tracking-[-0.03em] text-night">{value}</p>
      <p className="mt-1 flex items-center justify-between text-[10px] text-muted"><span>{unit}</span>{Icon && <Icon className="h-3.5 w-3.5 text-blue" />}</p>
    </div>
  );
}
export function MetricRow({ title = 'Health overview', right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return <div className="rounded-[24px] bg-gradient-to-b from-lilac/70 to-lavender p-4"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold text-night">{title}</p>{right}</div><div className="flex divide-x divide-white/80">{children}</div></div>;
}

export function IconGrid({ items }: { items: { icon: LucideIcon; label: string; to?: string; onClick?: () => void }[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="grid grid-cols-4 gap-2 rounded-[24px] bg-white p-4 shadow-[0_18px_40px_-28px_rgba(10,42,67,0.4)]">
      {items.map((it, i) => {
        const I = it.icon;
        const cls = 'flex flex-col items-center gap-2 text-center';
        const dot = <span className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors ${i === active ? 'bg-lilac text-deep' : 'bg-mist text-muted'}`}><I className="h-6 w-6" strokeWidth={1.6} /></span>;
        const label = <span className="text-[11px] font-medium leading-3.5 text-night">{it.label}</span>;
        return it.to
          ? <Link key={it.label} to={it.to} onMouseEnter={() => setActive(i)} onTouchStart={() => setActive(i)} className={cls}>{dot}{label}</Link>
          : <button key={it.label} type="button" onClick={() => { setActive(i); it.onClick?.(); }} className={cls}>{dot}{label}</button>;
      })}
    </div>
  );
}

/* ---------- Navigation ---------- */
export function NavigationBar({ title, onBack, actions }: { title: ReactNode; onBack?: () => void; actions?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" onClick={onBack ?? (() => history.back())} aria-label="Back" className={`flex h-11 w-11 items-center justify-center rounded-full ${glass} text-night`}><ChevronLeft className="h-5 w-5" /></button>
      <h1 className="min-w-0 truncate text-base font-semibold text-night">{title}</h1>
      <div className="flex min-w-[2.75rem] items-center justify-end gap-2">{actions}</div>
    </div>
  );
}

export type DockItem = { to: string; label: string; icon: LucideIcon };

/** Mobile bottom dock. Every page is an icon in a row that scrolls left and right; the current page opens into a bright
 *  pill with its name, and is centred automatically. The "All" button stays fixed on the right and opens the full list.
 *  With autoHide the dock tucks away while scrolling down and returns on scroll up. */
export function ScrollDock({ items, onAll, allOpen = false, autoHide = false, label = 'Primary' }: { items: readonly DockItem[]; onAll: () => void; allOpen?: boolean; autoHide?: boolean; label?: string }) {
  const { pathname } = useLocation();
  const row = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!autoHide) return;
    let last = window.scrollY, tick = false;
    const on = () => { if (tick) return; tick = true; requestAnimationFrame(() => { const y = window.scrollY; if (y > last + 8 && y > 140) setHidden(true); else if (y < last - 8 || y < 80) setHidden(false); last = y; tick = false; }); };
    window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on);
  }, [autoHide]);
  // bring the current page into view when the route changes, and again once its label has finished opening
  useEffect(() => {
    const centre = (smooth: boolean) => { const r = row.current; const el = r?.querySelector<HTMLElement>('[aria-current="page"]'); if (!r || !el) return; r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); };
    centre(true); const t = window.setTimeout(() => centre(true), 340); return () => window.clearTimeout(t);
  }, [pathname]);
  const away = autoHide && hidden && !allOpen;
  return (
    <motion.nav aria-label={label} initial={{ y: 120, opacity: 0 }} animate={{ y: away ? 120 : 0, opacity: away ? 0 : 1 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-1.5 rounded-full border border-white/15 bg-gradient-to-br from-[#1F7FA1]/90 to-[#0A2A43]/95 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_24px_44px_-14px_rgba(6,27,44,0.85)] backdrop-blur-2xl lg:hidden">
      <div ref={row} className="rail-scroll relative flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,transparent,#000_10px,#000_calc(100%-10px),transparent)]">
        {items.map(({ to, label: text, icon: Icon }) => (
          <NavLink key={to} to={to} end aria-label={text} className={({ isActive }) => `relative flex h-11 shrink-0 items-center justify-center rounded-full outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-white ${isActive ? 'bg-gradient-to-br from-[#B6EBFA] via-[#7AD3EE] to-[#3FB6D9] px-3.5 text-night shadow-[0_8px_20px_-6px_rgba(122,211,238,0.95)]' : 'w-11 text-white/70 active:bg-white/15'}`}>
            {({ isActive }) => <>
              <motion.span className="flex" whileTap={{ scale: 0.82 }} transition={spring}><Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 1.9} /></motion.span>
              <span className={`grid transition-[grid-template-columns,margin] duration-300 ease-out ${isActive ? 'ms-1.5 grid-cols-[1fr]' : 'ms-0 grid-cols-[0fr]'}`}><span className="overflow-hidden whitespace-nowrap text-xs font-bold">{text}</span></span>
            </>}
          </NavLink>
        ))}
      </div>
      <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={onAll} aria-label="All pages" aria-expanded={allOpen} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-br from-amber to-coral ps-3 pe-3.5 text-white shadow-[0_8px_20px_-6px_rgba(255,122,89,0.8)] outline-none focus-visible:ring-2 focus-visible:ring-white">
        <motion.span animate={{ rotate: allOpen ? 90 : 0 }} transition={spring} className="flex"><LayoutGrid className="h-[18px] w-[18px]" /></motion.span>
        <span className="text-xs font-bold">All</span>
      </motion.button>
    </motion.nav>
  );
}

export function StickyCTA({ children, onClick, to, subtitle }: { children: ReactNode; onClick?: () => void; to?: string; subtitle?: string }) {
  const cls = 'flex h-14 w-full items-center justify-between rounded-full bg-gradient-to-r from-night to-blue px-6 text-start text-white shadow-[0_24px_44px_-16px_rgba(10,42,67,0.8)] active:scale-[0.98] transition-transform';
  const inner = <><span><span className="block text-sm font-semibold">{children}</span>{subtitle && <span className="block text-[11px] text-white/70">{subtitle}</span>}</span><span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-night"><ArrowUpRight className="h-5 w-5" /></span></>;
  return <div className="sticky bottom-24 z-30 mt-6 lg:bottom-6">{to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>}</div>;
}

/* ---------- Page control, swipe to start ---------- */
export function PageControl({ count, index, light = true, onChange }: { count: number; index: number; light?: boolean; onChange?: (i: number) => void }) {
  return <div className="flex items-center gap-1.5" role="tablist" aria-label="Pages">{Array.from({ length: count }).map((_, i) => <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={`Page ${i + 1}`} onClick={() => onChange?.(i)} className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? `w-6 ${light ? 'bg-white' : 'bg-blue'}` : `w-1.5 ${light ? 'bg-white/50' : 'bg-blue/30'}`}`} />)}</div>;
}

export function SwipeToStart({ label = 'Swipe to start', onComplete }: { label?: string; onComplete: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [max, setMax] = useState(200);
  useEffect(() => { const m = () => setMax(Math.max(0, (track.current?.clientWidth ?? 260) - 56 - 8)); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, []);
  const fade = useTransform(x, [0, max * 0.6], [1, 0]);
  return (
    <div ref={track} className="relative flex h-14 w-full items-center overflow-hidden rounded-full bg-white/80 p-1 shadow-[0_18px_36px_-18px_rgba(10,42,67,0.6)] backdrop-blur" role="group" aria-label={label}>
      <motion.span style={{ opacity: fade }} className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-night">{label}</motion.span>
      <ChevronsRight className="pointer-events-none absolute end-4 h-5 w-5 text-night/50" />
      <motion.button type="button" drag="x" dragConstraints={{ left: 0, right: max }} dragElastic={0.02} dragMomentum={false} style={{ x }} aria-label={label}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onComplete(); }}
        onDragEnd={() => { if (x.get() > max * 0.8) { animate(x, max, { duration: 0.15 }); onComplete(); } else animate(x, 0, spring); }}
        className="relative z-10 flex h-12 w-12 shrink-0 cursor-grab items-center justify-center rounded-full bg-blue text-white active:cursor-grabbing"><ChevronsRight className="h-5 w-5" /></motion.button>
    </div>
  );
}

/* ---------- Chips, date strip, time slots ---------- */
export function ExpandableChips({ items, value, onChange, icons }: { items: string[]; value: string; onChange: (v: string) => void; icons?: Record<string, LucideIcon> }) {
  return (
    <div className="rail-scroll -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="listbox" aria-label="Filter">
      {items.map((it) => {
        const on = it === value; const I = icons?.[it];
        return (
          <motion.button key={it} layout role="option" aria-selected={on} type="button" onClick={() => onChange(it)} transition={spring} className={`flex h-12 shrink-0 items-center gap-2 rounded-full ps-1.5 text-sm font-semibold ${on ? 'bg-blue pe-5 text-white' : 'bg-white pe-1.5 text-night/70 ring-1 ring-line'}`}>
            <span className={`flex h-9 w-9 items-center justify-center rounded-full ${on ? 'bg-white text-blue' : 'bg-lavender text-deep'}`}>{I ? <I className="h-[18px] w-[18px]" /> : <CheckCheck className="h-[18px] w-[18px]" />}</span>
            <AnimatePresence initial={false}>{on && <motion.span initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: 'auto' }} exit={{ opacity: 0, width: 0 }} className="overflow-hidden whitespace-nowrap">{it}</motion.span>}</AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}

export function DateStrip({ start = new Date(), days = 7, value, onChange }: { start?: Date; days?: number; value: number; onChange: (i: number) => void }) {
  const list = Array.from({ length: days }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  return (
    <div className="rail-scroll -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="listbox" aria-label="Date">
      {list.map((d, i) => {
        const on = i === value;
        return (
          <motion.button key={i} type="button" role="option" aria-selected={on} whileTap={{ scale: 0.94 }} onClick={() => onChange(i)} className={`relative flex h-[5.4rem] w-[3.4rem] shrink-0 flex-col items-center justify-between rounded-full py-2.5 ${on ? 'bg-blue text-white shadow-[0_14px_24px_-14px_rgba(26,111,143,0.9)]' : 'bg-white text-night ring-1 ring-line'}`}>
            <span className="text-[11px] font-semibold">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-white text-night' : 'bg-mist'}`}>{d.getDate()}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function TimeSlots({ slots = ['09:00 am', '10:00 am', '11:00 am', '01:00 pm', '02:00 pm', '03:30 pm'], value, onChange, disabled = [] }: { slots?: string[]; value: string; onChange: (v: string) => void; disabled?: string[] }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="listbox" aria-label="Time">
      {slots.map((s) => { const on = s === value; const off = disabled.includes(s); return <motion.button key={s} type="button" role="option" aria-selected={on} disabled={off} whileTap={{ scale: 0.95 }} onClick={() => onChange(s)} className={`rounded-full px-3 py-3 text-xs font-semibold transition-colors ${on ? 'bg-night text-white' : off ? 'bg-mist text-muted/50 line-through' : 'bg-white text-night ring-1 ring-line'}`}>{s}</motion.button>; })}
    </div>
  );
}

/** Small helper: a screen-width gradient backdrop used behind mobile pages. */
export function SkyBackdrop() { return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(180deg,#1A6F8F_0,#6FA6BC_6.5rem,#E4EEF3_14rem,#F3F7FA_22rem)] lg:hidden" />; }
