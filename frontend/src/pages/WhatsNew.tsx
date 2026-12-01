import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, BadgeCheck, Bot, Braces, Brain, Check, Columns3, Lock, Mail, Phone, RotateCcw, Send, ShieldCheck, Timer, type LucideIcon } from 'lucide-react';
import { Badge, Chip } from '@/components/ui';
import { DemoLink } from '@/components/DemoLink';
import { Reveal, Stagger, StaggerItem } from '@/lib/motion';

/* ------------------------------------------------------------------ helpers */

/** Ticks once every `ms` while `run` is true. Demos start when scrolled into view and pause when off-screen. */
function useTicker(ms: number, run: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => { if (!run) return; const id = setInterval(() => setT((x) => x + 1), ms); return () => clearInterval(id); }, [ms, run]);
  return t;
}
function useLive() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-8% 0px' });
  const reduce = !!useReducedMotion();
  return { ref, run: inView && !reduce, reduce };
}

const FEATURES: { id: string; Icon: LucideIcon; name: string; line: string }[] = [
  { id: 'agent', Icon: Bot, name: 'Care Loop Agent', line: 'Notices what is going wrong, drafts the next step, waits for a person.' },
  { id: 'clock', Icon: Timer, name: 'Case Lab and clock', line: 'Fast-forward time and watch reminders, breaches and escalations fire.' },
  { id: 'referrals', Icon: Columns3, name: 'Referral Tracker', line: 'Every referral on one board, with stuck and urgent cases lit up.' },
  { id: 'closure', Icon: BadgeCheck, name: 'Documented closure', line: 'No case closes without evidence. Zero closed without documentation.' },
  { id: 'signals', Icon: Brain, name: 'ML signals', line: 'Suggests a stall reason and abstains when unsure. People confirm.' },
  { id: 'fhir', Icon: Braces, name: 'FHIR export', line: 'A workflow-only FHIR R4 bundle with no names and no results.' },
];

/* ------------------------------------------------------------------ layout pieces */

/** Card-over-card scroll: every feature card pins under the header, the next one slides over it, and the card
 *  underneath tilts, shrinks and dims. A floating rail shows progress. Pure scroll maths, no re-renders per frame. */
