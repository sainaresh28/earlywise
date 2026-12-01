import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Ban, Check, CircleCheck, ShieldCheck, X } from 'lucide-react';
import { Badge } from '@/components/ui';
import { useScrub, useStep } from '@/components/scrollkit';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Steps 0..n driven purely by how far the block has scrolled up the screen. */
function useScrubSteps(n: number) {
  const { ref, p } = useScrub(['start 88%', 'center 52%']);
  return { ref, step: useStep(p, n) };
}

function Frame({ title, children, note = 'illustrative' }: { title: string; children: React.ReactNode; note?: string }) {
  return <div className="w-full max-w-sm"><div className="flex items-center justify-between border-b border-line pb-3 text-xs"><span className="font-semibold">{title}</span><span className="text-muted">{note}</span></div>{children}</div>;
}

function ClosureDemo() {
  const { ref, step } = useScrubSteps(4); const rows = ['Owner assigned', 'Evidence attached', 'Human sign-off'];
  return (
    <div ref={ref} className="flex w-full justify-center"><Frame title="Case EW-2001">
      <div className="mt-3 flex items-center justify-between"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-night text-[10px] font-bold text-yellow">NR</span><span className="text-xs">Nadia · Care coordinator</span></div><Badge tone="yellow">Clock 23h left</Badge></div>
      <ul className="mt-4 space-y-2.5">{rows.map((r, k) => (
        <li key={r} className="flex items-center gap-2.5 rounded-lg border border-line p-2.5 text-sm">
          <motion.span animate={{ backgroundColor: step > k ? '#8FD3EA' : '#EAF2F6', scale: step === k + 1 ? [1, 1.3, 1] : 1 }} transition={{ duration: 0.3 }} className="flex h-5 w-5 items-center justify-center rounded-md text-ink"><Check className={`h-3 w-3 transition-opacity ${step > k ? 'opacity-100' : 'opacity-0'}`} strokeWidth={3} /></motion.span>
          <span className={step > k ? 'font-semibold' : 'text-muted'}>{r}</span>
        </li>))}</ul>
      <div className="relative mt-4 h-11"><AnimatePresence>{step >= 4 && <motion.div initial={{ opacity: 0, scale: 1.7, rotate: -10 }} animate={{ opacity: 1, scale: 1, rotate: -4 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }} className="absolute start-0 top-0 inline-flex items-center gap-2 rounded-lg border-2 border-night px-3 py-2 text-xs font-extrabold tracking-wide text-night"><ShieldCheck className="h-4 w-4" />CLOSED · VERIFIED</motion.div>}</AnimatePresence></div>
    </Frame></div>
  );
}

