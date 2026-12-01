import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { ChevronsDown } from 'lucide-react';

/* A scroll-driven image moment.
   The photo starts as a small tilted card, straightens and grows to fill the page, darkens, and a sentence lights up word by word
   while focus brackets close in and a scan line sweeps down the frame. Three captions switch on at the end.
   Because people tend to stop halfway through a pinned section, it also carries a scroll guide: a progress bar, a side rail with a
   moment counter and a cue pill that says how much is left, nudges harder if you stall, and turns into "Continue" at the end.
   Every visual is tied to scroll position and uses transform and opacity only, so it plays forwards and back and stays smooth on phones. */

const STEP0 = 0.6; // progress where the first caption lights
const GAP = 0.1; // progress between captions
const DONE = 0.93; // progress after which the moment counts as finished

function Word({ w, i, n, p }: { w: string; i: number; n: number; p: MotionValue<number> }) {
  const start = 0.18 + (i / n) * 0.34;
  const opacity = useTransform(p, [start, start + 0.07], [0.14, 1]);
  return <motion.span style={{ opacity }} className="me-[0.28em] inline-block">{w}</motion.span>;
}

function Step({ text, j, p, onGo }: { text: string; j: number; p: MotionValue<number>; onGo: () => void }) {
  const start = STEP0 + j * GAP;
  const opacity = useTransform(p, [start, start + 0.06], [0.3, 1]);
  const fill = useTransform(p, [start, start + 0.06], [0, 1]);
  return (
    <motion.li style={{ opacity }} className="min-w-0 flex-1">
      <button type="button" onClick={onGo} aria-label={`Jump to: ${text}`} className="block w-full text-start">
        <span className="block h-[3px] overflow-hidden rounded-full bg-white/25"><motion.span style={{ scaleX: fill, originX: 0 }} className="block h-full w-full bg-yellow" /></span>
        <span className="mt-2 block text-[11px] font-semibold leading-tight text-white sm:text-sm"><span className="me-1.5 text-yellow">0{j + 1}</span>{text}</span>
      </button>
    </motion.li>
  );
}

