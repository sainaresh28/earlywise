import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Check, Clock3, UserRound } from 'lucide-react';
import { content } from '@/config';
import { useIsLg } from '@/components/scrollkit';

/* "Follow one result": on desktop the card stays pinned while you scroll and the case moves through every stage;
   on phones the same card steps along on its own while it is on screen. It plays in both scroll directions. */

const LINES: Record<string, { from: string; text: string }> = {
  RESULT_ISSUED: { from: 'Laboratory', text: 'Result issued. The loop opens and a clock starts.' },
  PATIENT_NOTIFIED: { from: 'System', text: 'A secure link was sent to the patient.' },
  PATIENT_ACKNOWLEDGED: { from: 'Patient', text: 'Opened the link and answered the teach-back question.' },
  CLINICIAN_REVIEWED: { from: 'Clinician', text: 'Reviewed the result and chose the next step.' },
  CONFIRMATORY_TESTING: { from: 'Coordinator', text: 'Confirmatory test arranged and tracked.' },
  REFERRAL_MADE: { from: 'Clinician', text: 'Referral sent with the result attached.' },
  REFERRAL_ACCEPTED: { from: 'Coordinator', text: 'Receiving clinic accepted. Their clock starts.' },
  APPOINTMENT_BOOKED: { from: 'Navigator', text: 'Booked a time that works for the patient.' },
  APPOINTMENT_ATTENDED: { from: 'Navigator', text: 'Attendance recorded. No one was left guessing.' },
  CARE_STARTED: { from: 'Clinician', text: 'Care has started. Evidence attached.' },
  CLOSED: { from: 'Quality lead', text: 'Human sign-off. Verified closure, with a receipt.' },
};

export function CaseJourney() {
  const stages = content.stages;
  const n = stages.length;
  const last = n - 1;
  const isLg = useIsLg();
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // desktop: scroll position drives the stage
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  useMotionValueEvent(p, 'change', (v) => { if (isLg) setActive(Math.min(last, Math.max(0, Math.floor(v * n * 0.999)))); });
  const tilt = useTransform(p, [0, 1], [-7, 7]);

  // phones: step on a timer while visible, pause at the end, then start over
  const seen = useInView(ref, { amount: 0.35 });
  useEffect(() => {
    if (isLg || !seen) return;
    const id = setInterval(() => setActive((a) => (a >= last ? 0 : a + 1)), 2200);
    return () => clearInterval(id);
  }, [isLg, seen, last]);

  const s = stages[active];
  const line = LINES[s.key] ?? { from: s.owner, text: `${s.label} recorded with evidence.` };
  const done = active === last;
  const R = 54, C = 2 * Math.PI * R;
  const pctDone = Math.round((active / last) * 100);

  return (
    <section ref={ref} aria-label="Follow one result through every stage" className="px-3 py-5 sm:px-6 sm:py-8 lg:px-10" style={isLg ? { height: `${n * 38}vh` } : undefined}>
      <div className="mx-auto max-w-[96rem] lg:sticky lg:top-24">
        <div className="bg-violet-night relative grid gap-8 overflow-hidden rounded-2xl p-5 text-white sm:p-10 lg:min-h-[34rem] lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14 lg:p-14">
          <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-yellow/20 blur-3xl" />

          {/* left: story + stage rail */}
          <div className="relative">
            <p className="text-sm font-semibold text-yellow">Follow one result</p>
            <h2 className="mt-3 text-3xl font-light leading-[1.05] tracking-[-0.03em] sm:text-5xl">From result to <span className="font-bold">verified close.</span></h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/70">{isLg ? 'Keep scrolling. ' : ''}Every stage has one owner and one clock, and the case cannot skip ahead without proof.</p>
            <ol className="mt-6 grid max-w-md gap-1.5">
              {stages.map((st, i) => {
                const on = i === active, past = i < active;
                return (
                  <li key={st.key} className={`flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-300 ${on ? 'bg-white/15 font-semibold' : past ? 'text-white/80' : 'text-white/45'}`}>
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] transition-colors duration-300 ${on ? 'bg-yellow text-ink' : past ? 'bg-white/25 text-white' : 'ring-1 ring-inset ring-white/30'}`}>{past || (done && on) ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}</span>
                    {st.label}
                  </li>
                );
              })}
            </ol>
          </div>

          {/* right: the case card */}
          <div className="relative [perspective:1200px]">
            <motion.div style={isLg ? { rotateY: tilt } : undefined} className="rounded-2xl bg-white p-5 text-ink shadow-soft sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Case EW-2041 · simulated</p>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors duration-300 ${done ? 'bg-[#1FB58A] text-white' : 'bg-yellow text-ink'}`}>{done ? 'Verified' : 'On clock'}</span>
              </div>

              <div className="mt-5 flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0 sm:h-32 sm:w-32">
                  <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                    <circle cx="64" cy="64" r={R} fill="none" stroke="var(--slate, #EAF2F6)" strokeWidth="12" />
                    <circle cx="64" cy="64" r={R} fill="none" stroke={done ? '#1FB58A' : 'var(--blue, #1A6F8F)'} strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - active / last)} style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.22,1,.36,1), stroke .3s' }} />
                  </svg>
                  <div className="absolute inset-0 grid place-items-center text-center">
                    {done ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="grid h-14 w-14 place-items-center rounded-full bg-[#1FB58A] text-white"><Check className="h-7 w-7" strokeWidth={3} /></motion.span>
                      : <p className="font-display text-3xl font-semibold leading-none">{pctDone}<span className="text-base">%</span></p>}
                  </div>
                </div>
                <div className="min-w-0">
                  <AnimatePresence mode="wait">
                    <motion.div key={s.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28 }}>
                      <p className="text-[11px] font-semibold text-muted">Stage {active + 1} of {n}</p>
                      <p className="mt-0.5 font-display text-2xl font-bold leading-tight sm:text-3xl">{s.label}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-lavender px-2.5 py-1.5"><UserRound className="h-3.5 w-3.5" />{s.owner}</span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-mist px-2.5 py-1.5"><Clock3 className="h-3.5 w-3.5" />{s.clock}</span>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <div className="mt-6 min-h-[5.5rem] rounded-xl bg-mist p-4">
                <AnimatePresence mode="wait">
                  <motion.div key={s.key} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.28 }}>
                    <p className="text-[11px] font-semibold text-blue">{line.from}</p>
                    <p className="mt-1 text-sm leading-6">{line.text}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