const MSG = 'I could not get a ride to the clinic.';
function StallDemo() {
  const { ref, step } = useScrubSteps(9);
  const typed = MSG.slice(0, Math.ceil(MSG.length * Math.min(step, 6) / 6));
  return (
    <div ref={ref} className="flex w-full justify-center"><Frame title="Patient reply">
      <div className="mt-3 min-h-[2.75rem] rounded-2xl rounded-bl-sm bg-mist px-3.5 py-2.5 text-sm">{typed}{step < 6 && step > 0 && <span className="ew-blink">▍</span>}</div>
      <div className="mt-3 flex flex-wrap gap-1.5">{['Cost', 'Transport', 'Fear', 'Work hours'].map((r) => <motion.span key={r} animate={{ opacity: step >= 7 ? 1 : 0.25, scale: step >= 7 && r === 'Transport' ? 1.06 : 1 }} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${step >= 7 && r === 'Transport' ? 'bg-night text-white' : 'bg-lavender text-deep'}`}>{r}</motion.span>)}</div>
      <div className="mt-3 h-[5.4rem]"><AnimatePresence>{step >= 8 && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-line p-3">
        <p className="text-[11px] font-semibold text-muted">Proposed reply · a person decides</p>
        <p className="mt-1 text-sm">We can arrange transport. Would Thursday work?</p>
        <div className="mt-2 flex gap-1.5">{['Accept', 'Edit', 'Override'].map((b) => <motion.span key={b} animate={b === 'Accept' && step >= 9 ? { scale: [1, 0.92, 1], backgroundColor: '#8FD3EA' } : { scale: 1, backgroundColor: '#EAF2F6' }} className="rounded-md px-2.5 py-1 text-[11px] font-bold">{b}</motion.span>)}</div>
      </motion.div>}</AnimatePresence></div>
    </Frame></div>
  );
}

const HANDOFFS: [string, number][] = [['Result → Notified', 32], ['Notified → Acknowledged', 52], ['Referral → Accepted', 90], ['Accepted → Booked', 44], ['Booked → Attended', 62]];
function DelayDemo() {
  const { ref, step } = useScrubSteps(4);
  return (
    <div ref={ref} className="flex w-full justify-center"><Frame title="Handoff delays">
      <div className="mt-3 space-y-3">{HANDOFFS.map(([label, w], k) => { const slow = step >= 3 && w === 90; return (
        <div key={label}><div className="mb-1 flex justify-between text-[11px]"><span className={slow ? 'font-bold text-coral' : 'text-muted'}>{label}</span>{slow && <span className="font-bold text-coral">Slowest</span>}</div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate"><motion.div className="h-full rounded-full" initial={false} animate={{ width: step >= 1 ? `${w}%` : '0%', backgroundColor: slow ? '#F2544B' : '#A8D2E3' }} transition={{ duration: 0.6, delay: step >= 1 ? k * 0.05 : 0, ease: EASE }} /></div></div>); })}</div>
      <div className="mt-4 h-9"><AnimatePresence>{step >= 4 && <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-2 rounded-lg bg-night px-3 py-2 text-xs font-semibold text-white"><CircleCheck className="h-4 w-4 text-yellow" />Loop review opened for this handoff</motion.p>}</AnimatePresence></div>
    </Frame></div>
  );
}

export function FeatureDemo({ index }: { index: number }) {
  return <div className="flex min-h-72 items-center justify-center rounded-2xl bg-white p-5 text-ink sm:p-8">{index === 0 ? <ClosureDemo /> : index === 1 ? <StallDemo /> : <DelayDemo />}</div>;
}

export const SCENARIOS: { text: string; ok: boolean; why: string; p: number }[] = [
  { text: 'Suggest a reply to a stalled patient, for a coordinator to approve', ok: true, why: 'The agent proposes. A person accepts, edits or overrides before anything is sent.', p: 2 },
  { text: 'Ask the patient for consent before any follow-up', ok: true, why: 'Patients should understand what is asked, why, and how it supports follow-up.', p: 0 },
  { text: 'Send that reply automatically, with no person approving', ok: false, why: 'Automation proposes. Humans decide, sign, and can override.', p: 2 },
  { text: 'Collect extra personal data the care loop does not need', ok: false, why: 'Collect only what the care loop needs to move safely.', p: 1 },
  { text: 'Rank clinicians by how fast they close cases', ok: false, why: 'Learn by handoff and system condition, never by ranking individuals.', p: 3 },
  { text: 'Use case data for insurance or employment decisions', ok: false, why: 'Never use this system for employment, insurance or disciplinary decisions.', p: 4 },
  { text: 'Present a screening result as a diagnosis', ok: false, why: 'This is screening information, not a diagnosis.', p: 5 },
];

/** The verdict stamp and reason for one scenario. */
export function Verdict({ k, compact = false }: { k: number; compact?: boolean }) {
  const reduce = useReducedMotion(); const s = SCENARIOS[k]!;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={k} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }}>
        <motion.span initial={reduce ? false : { scale: 1.5, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -2, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }} className={`inline-flex items-center gap-2 rounded-lg px-3.5 ${compact ? 'py-1.5' : 'py-2'} text-sm font-extrabold tracking-wide ${s.ok ? 'bg-yellow text-ink' : 'bg-coral text-white'}`}>{s.ok ? <><Check className="h-4 w-4" strokeWidth={3} />ALLOWED</> : <><Ban className="h-4 w-4" />BLOCKED</>}</motion.span>
        <p className={`text-sm text-white/85 ${compact ? 'mt-2 leading-5' : 'mt-4 leading-6'}`}>{s.why}</p>
      </motion.div>
    </AnimatePresence>
  );
}

/** Tap-through version of the policy check, used where the page is not pinned (phones and tablets). */
export function PolicyTester({ onFocus }: { onFocus: (p: number) => void }) {
  const [sel, setSel] = useState(0); const [tested, setTested] = useState<Set<number>>(new Set([0])); const first = useRef(true);
  const pick = (k: number) => { first.current = false; setSel(k); setTested((s) => new Set(s).add(k)); onFocus(SCENARIOS[k]!.p); };
  const s = SCENARIOS[sel]!;
  return (
    <div className="grid gap-5 rounded-3xl border border-line bg-white p-4 shadow-soft sm:p-7 md:grid-cols-[1.1fr_1fr]">
      <div>
        <div className="mb-3 flex items-center justify-between"><p className="text-sm font-bold">Try to break the rules</p><span className="text-xs text-muted">{tested.size} of {SCENARIOS.length} tested</span></div>
        <ul className="space-y-2">{SCENARIOS.map((c, k) => (
          <li key={c.text}><button type="button" onClick={() => pick(k)} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-start text-sm transition-colors ${sel === k ? 'border-night bg-lavender font-semibold' : 'border-line hover:bg-mist'}`}>
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${!tested.has(k) ? 'bg-mist text-muted' : c.ok ? 'bg-yellow text-ink' : 'bg-coral text-white'}`}>{!tested.has(k) ? <span className="text-[10px] font-bold">{k + 1}</span> : c.ok ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}</span>{c.text}
          </button></li>))}</ul>
      </div>
      <div className="flex min-h-[15rem] flex-col rounded-2xl bg-night p-6 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Policy check</p>
        <p className="mt-2 text-base font-semibold leading-snug">“{s.text}”</p>
        <div className="mt-auto pt-6"><Verdict k={sel} /></div>
      </div>
    </div>
  );
}