export function ImageCurtain({ src, alt, position = 'center', kicker, statement, steps }: { src: string; alt: string; position?: string; kicker: string; statement: string; steps: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const n = steps.length;

  const scale = useTransform(p, [0, 0.3], [0.62, 1]);
  const tilt = useTransform(p, [0, 0.3], [-2.5, 0]);
  const imgScale = useTransform(p, [0, 1], [1.25, 1.02]);
  const shade = useTransform(p, [0.1, 0.5], [0.05, 0.66]);
  const bracket = useTransform(p, [0, 0.35], [1.12, 1]);
  const bracketOp = useTransform(p, [0, 0.12, 0.9, 1], [0, 1, 1, 0.35]);
  const scanY = useTransform(p, [0, 1], ['-100%', '0%']);
  const bar = useTransform(p, [0, 1], [0, 1]);

  const [lit, setLit] = useState(0); // captions switched on
  const [phase, setPhase] = useState<'start' | 'mid' | 'end'>('start');
  const [idle, setIdle] = useState(false); // stopped in the middle for a moment
  const timer = useRef<number>();
  useMotionValueEvent(p, 'change', (v) => {
    setLit(steps.filter((_, j) => v >= STEP0 + j * GAP).length);
    setPhase(v >= DONE ? 'end' : v > 0.02 ? 'mid' : 'start');
    setIdle(false);
    window.clearTimeout(timer.current);
    if (v > 0.02 && v < DONE) timer.current = window.setTimeout(() => setIdle(true), 2200);
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const goTo = (f: number) => {
    const el = ref.current; if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + Math.min(1, Math.max(0, f)) * (el.offsetHeight - window.innerHeight), behavior: reduce ? 'auto' : 'smooth' });
  };
  const next = () => {
    const el = ref.current; if (!el) return;
    if (phase === 'end') window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - 72, behavior: reduce ? 'auto' : 'smooth' });
    else goTo(p.get() + 0.3);
  };

  const words = statement.split(' ');
  const label = phase === 'end' ? 'Continue' : idle ? 'More below, keep scrolling' : phase === 'start' ? 'Scroll to begin' : `Keep scrolling · ${lit}/${n}`;

  return (
    <section ref={ref} aria-label={kicker} style={{ height: '165svh' }} className="relative mt-12 md:mt-20">
      <div className="sticky top-[4.5rem] flex h-[calc(100svh-5.5rem)] items-center justify-center lg:top-[4.75rem]">
        <motion.div style={{ scale, rotate: tilt }} className="relative h-full w-full overflow-hidden rounded-[2rem] bg-night will-change-transform">
          <motion.img src={src} alt={alt} loading="lazy" decoding="async" style={{ scale: imgScale, objectPosition: position }} className="absolute inset-0 h-full w-full object-cover will-change-transform" />
          <motion.span aria-hidden style={{ opacity: shade }} className="absolute inset-0 bg-night" />

          {/* scan line: its bottom edge travels down the frame as you scroll */}
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <motion.span style={{ y: scanY }} className="block h-full w-full border-b border-yellow/70 bg-gradient-to-b from-transparent to-yellow/10" />
          </span>
          {/* focus brackets close in as the frame fills the page */}
          <motion.span aria-hidden style={{ scale: bracket, opacity: bracketOp }} className="pointer-events-none absolute inset-3 sm:inset-6">
            <span className="absolute start-0 top-0 h-6 w-6 rounded-ss-lg border-s-2 border-t-2 border-yellow sm:h-9 sm:w-9" />
            <span className="absolute end-0 top-0 h-6 w-6 rounded-se-lg border-e-2 border-t-2 border-yellow sm:h-9 sm:w-9" />
            <span className="absolute bottom-0 start-0 h-6 w-6 rounded-es-lg border-b-2 border-s-2 border-yellow sm:h-9 sm:w-9" />
            <span className="absolute bottom-0 end-0 h-6 w-6 rounded-ee-lg border-b-2 border-e-2 border-yellow sm:h-9 sm:w-9" />
          </motion.span>

          <span className="absolute start-4 top-4 rounded-full bg-yellow px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink sm:start-9 sm:top-9 sm:text-xs">{kicker}</span>
          <p className="absolute inset-x-5 top-1/2 -translate-y-1/2 text-center font-display text-[1.65rem] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:inset-x-[10%] sm:text-5xl lg:text-6xl">
            {words.map((w, i) => <Word key={`${w}${i}`} w={w} i={i} n={words.length} p={p} />)}
          </p>
          <ol className="absolute inset-x-5 bottom-5 flex gap-3 sm:inset-x-9 sm:bottom-9 sm:gap-6">
            {steps.map((t, j) => <Step key={t} text={t} j={j} p={p} onGo={() => goTo(STEP0 + j * GAP + 0.03)} />)}
          </ol>
          {/* thin progress bar along the top edge of the frame */}
          <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-white/10"><motion.span style={{ scaleX: bar, originX: 0 }} className="block h-full w-full bg-yellow" /></span>
        </motion.div>

        {/* side rail: how far through, and which moment */}
        <div aria-hidden className="pointer-events-none absolute end-2 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-2 rounded-full bg-night/80 px-2 py-3 text-white md:flex lg:end-4">
          <span className="font-display text-[11px] font-bold tabular-nums text-yellow">{String(Math.max(lit, 1)).padStart(2, '0')}</span>
          <span className="relative h-28 w-[3px] overflow-hidden rounded-full bg-white/20"><motion.span style={{ scaleY: bar, originY: 0 }} className="absolute inset-0 block bg-yellow" /></span>
          <span className="font-display text-[11px] font-bold tabular-nums text-white/60">{String(n).padStart(2, '0')}</span>
        </div>

        {/* cue pill: tells people there is more, gets louder if they stall, turns into "Continue" at the end */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[5.5rem] flex justify-center sm:bottom-[7rem]">
          <button type="button" onClick={next} aria-label={label} className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold shadow-lift transition-colors duration-300 sm:text-sm ${phase === 'end' ? 'bg-yellow text-ink' : 'bg-night text-white'} ${idle ? 'ring-4 ring-yellow/60' : 'ring-1 ring-white/20'}`}>
            <span>{label}</span>
            <motion.span aria-hidden animate={reduce ? undefined : { y: [0, idle ? 7 : 4, 0] }} transition={{ duration: idle ? 0.8 : 1.4, repeat: Infinity, ease: 'easeInOut' }} className={phase === 'end' ? 'text-ink' : 'text-yellow'}><ChevronsDown className="h-4 w-4" /></motion.span>
          </button>
        </div>
      </div>
    </section>
  );
}