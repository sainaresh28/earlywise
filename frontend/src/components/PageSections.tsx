import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AnimatePresence, animate, motion, transform, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { ChevronsDown, ChevronsLeftRight, ShieldCheck } from 'lucide-react';
import { content } from '@/config';
import { Badge } from '@/components/ui';
import { FeatureDemo, SCENARIOS, Verdict } from '@/components/PageInteractive';
import { CountScrub, Rise, ScrollStage, clamp01, useIsLg, useStep } from '@/components/scrollkit';

const EASE = [0.22, 1, 0.36, 1] as const;

/* ═════════════ PROBLEM: a case file that goes cold as you scroll ═════════════ */
const CHAPTERS = [
  { n: '01', label: 'Result issued', title: 'Amina’s result comes back abnormal.', text: 'Nobody is clearly responsible for the next step. The result is information, not yet care.', day: 0,
    rows: [['Owner', 'Not assigned', 1], ['Clock', 'No clock running', 1], ['Evidence', 'None yet', 0], ['Patient', 'Told to expect a call', 0]] },
  { n: '02', label: 'Referral disappears', title: 'A referral is made. Then it leaves the clinic.', text: 'It leaves the clinic, but no one can verify that an appointment was made or accepted.', day: 6,
    rows: [['Owner', 'Unclear: clinic or hospital?', 1], ['Clock', 'No clock running', 1], ['Evidence', 'Sent, never confirmed', 1], ['Patient', 'Waiting', 0]] },
  { n: '03', label: 'Silence goes unexplained', title: 'Amina goes quiet.', text: 'No one asks why. The system records an absence, not the reason behind it.', day: 21,
    rows: [['Owner', 'Nobody', 1], ['Clock', 'Nothing to breach', 1], ['Evidence', 'No reason recorded', 1], ['Patient', 'Gone quiet', 1]] },
] as const;

