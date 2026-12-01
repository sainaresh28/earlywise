import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BadgeCheck, Ban, Check, FileCheck2, Hand, Workflow, type LucideIcon } from 'lucide-react';

/* The right-hand side of each main page header on desktop: a small live "case file" that acts out the page's idea.
   Decorative only (hidden from screen readers, hidden below lg). Each one loops on a timer and stands still with reduced motion.
   All numbers shown are synthetic; the Evidence panel takes its two values from the page's own simulation run. */

const ease = [0.22, 1, 0.36, 1] as const;
export type AsideKind = 'problem' | 'how' | 'features' | 'evidence' | 'governance';

/** 0..n-1, advancing every `ms`. With reduced motion it rests on the last step. */
function useTick(n: number, ms: number) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(reduce ? n - 1 : 0);
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % n), ms);
    return () => window.clearInterval(id);
  }, [n, ms, reduce]);
  return i;
}

function Panel({ label, no, foot = 'Synthetic example · no real patient data', children }: { label: string; no: string; foot?: string; children: ReactNode }) {
  return (
    <div className="relative">
      <span aria-hidden className="absolute inset-0 translate-x-4 translate-y-4 rounded-[1.75rem] bg-yellow" />
      <motion.div initial={{ opacity: 0, y: 24, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.7, delay: 0.25, ease }} className="relative overflow-hidden rounded-[1.75rem] bg-night p-6 text-white shadow-lift xl:p-8">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
          <span className="flex items-center gap-2"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow opacity-70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-yellow" /></span>{label}</span>
          <span className="font-display text-sm text-yellow">{no}</span>
        </div>
        <div className="mt-6">{children}</div>
        <p className="mt-6 border-t border-white/10 pt-3 text-[11px] text-white/45">{foot}</p>
      </motion.div>
    </div>
  );
}

/** 01: a result that nobody owns, with the silent days counting up. */
function ProblemPanel() {
  const d = useTick(19, 450);
  const rows: { Icon: LucideIcon; k: string; v: string; ok: boolean }[] = [
    { Icon: Check, k: 'Result issued', v: 'Day 0', ok: true },
    { Icon: Ban, k: 'Owner', v: 'Unassigned', ok: false },
    { Icon: FileCheck2, k: 'Proof of follow-up', v: 'None attached', ok: false },
  ];
  return (
    <Panel label="Follow-up · synthetic case" no="01">
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-xs text-white/60">Days since the result</p><p className="font-display text-7xl font-extrabold leading-none tracking-[-0.05em] tabular-nums">{d}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${d >= 12 ? 'bg-coral text-white' : 'bg-white/15 text-white'}`}>{d >= 12 ? 'Gone silent' : 'Waiting'}</span>
      </div>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full w-full origin-left rounded-full bg-coral transition-transform duration-300" style={{ transform: `scaleX(${d / 18})` }} /></div>
      <ul className="mt-6 space-y-2.5">{rows.map((r) => (
        <li key={r.k} className="flex items-center gap-3 rounded-xl bg-white/5 px-3.5 py-3 text-sm">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${r.ok ? 'bg-yellow text-ink' : 'bg-coral/90 text-white'}`}><r.Icon className="h-3.5 w-3.5" strokeWidth={3} /></span>
          <span className="flex-1 text-white/80">{r.k}</span><span className={`font-semibold ${r.ok ? 'text-white' : 'text-coral'}`}>{r.v}</span>
        </li>))}</ul>
    </Panel>
  );
}

const STOPS = ['Result found', 'Owner named', 'Clock started', 'Next step taken', 'Closed with proof'];

/** 02: the care loop, one stop lighting up at a time. */
function HowPanel() {
  const i = useTick(STOPS.length, 1400);
  const r = 38; const circ = 2 * Math.PI * r;
  return (
    <Panel label="The care loop" no="02">
      <div className="relative mx-auto aspect-square w-full max-w-[17rem]">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="2" />
          <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" className="text-yellow transition-[stroke-dashoffset] duration-700 ease-out" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - (i + 1) / STOPS.length)} />
        </svg>
        {STOPS.map((s, k) => { const a = (-90 + k * 72) * (Math.PI / 180); return (
          <span key={s} style={{ left: `${50 + r * Math.cos(a)}%`, top: `${50 + r * Math.sin(a)}%` }} className={`absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display text-xs font-bold transition-all duration-500 ${k <= i ? 'bg-yellow text-ink' : 'bg-night text-white/50 ring-1 ring-white/25'} ${k === i ? 'scale-125' : ''}`}>{k + 1}</span>); })}
        <div className="absolute inset-0 grid place-items-center px-14 text-center"><div><p className="font-display text-xl font-bold leading-tight">{STOPS[i]}</p><p className="mt-1 text-[11px] text-white/60">Stop {i + 1} of {STOPS.length}</p></div></div>
      </div>
    </Panel>
  );
}

/** 03: the agent drafts, a person approves, closure is verified. */
function FeaturesPanel() {
  const i = useTick(4, 1500);
  const rows: { Icon: LucideIcon; k: string; d: string }[] = [
    { Icon: Workflow, k: 'Agent drafts', d: 'Ask a supervisor to assign an owner' },
    { Icon: Hand, k: 'Person approves', d: 'Patient-facing steps always wait for a person' },
    { Icon: BadgeCheck, k: 'Closure verified', d: 'Evidence attached, one signed audit event' },
  ];
  return (
    <Panel label="Agent desk · suggestion" no="03">
      <ul className="space-y-3">{rows.map((r, j) => { const on = i >= j; return (
        <motion.li key={r.k} animate={{ opacity: on ? 1 : 0.35, x: on ? 0 : 8 }} transition={{ duration: 0.45, ease }} className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-white/5 p-4">
          <span aria-hidden className={`absolute inset-y-0 start-0 w-1 transition-colors duration-500 ${on ? 'bg-yellow' : 'bg-transparent'}`} />
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors duration-500 ${on ? 'bg-yellow text-ink' : 'bg-white/10 text-white/60'}`}><r.Icon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{r.k}</span><span className="block text-xs leading-5 text-white/65">{r.d}</span></span>
          {j === 1 && <span className={`rounded-full px-3 py-1 text-xs font-bold transition-colors duration-500 ${i >= 1 ? 'bg-yellow text-ink' : 'bg-white/15 text-white'}`}>{i >= 1 ? 'Approved' : 'Approve'}</span>}
        </motion.li>); })}</ul>
    </Panel>
  );
}

