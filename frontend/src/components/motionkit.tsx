import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useSpring, useTransform, useVelocity, type MotionValue } from 'framer-motion';

/* Scroll motion kit for the home page. Every effect is tied to scroll position or re-triggers on each pass,
   so it plays going down and going back up. Colours come from the theme tokens (bg-mint, bg-lavender, bg-slate, bg-yellow, bg-night). */

const ease = [0.22, 1, 0.36, 1] as const;

/** Grid of small dots, a decorative accent. */
export function DotGrid({ className = '', cols = 6, rows = 5 }: { className?: string; cols?: number; rows?: number }) {
  return (
    <svg aria-hidden className={className} width={cols * 14} height={rows * 14} viewBox={`0 0 ${cols * 14} ${rows * 14}`} fill="currentColor">
      {Array.from({ length: cols * rows }, (_, i) => <circle key={i} cx={(i % cols) * 14 + 4} cy={Math.floor(i / cols) * 14 + 4} r="2" />)}
    </svg>
  );
}

export const SQUIGGLES = [
  'M4 150 C 70 10, 170 10, 160 100 S 60 190, 150 150 S 330 -10, 396 70',
  'M396 40 C 300 190, 200 190, 230 100 S 330 10, 240 50 S 70 210, 4 120',
];

/** A hand-drawn line that draws itself as the section scrolls through. */
function Squiggle({ progress, d, className = '' }: { progress: MotionValue<number>; d: string; className?: string }) {
  const len = useTransform(progress, [0.08, 0.6], [0, 1]);
  return (
    <svg aria-hidden viewBox="0 0 400 200" className={className} fill="none" style={{ overflow: 'visible' }}>
      <motion.path d={d} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ pathLength: len }} />
    </svg>
  );
}

export type Chip = { text: string; icon?: ReactNode; x: string; y: string; speed: number; tone?: 'white' | 'yellow' | 'night'; rot?: number };
const chipTone = { white: 'bg-white text-ink ring-1 ring-line', yellow: 'bg-yellow text-ink', night: 'bg-night text-white' } as const;

/** A small floating notification card: pops in with a spring, bobs, and drifts at its own speed while scrolling. */
function FloatChip({ chip, progress, i }: { chip: Chip; progress: MotionValue<number>; i: number }) {
  const y = useTransform(progress, [0, 1], [70 * chip.speed, -70 * chip.speed]);
  return (
    <motion.div aria-hidden style={{ left: chip.x, top: chip.y, y, rotate: chip.rot ?? 0 }} className="pointer-events-none absolute z-20 hidden sm:block">
      <motion.div initial={{ opacity: 0, scale: 0.4 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false, amount: 0.4 }} transition={{ type: 'spring', stiffness: 170, damping: 13, delay: i * 0.14 }}>
        <motion.div animate={{ y: [0, -9, 0] }} transition={{ duration: 4 + i * 0.7, repeat: Infinity, ease: 'easeInOut' }} className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-semibold shadow-lift ${chipTone[chip.tone ?? 'white']}`}>
          {chip.icon}{chip.text}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

/** A full-width pastel panel that grows in as you scroll to it and eases away as you leave, with dots, a drawn line and floating cards. */
export function Band({ tone = 'mint', chips = [], squiggle, dots = 'tr', children, className = '' }: { tone?: 'mint' | 'lavender' | 'slate' | 'mist'; chips?: Chip[]; squiggle?: 0 | 1; dots?: 'tr' | 'bl'; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const scale = useTransform(p, [0, 0.22, 0.8, 1], [0.9, 1, 1, 0.96]);
  const opacity = useTransform(p, [0, 0.16, 0.85, 1], [0, 1, 1, 0.35]);
  const radius = useTransform(p, [0, 0.24], [84, 32]);
  const dotY = useTransform(p, [0, 1], [50, -50]);
  const bg = { mint: 'bg-mint', lavender: 'bg-lavender', slate: 'bg-slate', mist: 'bg-mist' }[tone];
  return (
    <div ref={ref} className={`relative overflow-x-clip py-3 sm:py-6 ${className}`}>
      <motion.div aria-hidden style={{ scale, opacity, borderRadius: radius }} className={`absolute inset-x-1.5 inset-y-1 sm:inset-x-3 lg:inset-x-6 ${bg}`} />
      <motion.div aria-hidden style={{ y: dotY }} className={`pointer-events-none absolute z-0 text-blue/45 ${dots === 'tr' ? 'right-5 top-6 sm:right-14' : 'bottom-6 left-5 sm:left-14'}`}><DotGrid className="h-auto w-16 sm:w-24" /></motion.div>
      {squiggle !== undefined && <Squiggle progress={p} d={SQUIGGLES[squiggle]} className={`pointer-events-none absolute z-0 h-auto w-64 text-blue/40 sm:w-[26rem] ${squiggle === 0 ? '-left-10 bottom-4' : '-right-10 top-2'}`} />}
      <div className="relative z-10">{children}</div>
      {chips.map((c, i) => <FloatChip key={c.text} chip={c} progress={p} i={i} />)}
    </div>
  );
}

/** A card that fans in: tilted and low when it first appears, straightening as it scrolls to the middle of the screen. */
export function Fan({ i = 0, className = '', children }: { i?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start 98%', 'start 55%'] });
  const dir = i % 2 === 0 ? -1 : 1;
  const rotate = useTransform(p, [0, 1], [dir * 6, 0]);
  const y = useTransform(p, [0, 1], [90 + i * 14, 0]);
  const scale = useTransform(p, [0, 1], [0.9, 1]);
  const opacity = useTransform(p, [0, 0.5], [0.1, 1]);
  return <motion.div ref={ref} style={{ rotate, y, scale, opacity }} className={className}>{children}</motion.div>;
}

/** A heading whose words slide up out of a mask, one after another, every time it scrolls into view. */
export function SplitWords({ lead, bold, className = '' }: { lead: string; bold: string; className?: string }) {
  const word = (w: string, i: number, strong: boolean) => (
    <span key={`${strong ? 'b' : 'l'}${i}`} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
      <motion.span initial={{ y: '110%', rotate: 5 }} whileInView={{ y: '0%', rotate: 0 }} viewport={{ once: false, amount: 0.8 }} transition={{ duration: 0.7, delay: (strong ? lead.split(' ').length : 0) * 0.06 + i * 0.06, ease }} className={`inline-block origin-bottom-left ${strong ? 'font-bold' : ''}`}>{w}&nbsp;</motion.span>
    </span>
  );
  return <h2 className={className}>{lead.split(' ').filter(Boolean).map((w, i) => word(w, i, false))}{bold.split(' ').filter(Boolean).map((w, i) => word(w, i, true))}</h2>;
}

/** Skews its content a little in the direction you are scrolling, and relaxes when you stop. */
export function SkewOnScroll({ children }: { children: ReactNode }) {
  const { scrollY } = useScroll();
  const v = useSpring(useVelocity(scrollY), { stiffness: 120, damping: 30 });
  const skewX = useTransform(v, [-2500, 0, 2500], [7, 0, -7], { clamp: true });
  return <motion.div style={{ skewX }}>{children}</motion.div>;
}