function CaseCard({ a, day, live, compact = false }: { a: number; day: number; live: boolean; compact?: boolean }) {
  const reduce = useReducedMotion(); const c = CHAPTERS[a]!;
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-line bg-mist px-4 py-3 text-xs sm:px-5"><span className="font-bold">Case file · Amina Khan</span><span className="text-muted">synthetic</span></div>
      <div className={compact ? 'p-3.5' : 'p-4 sm:p-7'}>
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-xs text-muted">Days since the result</p><p className={`font-display ${compact ? 'text-5xl' : 'text-6xl sm:text-7xl'} font-bold leading-none tracking-[-0.05em] tabular-nums transition-colors duration-200 ${a === 2 ? 'text-coral' : 'text-night'}`}>{day}</p></div>
          <Badge tone={a === 2 ? 'coral' : a === 1 ? 'dark' : 'blue'}>{c.label}</Badge>
        </div>
        <ul className={`${compact ? 'mt-3' : 'mt-6'} divide-y divide-line`}>
          {c.rows.map(([k, v, bad]) => (
            <li key={k} className={`flex items-center justify-between gap-4 text-sm ${compact ? 'py-1.5 text-[13px]' : 'py-3'}`}><span className="text-muted">{k}</span>
              <AnimatePresence mode="wait" initial={false}><motion.span key={`${a}-${k}`} initial={reduce || !live ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className={`flex items-center gap-2 text-end font-semibold ${bad ? 'text-coral' : ''}`}><span className={`h-2 w-2 shrink-0 rounded-full ${bad ? 'bg-coral' : 'bg-line'}`} />{v}</motion.span></AnimatePresence>
            </li>))}
        </ul>
        <div className={`${compact ? 'mt-3' : 'mt-5'} flex gap-1.5`} aria-hidden>{CHAPTERS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${i <= a ? (i === 2 ? 'bg-coral' : 'bg-night') : 'bg-line'}`} />)}</div>
      </div>
    </div>
  );
}

export function ScrollStory() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start 62%', 'end 62%'] as never });
  const [a, setA] = useState(0); const [day, setDay] = useState(0);
  const upd = (v: number) => { setA(v < 0.34 ? 0 : v < 0.67 ? 1 : 2); setDay(Math.round(transform(v, [0.08, 0.45, 0.9], [0, 6, 21]))); };
  useMotionValueEvent(p, 'change', upd);
  useEffect(() => { upd(p.get()); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return (
    <div ref={ref} className="grid gap-0 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
      <div className="hidden lg:block"><div className="sticky top-28"><CaseCard a={a} day={day} live /></div></div>
      <div className="sticky top-[4.5rem] z-10 -mx-4 bg-white px-4 pb-3 pt-1 shadow-[0_14px_14px_-8px_#fff] sm:-mx-6 sm:px-6 lg:hidden"><CaseCard a={a} day={day} live compact /></div>
      <div>
        {CHAPTERS.map((ch, i) => (
          <section key={ch.n} className="flex min-h-[64svh] flex-col justify-start border-t border-line py-8 lg:min-h-[78vh] lg:justify-center lg:py-10">
            <Rise from={36}>
              <div className={`transition-opacity duration-200 ${a === i ? 'opacity-100' : 'opacity-35'}`}>
                <p className="font-display text-sm font-bold tracking-[0.2em] text-coral">{ch.n} · {ch.label.toUpperCase()}</p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl lg:mt-4">{ch.title}</h2>
                <p className="mt-4 max-w-md text-base leading-7 text-muted sm:text-lg sm:leading-8 lg:mt-5">{ch.text}</p>
              </div>
            </Rise>
          </section>))}
      </div>
    </div>
  );
}

/* ═════════════ HOW IT WORKS: ride the care loop as you scroll ═════════════ */
const P: [number, number][] = [[80, 90], [248, 90], [416, 90], [584, 90], [752, 90], [920, 90], [920, 250], [752, 250], [584, 250], [416, 250], [248, 250]];
const ROUTE = 'M80,90 H920 C1010,90 1010,250 920,250 H248';
const FORK = [110, 285, 460, 635, 810];
const CLOSURES = ['Care received', 'Informed decline', 'Clinically superseded', 'Transferred out', 'Unreachable, escalated'];

export function MetroMap() {
  return <ScrollStage vh={440}>{(p, goTo) => <MetroBody p={p} goTo={goTo} />}</ScrollStage>;
}

function MetroBody({ p, goTo }: { p: MotionValue<number>; goTo: (f: number) => void }) {
  const lg = useIsLg();
  return lg ? <MetroDesktop p={p} goTo={goTo} /> : <MetroMobile p={p} goTo={goTo} />;
}

function MetroDesktop({ p, goTo }: { p: MotionValue<number>; goTo: (f: number) => void }) {
  const stages = content.stages; const n = Math.min(stages.length, P.length);
  const base = useRef<SVGPathElement>(null); const [fr, setFr] = useState<number[]>([]); const [i, setI] = useState(0);
  const q = useTransform(p, [0.04, 0.9], [0, 1], { clamp: true });
  useLayoutEffect(() => {
    const el = base.current; if (!el) return; const total = el.getTotalLength();
    setFr(P.slice(0, n).map(([x, y]) => { let best = 0; let bd = Infinity; for (let l = 0; l <= total; l += 3) { const pt = el.getPointAtLength(l); const d = (pt.x - x) ** 2 + (pt.y - y) ** 2; if (d < bd) { bd = d; best = l; } } return best / total; }));
  }, [n]);
  const tx = useTransform(q, (v) => { const el = base.current; return el ? el.getPointAtLength(v * el.getTotalLength()).x : P[0]![0]; });
  const ty = useTransform(q, (v) => { const el = base.current; return el ? el.getPointAtLength(v * el.getTotalLength()).y : P[0]![1]; });
  const forkOp = useTransform(q, [0.92, 1], [0, 1]);
  const upd = (v: number) => { let k = 0; fr.forEach((f, j) => { if (v >= f - 0.004) k = j; }); setI(k); };
  useMotionValueEvent(q, 'change', upd);
  useEffect(() => { upd(q.get()); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [fr]);
  const s = stages[i]!; const last = i === n - 1;
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
      <div className="px-4 pt-5 sm:px-6">
        <svg viewBox="0 0 1000 395" preserveAspectRatio="xMidYMid meet" className="mx-auto h-auto max-h-[44svh] w-full" role="group" aria-label="Care loop map">
          <path ref={base} d={ROUTE} fill="none" stroke="#D9E7ED" strokeWidth="6" strokeLinecap="round" />
          <motion.path d={ROUTE} fill="none" stroke="#0A2A43" strokeWidth="6" strokeLinecap="round" style={{ pathLength: q }} />
          <motion.g style={{ opacity: forkOp }}>{FORK.map((cx) => <path key={cx} d={`M248,250 C248,300 ${cx},292 ${cx},338`} fill="none" stroke="#4FB3D4" strokeWidth="3" strokeDasharray="5 6" />)}</motion.g>
          {CLOSURES.map((c, k) => <g key={c}><rect x={FORK[k]! - 80} y="338" width="160" height="38" rx="10" fill={last ? '#8FD3EA' : '#F3F7FA'} style={{ transition: 'fill .2s' }} /><text x={FORK[k]} y="361" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B2233">{c}</text></g>)}
          {P.slice(0, n).map(([x, y], k) => {
            const done = k < i; const cur = k === i; const above = k !== 6;
            return (
              <g key={stages[k]!.key} onClick={() => goTo(0.04 + 0.86 * (fr[k] ?? k / n))} tabIndex={0} role="button" aria-label={`Stage ${k + 1}: ${stages[k]!.label}`} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(0.04 + 0.86 * (fr[k] ?? k / n)); } }} className="cursor-pointer outline-none">
                <circle cx={x} cy={y} r="22" fill="transparent" />
                <circle cx={x} cy={y} r="15" strokeWidth="3" fill={done ? '#0A2A43' : cur ? '#8FD3EA' : '#FFFFFF'} stroke={done || cur ? '#0A2A43' : '#C3DAE5'} style={{ transition: 'fill .15s, stroke .15s' }} />
                <text x={x} y={y + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={done ? '#8FD3EA' : '#0B2233'}>{k + 1}</text>
                <text x={x} y={above ? y - 30 : y + 42} textAnchor="middle" fontSize="12.5" fontWeight={cur ? 800 : 600} fill={cur ? '#0B2233' : '#5E7685'}>{stages[k]!.label}</text>
              </g>);
          })}
          <motion.circle r="25" fill="none" stroke="#4FB3D4" strokeWidth="4" cx={tx} cy={ty} />
        </svg>
      </div>
      <div className="m-3 mt-2 rounded-2xl bg-night p-5 text-white sm:m-6 sm:mt-2 sm:p-7">
        <div className="grid items-center gap-6 md:grid-cols-[1.2fr_1fr_1fr]">
          <div><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-yellow">Now at stop {i + 1} of {n}</p><p className="mt-2 font-display text-3xl font-bold tracking-[-0.03em]">{s.label}</p></div>
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-white/55">Owner</p><p className="mt-1 text-lg font-semibold">{s.owner}</p></div>
          <div><p className="text-[11px] font-bold uppercase tracking-wider text-white/55">Clock measures</p><p className="mt-1 text-lg font-semibold">{s.clock}</p></div>
        </div>
        <p className="mt-4 flex items-center justify-between gap-4 border-t border-white/15 pt-3 text-sm text-white/70"><span>{last ? 'Terminus. Every case ends at one of five closure types, each needing evidence and a human sign-off.' : 'Done means the handoff is visible, evidence is attached, and the next human owner is known.'}</span><span className="hidden shrink-0 items-center gap-1.5 text-xs font-semibold text-yellow xl:flex"><ChevronsDown className="h-4 w-4" />Scroll to travel · click a stop to jump</span></p>
      </div>
    </div>
  );
}

function MetroMobile({ p, goTo }: { p: MotionValue<number>; goTo: (f: number) => void }) {
  const reduce = useReducedMotion(); const stages = content.stages; const n = stages.length;
  const q = useTransform(p, [0.04, 0.9], [0, 1], { clamp: true });
  const calc = (v: number) => (reduce ? n - 1 : Math.min(n - 1, Math.floor(clamp01(v) * n)));
  const [i, setI] = useState(() => calc(q.get()));
  useMotionValueEvent(q, 'change', (v) => setI(calc(v)));
  useEffect(() => { const id = requestAnimationFrame(() => setI(calc(q.get()))); return () => cancelAnimationFrame(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const s = stages[i]!; const last = i === n - 1; const jump = (k: number) => goTo(0.04 + 0.86 * ((k + 0.5) / n));
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
      <div className="flex min-h-0 flex-1 px-4 py-3">
        <ol className="relative flex w-full flex-col">
          <span aria-hidden className="absolute start-[calc(0.8rem-2px)] w-1 rounded-full bg-line" style={{ top: `${50 / n}%`, bottom: `${50 / n}%` }} />
          <span aria-hidden className="absolute start-[calc(0.8rem-2px)] w-1 origin-top rounded-full bg-night transition-transform duration-200" style={{ top: `${50 / n}%`, bottom: `${50 / n}%`, transform: `scaleY(${n > 1 ? i / (n - 1) : 1})` }} />
          {stages.map((st, k) => { const done = k < i; const cur = k === i;
            return (
              <li key={st.key} className="flex min-h-[1.9rem] flex-1"><button type="button" onClick={() => jump(k)} aria-label={`Stage ${k + 1}: ${st.label}`} aria-current={cur ? 'step' : undefined} className="flex w-full items-center gap-3.5 text-start outline-none">
                <span className={`relative z-10 flex h-[1.6rem] w-[1.6rem] shrink-0 items-center justify-center rounded-full border-[2.5px] text-[11px] font-extrabold transition-colors duration-150 ${done ? 'border-night bg-night text-yellow' : cur ? 'scale-110 border-night bg-yellow text-ink' : 'border-line bg-white text-muted'}`}>{k + 1}</span>
                <span className={`truncate text-[15px] transition-colors duration-150 ${cur ? 'font-extrabold text-ink' : done ? 'font-semibold text-ink' : 'font-medium text-muted'}`}>{st.label}</span>
              </button></li>); })}
        </ol>
      </div>
      <div className="m-2.5 mt-0 shrink-0 rounded-2xl bg-night p-4 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-yellow">Now at stop {i + 1} of {n}</p>
        <p className="mt-1 font-display text-2xl font-bold leading-tight tracking-[-0.03em]">{s.label}</p>
        <div className="mt-2.5 grid grid-cols-2 gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-white/55">Owner</p><p className="mt-0.5 text-sm font-semibold leading-snug">{s.owner}</p></div>
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-white/55">Clock measures</p><p className="mt-0.5 text-sm font-semibold leading-snug">{s.clock}</p></div>
        </div>
        {last
          ? <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/15 pt-3">{CLOSURES.map((c) => <span key={c} className="rounded-full bg-yellow px-2.5 py-1 text-[10px] font-bold text-ink">{c}</span>)}</div>
          : <p className="mt-3 flex items-center justify-between gap-3 border-t border-white/15 pt-2.5 text-xs text-white/70"><span>Done means the handoff is visible, evidence is attached, and the next owner is known.</span><span className="flex shrink-0 items-center gap-1 font-semibold text-yellow"><ChevronsDown className="h-4 w-4" />Scroll</span></p>}
      </div>
    </div>
  );
}

/* ═════════════ FEATURES ═════════════ */
const FACTS: [string, string][] = [['11', 'stages, each with a named owner'], ['5', 'closure types, each needing evidence'], ['9', 'stall reasons a patient can tap'], ['1', 'decision-maker on every message: a person']];

export function BentoFeatures() {
  const caps = content.capabilities;
  const tone = ['bg-white border border-line text-ink', 'bg-night text-white', 'bg-yellow text-ink'];
  const span = ['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-12'];
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {caps.map((c, k) => (
        <Rise key={c.title} className={span[k % 3]}>
          <div className={`grid h-full gap-6 rounded-3xl p-5 shadow-soft sm:p-9 ${k === 2 ? 'lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12' : ''} ${tone[k % 3]}`}>
            <div className="min-w-0">
              <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-bold ${k === 1 ? 'bg-yellow text-ink' : 'bg-night text-white'}`}>{c.eyebrow}</span>
              <h2 className="mt-6 font-display text-3xl font-bold leading-[1.04] tracking-[-0.035em] sm:text-5xl">{c.title}</h2>
              <p className="mt-4 max-w-md text-base leading-7 opacity-80">{c.description}</p>
              <div className="mt-6 flex flex-wrap gap-2">{c.outcomes.map((o) => <span key={o} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${k === 1 ? 'bg-white/12 text-white' : 'bg-black/[0.06]'}`}>{o}</span>)}</div>
            </div>
            <div className={`min-w-0 ${k === 2 ? '' : 'self-end'}`}><FeatureDemo index={k} /></div>
          </div>
        </Rise>))}
      {FACTS.map(([v, l]) => (
        <Rise key={l} className="lg:col-span-3" from={36}>
          <div className="h-full rounded-2xl border border-line bg-mist p-5 sm:p-6"><p className="font-display text-5xl font-bold tracking-[-0.05em] text-night sm:text-6xl"><CountScrub value={v} /></p><p className="mt-3 text-sm font-medium leading-6 text-muted">{l}</p></div>
        </Rise>))}
    </div>
  );
}

/* ═════════════ EVIDENCE: scroll to reveal what the system changes ═════════════ */
function DotField({ closed, tone }: { closed: number; tone: 'base' | 'sys' }) {
  return <div className="grid w-full grid-cols-[repeat(10,minmax(0,1fr))] gap-[0.45rem] sm:grid-cols-[repeat(20,minmax(0,1fr))] sm:gap-2.5" aria-hidden>{Array.from({ length: 100 }, (_, i) => { const on = (i * 37) % 100 < closed; return <span key={i} className={`aspect-square rounded-full ${on ? (tone === 'sys' ? 'bg-blue' : 'bg-night') : 'bg-coral/25'}`} />; })}</div>;
}

export function EvidenceStage({ baseline, system }: { baseline: number; system: number }) {
  const b = Math.round(baseline * 100); const s = Math.round(system * 100);
  return <ScrollStage vh={270}>{(p) => <Compare p={p} b={b} s={s} />}</ScrollStage>;
}

function Compare({ p, b, s }: { p: MotionValue<number>; b: number; s: number }) {
  const reduce = useReducedMotion(); const x = useMotionValue(reduce ? 100 : 0); const box = useRef<HTMLDivElement>(null); const drag = useRef(false); const tween = useRef<{ stop: () => void } | null>(null);
  const [live, setLive] = useState(reduce ? s : b);
  // scroll eases the slider toward its spot (no jumps); while a finger or mouse holds the handle, scroll leaves it alone
  const target = (v: number) => clamp01((v - 0.08) / 0.8) * 100;
  const fromScroll = (v: number) => { if (reduce || drag.current) return; tween.current?.stop(); tween.current = animate(x, target(v), { duration: 0.22, ease: 'easeOut' }); };
  useMotionValueEvent(p, 'change', fromScroll);
  useMotionValueEvent(x, 'change', (v) => setLive(Math.round(b + (s - b) * (v / 100))));
  useEffect(() => { if (!reduce) x.set(target(p.get())); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const clip = useTransform(x, (v) => `inset(0 ${100 - v}% 0 0)`); const left = useTransform(x, (v) => `${v}%`);
  const grab = (e: ReactPointerEvent) => { drag.current = true; tween.current?.stop(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); move(e.clientX); };
  const release = () => { drag.current = false; };
  const move = (cx: number) => { const r = box.current?.getBoundingClientRect(); if (r) x.set(Math.min(100, Math.max(0, ((cx - r.left) / r.width) * 100))); };
  const up = live >= (b + s) / 2;
  return (
    <div className="flex h-full flex-col justify-between gap-3 lg:block lg:h-auto">
      <div className="mb-1 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 lg:mb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Loop closure rate · simulated</p>
          <p className={`font-display text-[4.5rem] font-bold leading-none tracking-[-0.06em] tabular-nums transition-colors duration-150 sm:text-[6.5rem] ${up ? 'text-blue' : 'text-coral'}`}>{live}<span className="text-[0.5em]">%</span></p>
        </div>
        <div className="max-w-xs text-sm"><p className="font-bold">{live} of 100 synthetic patients reach a verified close</p><p className="mt-1 text-muted">{up ? 'With EARLYWISE: owner, clock and proof on every handoff.' : 'Baseline: results leave the clinic with no owner or clock.'}</p></div>
      </div>
      <div ref={box} role="slider" tabIndex={0} aria-label="Compare baseline and with-system" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x.get())} className="relative flex min-h-0 flex-1 touch-pan-y select-none items-center overflow-hidden lg:cursor-ew-resize rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-7 lg:block lg:flex-none"
        onPointerDown={(e) => { if (e.pointerType === 'mouse') grab(e); }}
        onPointerMove={(e) => { if (drag.current) move(e.clientX); }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') x.set(Math.max(0, x.get() - 5)); if (e.key === 'ArrowRight') x.set(Math.min(100, x.get() + 5)); }}>
        <DotField closed={b} tone="base" />
        <motion.div style={{ clipPath: clip }} className="absolute inset-0 flex items-center bg-white p-4 sm:p-7 lg:block"><DotField closed={s} tone="sys" /></motion.div>
        <motion.div aria-hidden style={{ left }} className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-night" />
        <motion.div style={{ left }} className="absolute top-1/2 z-10 flex h-24 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center" onPointerDown={grab} onPointerMove={(e) => { if (drag.current) move(e.clientX); }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
          <span className="pointer-events-none flex h-10 w-10 items-center justify-center rounded-full bg-yellow text-ink shadow-lift ring-4 ring-white"><ChevronsLeftRight className="h-5 w-5" /></span>
        </motion.div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted lg:mt-3">
        <span className="flex items-center gap-4"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-night" />baseline close</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue" />with system</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-coral/30" />lost along the way</span></span>
        <span className="flex items-center gap-1.5 font-semibold text-night"><ChevronsDown className="h-4 w-4" />Scroll to reveal · or drag the handle</span>
      </div>
    </div>
  );
}

/* ═════════════ GOVERNANCE: boundaries, tested as you scroll ═════════════ */
type Principle = { title: string; text: string; Icon: LucideIcon };

function Wheel({ items, active, onPick, compact = false }: { items: Principle[]; active: number; onPick: (i: number) => void; compact?: boolean }) {
  const n = items.length; const R = 36;
  const pos = (k: number) => { const a = ((-90 + (k * 360) / n) * Math.PI) / 180; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)] as const; };
  return (
    <div className={`relative mx-auto aspect-square w-full ${compact ? 'max-w-[min(17rem,30svh)]' : 'max-w-[min(26rem,50svh)] lg:max-w-[min(28rem,56svh)]'}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="50" cy="50" r={R} fill="none" stroke="#D9E7ED" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
        {items.map((_, k) => { const [px, py] = pos(k); return <line key={k} x1="50" y1="50" x2={px} y2={py} stroke={k === active ? '#0A2A43' : '#D9E7ED'} strokeWidth={k === active ? 1.2 : 0.5} style={{ transition: 'stroke .15s, stroke-width .15s' }} />; })}
      </svg>
      <div className="absolute left-1/2 top-1/2 flex aspect-square w-[27%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-night text-center text-yellow"><ShieldCheck className="h-[38%] w-[38%]" /><span className="mt-1 text-[9px] font-bold leading-tight text-white sm:text-[11px]">A person<br />decides</span></div>
      {items.map((it, k) => { const [px, py] = pos(k); const on = k === active; return (
        <button key={it.title} type="button" onClick={() => onPick(k)} aria-pressed={on} aria-label={it.title} style={{ left: `${px}%`, top: `${py}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 outline-none">
          <motion.span animate={{ scale: on ? 1.18 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }} className={`flex ${compact ? 'h-9 w-9' : 'h-11 w-11 sm:h-14 sm:w-14'} items-center justify-center rounded-full border-2 transition-colors ${on ? 'border-night bg-yellow text-ink' : 'border-line bg-white text-night hover:bg-lavender'}`}><it.Icon className="h-5 w-5" /></motion.span>
          <span className={`${compact ? 'hidden ' : ''}absolute left-1/2 top-full mt-1 w-24 -translate-x-1/2 text-center text-[10px] font-semibold leading-tight sm:text-xs ${on ? 'text-ink' : 'text-muted'}`}>{it.title}</span>
        </button>); })}
    </div>
  );
}

function PrincipleCard({ items, active, related, compact = false }: { items: Principle[]; active: number; related?: boolean; compact?: boolean }) {
  const reduce = useReducedMotion(); const cur = items[active]!; const rel = related ? SCENARIOS.filter((c) => c.p === active) : [];
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={active} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15, ease: EASE }}>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Boundary {active + 1} of {items.length}</p>
        <h3 className={`mt-1.5 font-display font-bold tracking-[-0.035em] ${compact ? 'text-2xl' : 'text-3xl sm:text-4xl'}`}>{cur.title}</h3>
        <p className={`max-w-md text-muted ${compact ? 'mt-1.5 line-clamp-2 text-[13px] leading-5' : 'mt-3 text-base leading-7'}`}>{cur.text}</p>
        {rel.length > 0 && <ul className="mt-4 space-y-2">{rel.map((c) => <li key={c.text} className="flex items-start gap-3 rounded-lg bg-mist p-3 text-sm"><span className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${c.ok ? 'bg-yellow text-ink' : 'bg-coral text-white'}`}>{c.ok ? 'ALLOWED' : 'BLOCKED'}</span>{c.text}</li>)}</ul>}
      </motion.div>
    </AnimatePresence>
  );
}

export function GovernanceStage({ items }: { items: Principle[] }) {
  return <ScrollStage vh={460}>{(p, goTo) => <GovPinned p={p} goTo={goTo} items={items} />}</ScrollStage>;
}

function GovPinned({ p, goTo, items }: { p: MotionValue<number>; goTo: (f: number) => void; items: Principle[] }) {
  const lg = useIsLg(); const N = SCENARIOS.length; const k = useStep(p, N - 1); const s = SCENARIOS[k]!; const active = s.p;
  return (
    <div className="grid h-full content-evenly items-center gap-3 rounded-3xl border border-line bg-white p-3 shadow-soft sm:p-5 lg:h-auto lg:content-normal lg:grid-cols-[1fr_1.05fr] lg:gap-10 lg:p-8 xl:gap-16 xl:p-10">
      <Wheel compact={!lg} items={items} active={active} onPick={(i) => { const j = SCENARIOS.findIndex((c) => c.p === i); if (j >= 0) goTo((j + 0.5) / N); }} />
      <div className="min-w-0">
        <PrincipleCard compact={!lg} items={items} active={active} />
        <div className="mt-3 rounded-2xl bg-night p-4 text-white lg:mt-6 lg:p-6">
          <div className="flex items-center justify-between"><p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Policy check · {k + 1} of {N}</p><span className="flex items-center gap-1 text-[11px] font-semibold text-yellow"><ChevronsDown className="h-3.5 w-3.5" />scroll</span></div>
          <p className="mt-1.5 min-h-[3rem] text-base font-semibold leading-snug lg:mt-2 lg:min-h-[3.5rem] lg:text-lg">“{s.text}”</p>
          <div className="mt-2 min-h-[5.6rem] lg:mt-4 lg:min-h-[5.5rem]"><Verdict k={k} compact={!lg} /></div>
        </div>
        <div className="mt-3 flex gap-1.5 lg:mt-4">{SCENARIOS.map((c, j) => <button key={c.text} type="button" onClick={() => goTo((j + 0.5) / N)} aria-label={`Scenario ${j + 1}`} className={`h-7 flex-1 rounded-md text-xs font-bold transition-colors lg:h-8 ${j === k ? (c.ok ? 'bg-yellow text-ink' : 'bg-coral text-white') : j < k ? 'bg-night/15 text-night' : 'bg-mist text-muted'}`}>{j + 1}</button>)}</div>
      </div>
    </div>
  );
}