/** 04: the same 100 patients, baseline then with the system. Values come from the page's own simulation. */
function EvidencePanel({ values }: { values?: [number, number] | null }) {
  const mode = useTick(2, 2600);
  const v = values ? values[mode] : 0; const lit = Math.round(v * 100);
  return (
    <Panel label="Same 100 patients" no="04" foot="Simulated cohort · every assumption is editable">
      <div className="flex items-end justify-between gap-4">
        <div><p className="text-xs text-white/60">Loop closure rate · {mode === 0 ? 'baseline' : 'with the system'}</p><p className="font-display text-7xl font-extrabold leading-none tracking-[-0.05em] tabular-nums">{values ? `${lit}%` : '—'}</p></div>
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-yellow">simulated</span>
      </div>
      <div className="mt-6 grid grid-cols-10 gap-2">{Array.from({ length: 100 }, (_, k) => (
        <span key={k} style={{ transitionDelay: `${k * 6}ms` }} className={`aspect-square rounded-full transition-colors duration-500 ${k < lit ? (mode === 0 ? 'bg-coral' : 'bg-yellow') : 'bg-white/15'}`} />))}</div>
    </Panel>
  );
}

const BOUNDS = ['Consent', 'Minimal data', 'Oversight', 'Blameless', 'Prohibited uses', 'Safety line'];
const REQS: { q: string; out: string; why: string; Icon: LucideIcon; lights: number[]; tone: string }[] = [
  { q: 'Rank clinicians by speed', out: 'Blocked', why: 'A prohibited use', Icon: Ban, lights: [3, 4], tone: 'bg-coral text-white' },
  { q: 'Message a patient', out: 'Held for a person', why: 'Needs consent and approval', Icon: Hand, lights: [0, 2, 5], tone: 'bg-yellow text-ink' },
  { q: 'Nudge a case owner', out: 'Allowed', why: 'Internal, minimal, audited', Icon: Check, lights: [1, 2], tone: 'bg-white text-ink' },
];

/** 05: requests tested against the boundaries. */
function GovernancePanel() {
  const i = useTick(REQS.length, 2400);
  const cur = REQS[i]!;
  return (
    <Panel label="Boundary check" no="05">
      <ul className="space-y-2.5">{REQS.map((r, j) => (
        <motion.li key={r.q} animate={{ opacity: j === i ? 1 : 0.38 }} transition={{ duration: 0.4 }} className="flex items-center gap-3 rounded-xl bg-white/5 px-3.5 py-3">
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{r.q}</span><span className={`block overflow-hidden text-xs text-white/65 transition-all duration-500 ${j === i ? 'mt-0.5 max-h-6 opacity-100' : 'max-h-0 opacity-0'}`}>{r.why}</span></span>
          <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition-opacity duration-500 ${r.tone} ${j === i ? 'opacity-100' : 'opacity-0'}`}><r.Icon className="h-3 w-3" strokeWidth={3} />{r.out}</span>
        </motion.li>))}</ul>
      <div className="mt-5 flex flex-wrap gap-2">{BOUNDS.map((b, k) => (
        <span key={b} className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-500 ${cur.lights.includes(k) ? 'bg-yellow text-ink' : 'bg-white/10 text-white/50'}`}>{b}</span>))}</div>
    </Panel>
  );
}

export function HeaderAside({ kind, values }: { kind: AsideKind; values?: [number, number] | null }) {
  return (
    <aside aria-hidden className="relative hidden min-w-0 lg:block xl:ps-4">
      {kind === 'problem' && <ProblemPanel />}
      {kind === 'how' && <HowPanel />}
      {kind === 'features' && <FeaturesPanel />}
      {kind === 'evidence' && <EvidencePanel values={values} />}
      {kind === 'governance' && <GovernancePanel />}
    </aside>
  );
}
