import { useRef, type ReactNode } from 'react';
import { DemoLink } from '@/components/DemoLink';
import { cubicBezier, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { ArrowUpRight, Check, Clock3, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LogoMark } from '@/components/Logo';

/**
 * A pinned, scroll-scrubbed story. One tall section holds a sticky panel; scroll progress (0 to 1)
 * drives four scenes: orbs converge into the mark, the headline assembles word by word with icon
 * pills, a paragraph lights up as you read, and a closing headline rises with proof cards.
 */
const ease = cubicBezier(0.22, 1, 0.36, 1);
type P = MotionValue<number>;

/* ---- building blocks ---- */
function Scene({ p, range, children }: { p: P; range: [number, number, number, number]; children: ReactNode }) {
  const opacity = useTransform(p, range, [0, 1, 1, 0]);
  return <motion.div style={{ opacity }} className="absolute inset-0 flex items-center justify-center">{children}</motion.div>;
}

/** A word or phrase that flies in from a scattered offset as scroll reaches `at`. */
function Fly({ p, at, span = 0.07, from, className = '', children }: { p: P; at: number; span?: number; from: [number, number, number]; className?: string; children: ReactNode }) {
  const k = useTransform(p, [at, at + span], [0, 1], { ease });
  const x = useTransform(k, [0, 1], [from[0], 0]);
  const y = useTransform(k, [0, 1], [from[1], 0]);
  const rotate = useTransform(k, [0, 1], [from[2], 0]);
  const opacity = useTransform(k, [0, 0.6, 1], [0, 1, 1]);
  return <motion.span style={{ x, y, rotate, opacity }} className={`inline-block ${className}`}>{children}</motion.span>;
}

/** The small rounded icon chip that sits inline between words. */
function Pill({ p, at, Icon, tone = 'glass' }: { p: P; at: number; Icon: LucideIcon; tone?: 'glass' | 'yellow' }) {
  const k = useTransform(p, [at, at + 0.06], [0, 1], { ease });
  const scale = useTransform(k, [0, 1], [0, 1]);
  const rotate = useTransform(k, [0, 1], [-120, 0]);
  return (
    <motion.span aria-hidden style={{ scale, rotate, opacity: k }} className={`inline-flex h-[0.82em] w-[1.35em] translate-y-[0.06em] items-center justify-center rounded-[0.32em] ${tone === 'yellow' ? 'bg-yellow text-ink' : 'border border-white/35 bg-white/10 text-white'}`}>
      <Icon className="h-[0.42em] w-[0.42em]" strokeWidth={2.2} />
    </motion.span>
  );
}

function Orb({ p, ox, oy }: { p: P; ox: number; oy: number }) {
  const x = useTransform(p, [0, 0.16], [`${ox * 260}%`, '0%'], { ease });
  const y = useTransform(p, [0, 0.16], [`${oy * 260}%`, '0%'], { ease });
  const scale = useTransform(p, [0, 0.16], [1, 0.5]);
  const opacity = useTransform(p, [0.1, 0.17], [1, 0]);
  return <motion.span aria-hidden style={{ x, y, scale, opacity }} className="absolute h-14 w-14 rounded-lg border border-white/55" />;
}

function ParaWord({ p, from, to, children }: { p: P; from: number; to: number; children: ReactNode }) {
  const opacity = useTransform(p, [from, to], [0.16, 1]);
  return <motion.span style={{ opacity }} className="inline-block">{children}</motion.span>;
}

function Card({ p, at, i, tone, title, meta, Icon }: { p: P; at: number; i: number; tone: string; title: string; meta: string; Icon: LucideIcon }) {
  const k = useTransform(p, [at, at + 0.07], [0, 1], { ease });
  const y = useTransform(k, [0, 1], [320, 0]);
  const rotate = useTransform(k, [0, 1], [i === 1 ? 0 : i === 0 ? -9 : 9, i === 1 ? 0 : i === 0 ? -3 : 3]);
  return (
    <motion.div style={{ y, rotate, opacity: k }} className={`w-[42%] max-w-[15rem] rounded-2xl p-3 shadow-lift sm:p-4 ${tone} ${i === 2 ? 'hidden sm:block' : ''} ${i === 1 ? 'sm:-translate-y-6' : ''}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-night text-yellow sm:h-9 sm:w-9"><Icon className="h-4 w-4" /></span>
      <p className="mt-2 font-display text-sm font-bold leading-tight sm:mt-3 sm:text-base">{title}</p>
      <p className="mt-0.5 text-[11px] opacity-70 sm:text-xs">{meta}</p>
    </motion.div>
  );
}

const PARAGRAPH = 'Every lab result, referral and scan gets a named owner and a running clock. When a patient stalls, the system asks why and proposes a response. A person decides. Nothing closes without evidence.'.split(' ');
const ORBS: [number, number][] = [[-1.1, -0.7], [1.1, -0.8], [-1.3, 0.6], [1.2, 0.7], [0, -1.25], [0, 1.25], [0, 0]];
const H = 'text-[clamp(2rem,6.4vw,5.2rem)] leading-[1.06] tracking-[-0.04em]';

/* ---- reduced-motion: the same content, no pinning ---- */
function StaticStory() {
  return (
    <section className="px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
      <div className="bg-violet-night mx-auto max-w-[96rem] rounded-2xl p-6 text-white sm:rounded-2xl sm:p-14">
        <h2 className={`${H} font-light`}>Every result gets an owner, a clock, <span className="font-serif italic text-white/60">verified.</span></h2>
        <p className="mt-6 max-w-2xl text-base leading-7 text-white/75">{PARAGRAPH.join(' ')}</p>
        <DemoLink className="mt-7 inline-flex items-center gap-2 rounded-lg bg-yellow px-6 py-3.5 text-sm font-semibold text-ink" iconClass="h-4 w-4" />
      </div>
    </section>
  );
}

export function ScrollStory() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  // background glow drifts with scroll
  const glowA = useTransform(p, [0, 1], ['-10%', '35%']);
  const glowB = useTransform(p, [0, 1], ['30%', '-20%']);
  // logo mark after the orbs converge
  const logoOpacity = useTransform(p, [0.12, 0.18, 0.2, 0.25], [0, 1, 1, 0]);
  const logoScale = useTransform(p, [0.12, 0.2, 0.25], [0.5, 1, 2.6]);
  const hint = useTransform(p, [0, 0.05], [1, 0]);
  // headline exits upward
  const headY = useTransform(p, [0.5, 0.58], [0, -70]);
  // "verified" pill slides to the bottom right in the paragraph scene
  const endPill = useTransform(p, [0.56, 0.64], ['40vw', '0vw'], { ease });
  const endPillO = useTransform(p, [0.56, 0.62], [0, 1]);
  const cta = useTransform(p, [0.91, 0.95], [0, 1]);

  if (reduce) return <StaticStory />;

  return (
    <section ref={ref} aria-label="How a result becomes a verified ending" className="relative h-[520vh] px-3 sm:px-6 lg:px-10">
      <div className="sticky top-[4.75rem] mx-auto h-[calc(100svh-5.5rem)] max-w-[96rem]">
        <div className="relative h-full overflow-hidden rounded-2xl bg-night text-white sm:rounded-2xl">
          <motion.div aria-hidden style={{ x: glowA }} className="absolute -top-1/3 start-0 h-[80%] w-[60%] rounded-lg bg-[#1F7FA1]/60 blur-[110px]" />
          <motion.div aria-hidden style={{ x: glowB }} className="absolute -bottom-1/3 end-0 h-[70%] w-[55%] rounded-lg bg-blue/40 blur-[120px]" />

          {/* 1 · orbs converge into the mark */}
          <Scene p={p} range={[0, 0.01, 0.2, 0.26]}>
            <div className="relative flex h-14 w-14 items-center justify-center">
              {ORBS.map(([ox, oy], i) => <Orb key={i} p={p} ox={ox} oy={oy} />)}
              <motion.span style={{ opacity: logoOpacity, scale: logoScale }} className="absolute flex h-20 w-20 items-center justify-center rounded-lg bg-white shadow-lift"><LogoMark size={52} /></motion.span>
            </div>
            <motion.p style={{ opacity: hint }} className="absolute bottom-6 text-xs font-semibold tracking-wide text-white/60">Keep scrolling</motion.p>
          </Scene>

          {/* 2 · headline assembles */}
          <Scene p={p} range={[0.24, 0.3, 0.5, 0.58]}>
            <motion.h2 style={{ y: headY }} className={`${H} w-full max-w-5xl px-5 font-light sm:px-10`}>
              <span className="flex flex-wrap items-center gap-x-[0.28em]">
                <Fly p={p} at={0.26} from={[-120, 40, -6]}>Every</Fly><Pill p={p} at={0.36} Icon={Check} tone="yellow" /><Fly p={p} at={0.28} from={[100, -50, 5]}>result</Fly>
              </span>
              <span className="flex flex-wrap items-center gap-x-[0.28em] sm:ps-[14%]">
                <Fly p={p} at={0.3} from={[-90, 60, 4]}>gets</Fly><Pill p={p} at={0.38} Icon={UserRound} /><Fly p={p} at={0.32} from={[130, 30, -7]}>an owner,</Fly>
              </span>
              <span className="flex flex-wrap items-center gap-x-[0.28em] sm:ps-[5%]">
                <Fly p={p} at={0.34} from={[-110, -40, 6]}>a</Fly><Pill p={p} at={0.4} Icon={Clock3} /><Fly p={p} at={0.35} from={[80, 70, -4]} className="font-bold">clock,</Fly>
                <Fly p={p} at={0.37} from={[160, 30, 8]} className="font-serif italic text-white/55">verified.</Fly>
              </span>
            </motion.h2>
          </Scene>

          {/* 3 · paragraph lights up with scroll */}
          <Scene p={p} range={[0.56, 0.6, 0.8, 0.87]}>
            <div className="w-full max-w-4xl px-5 sm:px-10">
              <p className="text-[clamp(1.15rem,2.6vw,2rem)] font-medium leading-[1.4] tracking-[-0.02em]">
                {PARAGRAPH.map((w, i) => <span key={i}><ParaWord p={p} from={0.6 + (i / PARAGRAPH.length) * 0.14} to={0.6 + ((i + 1) / PARAGRAPH.length) * 0.14 + 0.02}>{w}</ParaWord>{' '}</span>)}
              </p>
              <motion.span style={{ x: endPill, opacity: endPillO }} className="mt-8 ms-auto flex w-fit items-center gap-3 rounded-lg bg-white/10 py-2 pe-6 ps-2 font-display text-[clamp(1.5rem,4vw,3rem)] font-light tracking-[-0.03em]">
                <span className="flex h-[1.3em] w-[1.3em] items-center justify-center rounded-lg bg-white"><LogoMark size={28} /></span>Verified
              </motion.span>
            </div>
          </Scene>

          {/* 4 · closing headline, cards rise */}
          <Scene p={p} range={[0.84, 0.89, 1, 1]}>
            <div className="flex h-full w-full flex-col items-center justify-start px-5 pt-[12%] text-center sm:pt-[9%]">
              <h2 className={`${H} font-light`}>
                <span className="block"><Fly p={p} at={0.86} from={[0, 90, 0]} className="font-bold">Close</Fly>{' '}<Fly p={p} at={0.875} from={[0, 90, 0]}>every loop</Fly></span>
                <span className="block"><Fly p={p} at={0.89} from={[0, 90, 0]} className="font-serif italic text-white/55">with proof.</Fly></span>
              </h2>
              <motion.div style={{ opacity: cta }} className="mt-5">
                <DemoLink className="inline-flex items-center gap-2 rounded-lg bg-yellow px-6 py-3.5 text-sm font-semibold text-ink transition-transform active:scale-[0.97]" iconClass="h-4 w-4" />
              </motion.div>
              <div className="absolute inset-x-0 bottom-0 flex items-end pb-3 sm:pb-5 justify-center gap-3 px-4 sm:gap-5">
                <Card p={p} at={0.87} i={0} tone="bg-yellow text-ink" Icon={UserRound} title="Owner assigned" meta="Coordinator · now" />
                <Card p={p} at={0.89} i={1} tone="bg-white text-ink" Icon={Clock3} title="Clock started" meta="Stage 3 · 48h" />
                <Card p={p} at={0.91} i={2} tone="bg-violet-night text-white" Icon={ShieldCheck} title="Human sign-off" meta="Evidence attached" />
              </div>
            </div>
          </Scene>
        </div>
      </div>
    </section>
  );
}

/** Heading text that slides up out of a mask when it scrolls into view. */
export function Rise({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <span className="block overflow-hidden pb-[0.12em]">
      <motion.span initial={{ y: '105%', opacity: 0 }} whileInView={{ y: '0%', opacity: 1 }} viewport={{ once: false, amount: 0.6 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="block">{children}</motion.span>
    </span>
  );
}