function Stack({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const [rail, setRail] = useState({ i: 0, show: false });
  useEffect(() => {
    const root = ref.current; if (!root) return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-stack]'));
    const inners = cards.map((c) => c.querySelector<HTMLElement>('[data-stack-inner]') as HTMLElement);
    const dims = cards.map((c) => c.querySelector<HTMLElement>('[data-dim]') as HTMLElement);
    const place = () => {
      const vh = window.innerHeight, wide = window.innerWidth >= 768;
      const base = wide ? 88 : 76, step = wide ? 14 : 9;
      cards.forEach((c, i) => {
        if (reduce) { c.style.position = 'static'; c.style.marginBottom = '16px'; return; }
        c.style.position = 'sticky';
        c.style.top = `${Math.min(base + i * step, vh - inners[i].offsetHeight - 12)}px`;
        c.style.marginBottom = i < cards.length - 1 ? `${Math.round(vh * (wide ? 0.16 : 0.12))}px` : '0px';
      });
    };
    let raf = 0;
    const lastT: string[] = [], lastO: string[] = [];
    const frame = () => {
      raf = 0;
      const vh = window.innerHeight;
      const rects = cards.map((c) => c.getBoundingClientRect()); // every read first, then every write: no layout thrash
      let active = 0;
      for (let i = 0; i < cards.length; i++) {
        const r = rects[i];
        if (r.top <= vh * 0.5) active = i;
        if (reduce) continue;
        const enter = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.55)));
        let cover = 0;
        if (i < cards.length - 1) cover = Math.min(1, Math.max(0, 1 - (rects[i + 1].top - r.top) / (vh * 0.85)));
        const dir = i % 2 ? 1 : -1;
        const sc = ((0.94 + 0.06 * enter) * (1 - 0.05 * cover)).toFixed(4);
        const rot = ((1 - enter) * dir * 1.6 - cover * dir * 0.9).toFixed(2);
        const t = `translate3d(0,0,0) scale(${sc}) rotate(${rot}deg)`;
        const o = (0.5 * cover).toFixed(3);
        if (t !== lastT[i]) { lastT[i] = t; inners[i].style.transform = t; } // skip writes when nothing moved
        if (o !== lastO[i]) { lastO[i] = o; dims[i].style.opacity = o; }
      }
      const first = rects[0], last = rects[cards.length - 1];
      const show = first.top < vh * 0.7 && last.bottom > vh * 0.45;
      setRail((p) => (p.i === active && p.show === show ? p : { i: active, show }));
    };
    const tick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const relayout = () => { place(); tick(); };
    place(); frame();
    window.addEventListener('scroll', tick, { passive: true }); window.addEventListener('resize', relayout);
    const ro = new ResizeObserver(relayout); inners.forEach((e) => ro.observe(e));
    return () => { window.removeEventListener('scroll', tick); window.removeEventListener('resize', relayout); ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [reduce]);
  return (
    <>
      <div ref={ref} className="px-3 pb-6 pt-3 sm:px-6 lg:px-10">{children}</div>
      <AnimatePresence>
        {rail.show && (
          <motion.div initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 48, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3">
            <div className="bg-violet-night pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-white shadow-lift ring-1 ring-white/15">
              <span className="w-[9.5rem] truncate text-[11px] font-semibold sm:w-48"><span className="tabular-nums text-yellow">{String(rail.i + 1).padStart(2, '0')}</span> / 06 · {FEATURES[rail.i].name}</span>
              <div className="flex">{FEATURES.map((f, j) => (
                <button key={f.id} type="button" aria-label={`Go to ${f.name}`} onClick={() => document.getElementById(f.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="flex h-6 items-center px-0.5">
                  <span style={{ width: j === rail.i ? 26 : 9, backgroundColor: j === rail.i ? '#8FD3EA' : 'rgba(255,255,255,0.3)' }} className="h-1.5 rounded-[2px] transition-[width,background-color] duration-300 ease-out" />
                </button>))}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const TONES = { night: 'bg-violet-night text-white', mist: 'bg-mist text-ink', yellow: 'bg-yellow text-ink', white: 'border border-line bg-white text-ink' } as const;

function Feature({ id, n, tone, Icon, eyebrow, title, text, points, to, cta, flip, children }: { id: string; n: string; tone: keyof typeof TONES; Icon: LucideIcon; eyebrow: string; title: ReactNode; text: string; points: string[]; to: string; cta: string; flip?: boolean; children: ReactNode }) {
  const dark = tone === 'night';
  return (
    <>
      <span id={id} aria-hidden className="block h-0 scroll-mt-20" />
      <article data-stack className="sticky mx-auto w-full max-w-[96rem]">
        <div data-stack-inner style={{ transformOrigin: '50% 0%', willChange: 'transform', backfaceVisibility: 'hidden' }} className={`relative grid gap-3 overflow-hidden shadow-[0_-22px_44px_-26px_rgba(6,27,44,0.6)] max-sm:shadow-none rounded-2xl p-3 sm:rounded-2xl sm:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-12 sm:gap-8 lg:p-14 ${TONES[tone]}`}>
          <div className={flip ? 'lg:order-2' : ''}>
            <div className="flex items-center gap-3">
              <span className={`flex h-8 w-8 items-center justify-center rounded-lg sm:h-11 sm:w-11 ${dark ? 'bg-yellow text-ink' : 'bg-night text-white'}`}><Icon className="h-4 w-4 sm:h-5 sm:w-5" /></span>
              <span className="font-display text-3xl font-extrabold leading-none opacity-20 sm:text-5xl">{n}</span>
            </div>
            <p className={`mt-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] sm:mt-6 sm:text-xs ${dark ? 'text-yellow' : 'text-blue'}`}>{eyebrow}</p>
            <h2 className="mt-1 text-xl font-light leading-[1.1] tracking-[-0.03em] sm:mt-2 sm:text-4xl lg:text-5xl">{title}</h2>
            <p className="mt-2 line-clamp-3 max-w-md text-xs leading-5 opacity-80 sm:mt-4 sm:line-clamp-none sm:text-sm sm:leading-7">{text}</p>
            <ul className="mt-5 hidden space-y-2.5 sm:block">{points.map((p) => <li key={p} className="flex items-start gap-2.5 text-sm font-medium"><span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${dark ? 'bg-yellow text-ink' : tone === 'yellow' ? 'bg-night text-white' : 'bg-yellow text-ink'}`}><Check className="h-3 w-3" strokeWidth={3} /></span>{p}</li>)}</ul>
            <Link to={to} className={`group mt-3 inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:mt-7 sm:px-5 sm:py-3 sm:text-sm font-semibold transition-transform active:scale-[0.97] ${dark ? 'bg-yellow text-ink' : 'bg-night text-white'}`}>{cta}<ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
          </div>
          <div className={flip ? 'lg:order-1' : ''}>{children}</div>
          <span data-dim aria-hidden style={{ willChange: 'opacity' }} className="pointer-events-none absolute inset-0 z-10 bg-night opacity-0" />
        </div>
      </article>
    </>
  );
}

function DemoCard({ label, children, innerRef }: { label: string; children: ReactNode; innerRef?: Ref<HTMLDivElement> }) {
  return (
    <div ref={innerRef} className="rounded-xl bg-white p-2.5 text-ink shadow-[0_30px_60px_-28px_rgba(6,27,44,0.6)] max-sm:shadow-md sm:rounded-2xl sm:p-6">
      <div className="mb-2.5 flex items-center justify-between border-b border-line pb-2 sm:mb-4 sm:pb-3">
        <div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-[2px] bg-coral" /><span className="h-2.5 w-2.5 rounded-[2px] bg-yellow" /><span className="h-2.5 w-2.5 rounded-[2px] bg-lilac" /></div>
        <span className="text-[11px] font-semibold text-muted">{label}</span>
      </div>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ 01 agent demo */

const PIPE = [
  ['Observe', 'Redacted fact sheet only. No names, no contact details.'],
  ['Detect', 'Urgent result, clock at 128%, two attempts unanswered.'],
  ['Choose one tool', 'escalate_to_clinician, from a closed set of six.'],
  ['Draft', 'Internal note for the clinician, no patient text.'],
  ['Policy check', 'Every rule must pass or the draft is discarded.'],
  ['Human decides', 'Approve, edit or reject. The agent never acts alone.'],
] as const;
const CHECKS = ['Tool allowed for this situation', 'No condition names or result interpretation', 'Urgent escalation not downgraded', 'A named person will follow up'];

function AgentDemo() {
  const { ref, run, reduce } = useLive();
  const t = useTicker(1200, run);
  const phase = reduce ? 9 : t % 11;
  const step = Math.min(phase, 5);
  const approved = phase >= 8;
  return (
    <DemoCard innerRef={ref} label="Agent Desk · illustrative data">
      <div className="grid gap-3 md:grid-cols-[0.8fr_1.2fr] md:gap-5">
        <div className="hidden rounded-xl bg-mist p-4 md:block">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">What the agent sees</p>
          <div className="mt-3 flex flex-wrap gap-1.5"><Badge tone="coral">Urgent</Badge><Badge tone="blue">Clock 128%</Badge><Badge tone="mint">Consent on</Badge><Badge tone="blue">Owner set</Badge></div>
          <div className="mt-4 space-y-2 text-xs">
            {['Patient name', 'Phone and email', 'Patient\u2019s own words'].map((k) => <div key={k} className="flex items-center justify-between gap-3"><span className="text-muted">{k}</span><span className="relative h-3 w-24 overflow-hidden rounded-sm bg-ink"><motion.span className="absolute inset-y-0 w-1/2 bg-white/25" animate={reduce ? undefined : { x: ['-100%', '220%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} /></span></div>)}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-deep"><Lock className="h-3 w-3" />Redacted before any rule or model runs</p>
        </div>
        <ol className="space-y-1.5">
          {PIPE.map(([name, detail], i) => {
            const done = i < step || (approved && i === 5), active = i === step && !done;
            return (
              <li key={name} className={`flex gap-2.5 rounded-lg px-2 py-1 transition-colors duration-300 sm:gap-3 sm:rounded-xl sm:px-3 sm:py-2 ${active ? 'bg-lavender' : ''}`}>
                <span className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                  {active && !reduce && <span className="absolute inset-0 animate-pulseRing rounded-lg bg-blue/40" />}
                  <motion.span animate={{ backgroundColor: done ? '#8FD3EA' : active ? '#0A2A43' : '#E4F1F6' }} className="relative flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold text-white">{done ? <Check className="h-3.5 w-3.5 text-ink" strokeWidth={3} /> : active ? i + 1 : <span className="text-deep">{i + 1}</span>}</motion.span>
                </span>
                <div className="min-w-0"><p className={`text-sm font-semibold ${i > step ? 'text-muted' : ''}`}>{name}</p>
                  <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${(active || done) ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}><p className="overflow-hidden text-xs leading-5 text-muted">{detail}</p></div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <AnimatePresence>
        {step >= 3 && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-xl border border-line p-3 sm:mt-5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Escalate to clinician</p><div className="flex gap-1.5"><Badge tone="coral">high risk</Badge><Badge tone="yellow">pending</Badge></div></div>
            <div className="mt-2 grid grid-cols-2 gap-1 sm:mt-3 sm:gap-1.5">
              {CHECKS.map((c, i) => <motion.div key={c} initial={{ opacity: 0.35 }} animate={{ opacity: step >= 4 ? 1 : 0.35 }} transition={{ delay: step >= 4 ? i * 0.18 : 0 }} className="flex items-center gap-2 text-xs"><span className={`flex h-4 w-4 items-center justify-center rounded-[2px] ${step >= 4 ? 'bg-yellow text-ink' : 'bg-slate text-muted'}`}><Check className="h-2.5 w-2.5" strokeWidth={3} /></span>{c}</motion.div>)}
            </div>
            {step >= 5 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <motion.span animate={approved ? { backgroundColor: '#D4EEF7', color: '#0B2233' } : { backgroundColor: '#0A2A43', color: '#ffffff', scale: reduce ? 1 : [1, 1.05, 1] }} transition={approved ? undefined : { duration: 1.2, repeat: Infinity }} className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold">{approved ? <><Check className="h-3.5 w-3.5" strokeWidth={3} />Approved</> : 'Approve'}</motion.span>
                <span className="rounded-lg bg-slate px-4 py-2 text-xs font-semibold text-muted">Edit</span><span className="rounded-lg bg-slate px-4 py-2 text-xs font-semibold text-muted">Reject</span>
                {approved && <motion.span initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="ms-auto text-[11px] font-medium text-deep">1 signed audit event written</motion.span>}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ 02 clock demo */

const LIMIT = 48;
const BEATS: [number, string, LucideIcon][] = [[75, 'Reminder 1 sent by email', Mail], [100, 'Reminder 2 on Telegram, clock breached', Send], [125, 'Care team phone call (urgent cases)', Phone], [150, 'Supervisor alerted', ShieldCheck], [200, 'Documented closure review opened', BadgeCheck]];
function ClockDemo() {
  const { ref, run } = useLive();
  const [hours, setHours] = useState(0);
  const [auto, setAuto] = useState(true);
  const t = useTicker(900, run && auto);
  useEffect(() => { if (t > 0) setHours((h) => (h >= LIMIT * 2.1 ? 0 : h + 8)); }, [t]);
  const pct = (hours / LIMIT) * 100;
  const color = pct >= 100 ? '#F2544B' : pct >= 75 ? '#F5A623' : '#1A6F8F';
  const add = (h: number) => { setAuto(false); setHours((x) => x + h); };
  return (
    <DemoCard innerRef={ref} label="Case Lab · simulated clock">
      <div className="grid items-center gap-3 sm:grid-cols-[auto_1fr] sm:gap-6">
        <div className="sm:w-56">
          <div className="flex items-end justify-between"><span className="font-display text-4xl font-bold tabular-nums">{Math.round(pct)}%</span><span className="pb-1.5 text-[11px] text-muted">of {LIMIT}h limit</span></div>
          <div className="relative mt-3 h-7 overflow-hidden rounded-md bg-lavender">
            <motion.div className="h-full w-full origin-left rounded-md will-change-transform" initial={false} animate={{ scaleX: Math.min(pct, 200) / 200, backgroundColor: color }} transition={{ duration: 0.6, ease: 'easeOut' }} />
            {[75, 100, 125, 150].map((m) => <span key={m} className="absolute inset-y-0 w-px bg-night/30" style={{ left: `${m / 2}%` }} />)}
            {pct >= 100 && <span className="absolute inset-0 animate-pulseRing rounded-md border-2 border-coral" />}
          </div>
          <div className="relative mt-1 h-3 text-[9px] font-semibold text-muted"><span className="absolute left-0">0</span><span className="absolute left-1/2 -translate-x-1/2">breach</span><span className="absolute right-0">200%</span></div>
          <p className="mt-2 text-xs font-semibold tabular-nums text-deep">+{Math.floor(hours / 24)}d {hours % 24}h simulated</p>
        </div>
        <ul className="space-y-1">
          {BEATS.map(([at, label, Ic]) => { const on = pct >= at; return (
            <motion.li key={at} initial={false} animate={{ backgroundColor: on ? (at >= 100 ? '#FFE9E7' : '#E4F4FA') : '#F3F7FA', x: on ? 4 : 0 }} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs font-medium sm:gap-3 sm:rounded-xl sm:px-3 sm:py-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${on ? (at >= 100 ? 'bg-coral text-white' : 'bg-yellow text-ink') : 'bg-white text-muted'}`}><Ic className="h-3.5 w-3.5" /></span>
              <span className={on ? '' : 'text-muted'}>{label}</span><span className="ms-auto tabular-nums text-muted">{at}%</span>
            </motion.li>); })}
        </ul>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:mt-5 sm:gap-2">
        {([['+1h', 1], ['+6h', 6], ['+1d', 24], ['+3d', 72]] as const).map(([l, h]) => <button key={l} type="button" onClick={() => add(h)} className="rounded-lg bg-night px-4 py-2 text-xs font-semibold text-white transition-transform active:scale-95">{l}</button>)}
        <button type="button" onClick={() => { setAuto(true); setHours(0); }} className="inline-flex items-center gap-1.5 rounded-lg bg-lavender px-4 py-2 text-xs font-semibold text-deep transition-transform active:scale-95"><RotateCcw className="h-3 w-3" />Reset</button>
        <span className="ms-auto text-[11px] text-muted">{auto ? 'Playing. Tap a button to take over.' : 'Your turn: push time forward.'}</span>
      </div>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ 03 referral demo */

const COLS = ['Clinical review', 'Booked', 'Seen', 'Care started'];
const REFS = [{ id: 'r1', label: 'Referral 1', off: 0, max: 3, urgent: false }, { id: 'r2', label: 'Referral 2', off: 3, max: 3, urgent: true }, { id: 'r3', label: 'Referral 3', off: 5, max: 1, urgent: false }, { id: 'r4', label: 'Referral 4', off: 8, max: 3, urgent: false }];

function ReferralDemo() {
  const { ref, run, reduce } = useLive();
  const tick = useTicker(1100, run);
  const t = reduce ? 30 : tick % 34;
  const [filter, setFilter] = useState<'all' | 'stuck' | 'urgent'>('all');
  const col = (r: (typeof REFS)[number]) => Math.min(r.max, Math.max(0, Math.floor((t - r.off) / 2)));
  const stuck = (r: (typeof REFS)[number]) => r.max === 1 && col(r) === 1;
  const lit = (r: (typeof REFS)[number]) => filter === 'all' || (filter === 'stuck' && r.max === 1) || (filter === 'urgent' && r.urgent);
  return (
    <DemoCard innerRef={ref} label="Referral Tracker · illustrative data">
      <div className="mb-2.5 flex flex-wrap gap-1.5 sm:mb-4 sm:gap-2">{(['all', 'stuck', 'urgent'] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</Chip>)}</div>
      <div className="rail-scroll flex gap-2 overflow-x-auto sm:grid sm:grid-cols-4 sm:overflow-visible">
        {COLS.map((name, i) => (
          <div key={name} className="min-h-[7rem] w-[8.2rem] shrink-0 rounded-xl bg-mist p-2 sm:min-h-[9.5rem] sm:w-auto">
            <p className="px-1 pb-2 text-[11px] font-semibold text-muted">{name}</p>
            <div className="space-y-2">
              {REFS.filter((r) => col(r) === i).map((r) => (
                <motion.div key={r.id} layoutId={r.id} layout="position" transition={{ type: 'spring', stiffness: 260, damping: 28 }} animate={{ opacity: lit(r) ? 1 : 0.25 }} className={`relative rounded-lg border bg-white p-2.5 text-xs shadow-sm ${stuck(r) ? 'border-coral' : 'border-line'}`}>
                  {stuck(r) && !reduce && <span className="absolute inset-0 animate-pulseRing rounded-lg border border-coral" />}
                  <div className="flex items-center justify-between gap-1"><span className="font-semibold">{r.label}</span>{r.urgent && <span className="h-2 w-2 rounded-[2px] bg-yellow ring-2 ring-night" />}</div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-[2px] bg-slate"><motion.div className={`h-full w-full origin-left rounded-lg will-change-transform ${stuck(r) ? 'bg-coral' : 'bg-blue'}`} initial={false} animate={{ scaleX: stuck(r) ? 1 : (35 + i * 22) / 100 }} /></div>
                  <p className={`mt-1.5 text-[10px] ${stuck(r) ? 'font-semibold text-coral' : 'text-muted'}`}>{stuck(r) ? 'Stuck, 2.3\u00d7 its limit' : 'Within its limit'}</p>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ 04 closure demo */

const EVIDENCE = ['Attended appointment', 'Care started', 'Teach-back passed', '3 contact attempts, 2 channels'];

function ClosureDemo() {
  const [got, setGot] = useState(0);
  const [closed, setClosed] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const collect = () => { setGot(0); setClosed(false); EVIDENCE.forEach((_, i) => { timers.current.push(window.setTimeout(() => setGot(i + 1), 450 * (i + 1))); }); };
  const ready = got === EVIDENCE.length;
  return (
    <DemoCard label="Closure assurance · try it">
      <div className="grid gap-3 sm:grid-cols-[1.2fr_0.8fr] sm:gap-5">
        <div className="relative overflow-hidden rounded-xl border border-line p-3 sm:p-4">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold">Case 0417 · Referral to care</p><Badge tone={closed ? 'mint' : 'blue'}>{closed ? 'closed' : 'open'}</Badge></div>
          <ul className="mt-3 space-y-2">
            {EVIDENCE.map((e, i) => <li key={e} className="flex items-center gap-2.5 text-xs"><motion.span initial={false} animate={{ backgroundColor: i < got ? '#8FD3EA' : '#EAF2F6', scale: i === got - 1 ? [1, 1.3, 1] : 1 }} className="flex h-5 w-5 items-center justify-center rounded-md"><Check className={`h-3 w-3 ${i < got ? 'text-ink' : 'text-transparent'}`} strokeWidth={3} /></motion.span><span className={i < got ? 'font-medium' : 'text-muted'}>{e}</span><span className="ms-auto rounded-md bg-lavender px-2 py-0.5 text-[10px] font-semibold text-deep">from system records</span></li>)}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={collect} className={`rounded-lg px-4 py-2 text-xs font-semibold transition-transform active:scale-95 ${got === 0 ? 'bg-night text-white' : 'bg-lavender text-deep'}`}>{got === 0 ? 'Collect evidence' : 'Collect again'}</button>
            <button type="button" disabled={!ready || closed} onClick={() => setClosed(true)} className="rounded-lg bg-yellow px-4 py-2 text-xs font-semibold text-ink transition-all enabled:active:scale-95 disabled:opacity-40">Close case as clinician</button>
          </div>
          <AnimatePresence>{closed && (
            <motion.div initial={{ opacity: 0, scale: 2.2, rotate: -14 }} animate={{ opacity: 1, scale: 1, rotate: -8 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }} className="pointer-events-none absolute bottom-4 end-4 rounded-lg border-4 border-blue px-3 py-1.5 text-center font-display text-sm font-extrabold uppercase leading-tight text-blue">Closed with evidence<span className="block font-sans text-[9px] font-semibold normal-case tracking-normal">signed and chained</span></motion.div>
          )}</AnimatePresence>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
          <div className="rounded-xl bg-night p-3 text-white sm:p-4"><p className="text-[11px] opacity-70">Closed without documentation</p><p className="mt-1 flex items-center gap-2 font-display text-2xl sm:text-4xl font-bold text-yellow">0<Lock className="h-5 w-5 text-white/70" /></p></div>
          <div className="rounded-xl bg-lavender p-3 sm:p-4"><p className="text-[11px] text-deep">Open with no owner</p><p className="mt-1 font-display text-2xl sm:text-4xl font-bold text-deep">0</p></div>
        </div>
      </div>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ 05 ML demo */

const SAMPLES: [string, string, number][] = [
  ['\u201cI can\u2019t get off work before six.\u201d', 'Time or work', 0.93],
  ['\u201cWhat does this even mean for me?\u201d', 'Did not understand', 0.88],
  ['\u201cThe clinic is far and buses stop early.\u201d', 'Access or transport', 0.84],
  ['\u201cidk, maybe later.\u201d', 'Unclear', 0.41],
];

function SignalsDemo() {
  const { ref, run, reduce } = useLive();
  const t = useTicker(3600, run);
  const [phrase, label, conf] = SAMPLES[reduce ? 0 : t % SAMPLES.length];
  const abstain = conf < 0.8;
  return (
    <DemoCard innerRef={ref} label="Stall-reason model · illustrative confidences">
      <AnimatePresence mode="wait">
        <motion.div key={phrase} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Patient wrote</p>
          <p className="mt-1 rounded-lg bg-mist p-3 font-display text-base leading-snug sm:rounded-xl sm:p-4 sm:text-lg">{phrase}</p>
          <div className="mt-3 sm:mt-5">
            <div className="flex items-end justify-between text-xs"><span className="font-semibold">Model confidence</span><span className="font-display text-2xl font-bold tabular-nums">{Math.round(conf * 100)}%</span></div>
            <div className="relative mt-2 h-4 overflow-hidden rounded-[2px] bg-slate">
              <motion.div className={`h-full w-full origin-left rounded-lg will-change-transform ${abstain ? 'bg-coral' : 'bg-blue'}`} initial={{ scaleX: 0 }} animate={{ scaleX: conf }} transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }} />
              <span className="absolute inset-y-0 left-[80%] w-0.5 bg-yellow" />
            </div>
            <div className="relative mt-1 h-4 text-[10px] text-muted"><span className="absolute left-[80%] -translate-x-1/2">abstain below 80%</span></div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.1 }} className={`mt-3 flex items-center gap-3 rounded-xl p-3 text-xs ${abstain ? 'bg-coral/10' : 'bg-lavender'}`}>
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${abstain ? 'bg-coral text-white' : 'bg-yellow text-ink'}`}>{abstain ? '?' : <Check className="h-4 w-4" strokeWidth={3} />}</span>
            <span>{abstain ? <><b>Abstains.</b> Not sure enough, so a person reads it.</> : <><b>Suggests: {label}.</b> Staff confirm or ignore. Nothing is sent by the model.</>}</span>
          </motion.div>
        </motion.div>
      </AnimatePresence>
      <p className="mt-4 hidden text-[11px] leading-5 text-muted sm:block">Illustrative. On the project’s held-out synthetic test the classifier scored about 0.90 macro-F1. Simulated data, not real-world accuracy.</p>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ 06 FHIR demo */

const RESOURCES: [string, string][] = [['Patient', 'pseudonymous'], ['ServiceRequest', 'the referral'], ['DiagnosticReport', 'status only'], ['Task', 'what is owed'], ['Appointment', 'booked or missed'], ['Communication', 'reminders sent'], ['Provenance', 'audit chain head hash']];
const NEVER = ['Name', 'Contact details', 'Result values', 'Conclusion text'];

function FhirDemo() {
  return (
    <DemoCard label="GET /api/v1/cases/:id/fhir">
      <Stagger className="grid grid-cols-2 gap-1.5 sm:gap-2">
        {RESOURCES.map(([r, note], i) => (
          <StaggerItem key={r}>
            <motion.div whileHover={{ y: -3, rotate: i % 2 ? 0.8 : -0.8 }} className="flex items-center gap-2 rounded-lg border border-line bg-mist px-2 py-1.5 sm:gap-3 sm:rounded-xl sm:px-3 sm:py-2.5">
              <span className="font-mono text-[11px] text-muted">{String(i + 1).padStart(2, '0')}</span>
              <div><p className="font-mono text-xs font-semibold text-deep">{r}</p><p className="hidden text-[11px] text-muted sm:block">{note}</p></div>
            </motion.div>
          </StaggerItem>
        ))}
        <StaggerItem><div className="flex h-full items-center justify-center rounded-xl bg-night px-3 py-2.5 text-xs font-semibold text-yellow">R4 Bundle · every export audited</div></StaggerItem>
      </Stagger>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 sm:mt-4 sm:gap-2 sm:pt-4"><span className="text-[11px] font-semibold text-muted">Never inside:</span>
        {NEVER.map((n, i) => <motion.span key={n} initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false }} transition={{ delay: 0.6 + i * 0.12 }} className="rounded-md bg-coral/10 px-2.5 py-1 text-[11px] font-semibold text-coral line-through">{n}</motion.span>)}
      </div>
    </DemoCard>
  );
}

/* ------------------------------------------------------------------ hero + page */

const FAN = ['bg-white text-ink', 'bg-yellow text-ink', 'bg-lavender text-ink', 'bg-white text-ink', 'bg-mist text-ink', 'bg-yellow text-ink'];

/** A fanned deck of the six feature cards. Hover lifts one; click jumps to its section. */
function CardFan() {
  const n = FEATURES.length;
  return (
    <div className="relative mx-auto h-[21rem] w-full max-w-sm sm:h-[25rem]">
      {FEATURES.map(({ id, Icon, name, line }, i) => {
        const rot = (i - (n - 1) / 2) * 6, y = i * 20;
        return (
          <motion.a key={id} href={`#${id}`} style={{ zIndex: i }} initial={{ opacity: 0, y: 90, rotate: 0 }} animate={{ opacity: 1, y, rotate: rot }} whileHover={{ y: y - 16, rotate: rot * 0.5, zIndex: 20 }} transition={{ delay: 0.25 + i * 0.09, type: 'spring', stiffness: 150, damping: 17 }}
            className={`absolute start-1/2 top-2 -ms-[8.5rem] flex h-48 w-[17rem] origin-bottom flex-col justify-between rounded-xl p-4 shadow-[0_24px_40px_-18px_rgba(6,27,44,0.7)] sm:-ms-[9.5rem] sm:h-52 sm:w-[19rem] ${FAN[i]}`}>
            <div className="flex items-center justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-night text-white"><Icon className="h-[18px] w-[18px]" /></span><span className="font-display text-2xl font-extrabold opacity-25">{String(i + 1).padStart(2, '0')}</span></div>
            <div><p className="text-sm font-bold">{name}</p><p className="mt-1 line-clamp-2 text-[11px] leading-4 opacity-70">{line}</p></div>
          </motion.a>
        );
      })}
    </div>
  );
}

function Hero() {
  return (
    <section className="px-2 pb-3 pt-3 sm:px-4 lg:px-5">
      <div className="bg-violet-night relative mx-auto grid max-w-[96rem] items-center gap-4 overflow-hidden rounded-2xl p-4 text-white sm:rounded-2xl sm:p-12 lg:grid-cols-[1.1fr_0.9fr] lg:p-16">
        <div className="relative">
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-md bg-white/10 py-1.5 pe-3.5 ps-2.5 text-xs font-semibold"><span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 animate-pulseRing rounded-lg bg-yellow" /><span className="relative h-2.5 w-2.5 rounded-[2px] bg-yellow" /></span>New since the first demo</motion.span>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="mt-5 text-[1.65rem] font-light leading-[1.08] tracking-[-0.04em] sm:text-5xl lg:text-6xl">The loop now has an <span className="font-bold text-yellow">agent</span>, a <span className="font-bold text-yellow">clock</span> and a <span className="font-bold text-yellow">paper trail.</span></motion.h1>
          <p className="mt-3 max-w-lg text-xs leading-5 text-white/75 sm:mt-5 sm:text-sm sm:leading-7">Six additions that turn a tracking demo into a working care-reliability system. Each one below is live: scrub the clock, close a case, watch the agent think.</p>
          <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-7 sm:gap-2">
            {FEATURES.map(({ id, Icon, name }, i) => <motion.a key={id} href={`#${id}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.07 }} whileHover={{ y: -3 }} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-yellow hover:text-ink"><Icon className="h-3.5 w-3.5" />{name}</motion.a>)}
          </div>
          <p className="mt-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60"><span className="relative h-8 w-[3px] overflow-hidden rounded-[2px] bg-white/20"><motion.span className="absolute inset-x-0 h-3 bg-yellow" animate={{ y: [-12, 32] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} /></span>Scroll. The cards stack.</p>
        </div>
        <div className="hidden md:block"><CardFan /></div>
      </div>
    </section>
  );
}

export function WhatsNew() {
  const { hash } = useLocation();
  useEffect(() => { if (!hash) return; const id = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 450); return () => clearTimeout(id); }, [hash]);
  return (
    <>
      <Hero />
      <Stack>
      <Feature id="agent" n="01" tone="white" Icon={Bot} eyebrow="Care Loop Agent" title={<>An agent that <b className="font-bold">proposes.</b> A person that decides.</>} text="It watches every open case, notices what is going wrong, picks one tool from a closed set and drafts the step. Nothing patient-facing or clinical runs without approval." points={['Sees a redacted fact sheet only', 'Every message is policy-checked or discarded', 'Works the same with the model off']} to="/agent" cta="Open the Agent Desk"><AgentDemo /></Feature>
      <Feature id="clock" n="02" tone="night" Icon={Timer} eyebrow="Case Lab" title={<>Bring your own case. <b className="font-bold text-yellow">Move time.</b></>} text="Create a case, import a spreadsheet, then push the simulated clock forward and watch the tracking engine answer: reminders, breaches, escalations and closure reviews." points={['One-case form and CSV import with line-by-line errors', 'Delayed-result and urgent queues', 'Reminders on a second channel at the breach']} to="/case-lab" cta="Try the Case Lab" flip><ClockDemo /></Feature>
      <Feature id="referrals" n="03" tone="mist" Icon={Columns3} eyebrow="Referral Tracker" title={<>See every referral. <b className="font-bold">Spot the stuck one.</b></>} text="One column per step from clinical review to care started. Each card shows how long it has waited against its limit, so the case going quiet cannot hide." points={['Filters for stuck, urgent, stalled and rejected', 'Waiting time measured against the programme\u2019s own limits', 'Blameless: no ranking of clinicians']} to="/referrals" cta="Open the monitor"><ReferralDemo /></Feature>
      <Feature id="closure" n="04" tone="yellow" Icon={BadgeCheck} eyebrow="Documented closure" title={<>A case cannot just <b className="font-bold">fade away.</b></>} text="Closure is a clinician action with evidence. Attendance, care start, teach-back and contact attempts are pulled from system records, not typed in. At 200% of a clock a closure review opens by itself." points={['Five closure types, each with required evidence', 'Server-signed, hash-chained audit trail', 'Assurance card on the dashboard']} to="/ledger" cta="See the dashboard" flip><ClosureDemo /></Feature>
      <Feature id="signals" n="05" tone="white" Icon={Brain} eyebrow="ML signals" title={<>Models that know <b className="font-bold">when to stay quiet.</b></>} text="A stall-reason classifier suggests why a patient went silent and abstains when it is not sure. A breach forecaster scores which cases need attention first. Staff confirm; models never message anyone." points={['Abstains below the confidence threshold', 'Model cards and reports ship with the code', 'Calibrated simulation behind the Evidence page']} to="/insights/reasons" cta="Explore Stall Analysis"><SignalsDemo /></Feature>
      <Feature id="fhir" n="06" tone="night" Icon={Braces} eyebrow="FHIR R4 export" title={<>Speaks the language of <b className="font-bold text-yellow">health systems.</b></>} text="Any case exports as a FHIR R4 bundle: workflow only, pseudonymous, with the audit-chain head hash in the Provenance resource. Ready for a pilot to map onto SNOMED CT or LOINC." points={['Seven resources per bundle', 'No names, contacts, result values or conclusions', 'Every export is itself audited']} to="/ledger" cta="Open a case, click FHIR" flip><FhirDemo /></Feature>
      </Stack>
      <section className="px-3 pb-8 pt-6 sm:px-6 sm:pb-10 lg:px-10">
        <Reveal>
          <div className="bg-violet-night mx-auto flex max-w-[96rem] flex-col items-start justify-between gap-4 rounded-2xl p-4 text-white sm:gap-6 sm:rounded-2xl sm:p-12 md:flex-row md:items-center">
            <h2 className="max-w-xl text-xl font-light leading-[1.1] tracking-[-0.03em] sm:text-5xl">See it all in one walk-through. <span className="font-bold text-yellow">Two minutes.</span></h2>
            <div className="flex flex-wrap gap-3"><DemoLink className="inline-flex items-center gap-2 rounded-lg bg-yellow px-6 py-3.5 text-sm font-semibold text-ink transition-transform active:scale-[0.97]" iconClass="h-4 w-4" /><Link to="/governance" className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10">How it stays safe<ArrowRight className="h-4 w-4" /></Link></div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ homepage teaser */

export function NewStrip() {
  return (
    <section aria-label="What is new" className="px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
      <div className="bg-violet-night relative mx-auto max-w-[96rem] overflow-hidden rounded-2xl p-3 text-white sm:rounded-2xl sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><span className="inline-flex items-center gap-2 rounded-md bg-white/10 py-1.5 pe-3.5 ps-2.5 text-xs font-semibold"><span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 animate-pulseRing rounded-lg bg-yellow" /><span className="relative h-2.5 w-2.5 rounded-[2px] bg-yellow" /></span>What’s new</span>
            <h2 className="mt-3 max-w-2xl text-xl font-light leading-[1.1] tracking-[-0.03em] sm:mt-4 sm:text-5xl">Six new ways the loop <span className="font-bold text-yellow">closes itself.</span></h2></div>
          <Link to="/whats-new" className="group inline-flex items-center gap-2 rounded-lg bg-yellow px-5 py-3 text-sm font-semibold text-ink transition-transform active:scale-[0.97]">See what’s new<ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
        </div>
        <Stagger className="mt-4 grid grid-cols-2 gap-2 sm:mt-7 sm:gap-3 lg:grid-cols-3">
          {FEATURES.map(({ id, Icon, name, line }) => (
            <StaggerItem key={id}>
              <Link to={`/whats-new#${id}`} className="group relative block h-full overflow-hidden rounded-xl bg-white/10 p-2.5 transition-colors hover:bg-white/15 sm:rounded-2xl sm:p-4">
                <span aria-hidden className="absolute -end-8 -top-8 h-24 w-24 rounded-lg bg-yellow/0 transition-all duration-500 group-hover:scale-150 group-hover:bg-yellow/20" />
                <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-yellow text-ink transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110 sm:h-10 sm:w-10"><Icon className="h-4 w-4 sm:h-5 sm:w-5" /></span>
                <p className="relative mt-2 text-[13px] font-semibold leading-tight sm:mt-4 sm:text-sm">{name}</p>
                <p className="relative mt-1 hidden text-xs leading-5 text-white/70 sm:block">{line}</p>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}