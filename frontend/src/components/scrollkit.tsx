import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';

/** Scroll-linked helpers. Everything here is driven by scroll position, never by a timer, so nothing waits. */

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function useIsLg() {
  const [v, setV] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width: 1024px)'); const f = () => setV(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}

/** 0..n whole steps from a 0..1 progress value. Reduced motion jumps to the end state. */
export function useStep(p: MotionValue<number>, n: number) {
  const reduce = useReducedMotion();
  const calc = (v: number) => (reduce ? n : Math.min(n, Math.floor(clamp01(v) * (n + 1))));
  const [s, setS] = useState(() => calc(p.get()));
  useMotionValueEvent(p, 'change', (v) => setS(calc(v)));
  useEffect(() => { const id = requestAnimationFrame(() => setS(calc(p.get()))); return () => cancelAnimationFrame(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return s;
}

/** Progress of an element travelling up through the viewport. */
export function useScrub(offset: [string, string] = ['start 90%', 'center 50%']) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: offset as never });
  return { ref, p: scrollYProgress };
}

/** Content that rises and fades in as it scrolls into view, tied to the scroll position itself. */
export function Rise({ children, className = '', from = 56 }: { children: ReactNode; className?: string; from?: number }) {
  const reduce = useReducedMotion(); const { ref, p } = useScrub(['start 108%', 'start 78%']);
  const opacity = useTransform(p, [0, 1], [0, 1]); const y = useTransform(p, [0, 1], [from, 0]);
  return <motion.div ref={ref} style={reduce ? undefined : { opacity, y }} className={className}>{children}</motion.div>;
}

const FIG = /^([^\d-]{0,3})(\d[\d,]*(?:\.\d+)?)([^\d]{0,4})$/;
/** A figure that counts up as it scrolls into view. Text that is not a plain figure is shown as given. */
export function CountScrub({ value, className = '' }: { value: string; className?: string }) {
  const reduce = useReducedMotion(); const { ref, p } = useScrub(['start 96%', 'start 58%']);
  const m = FIG.exec(value); const target = m ? Number(m[2]!.replace(/,/g, '')) : NaN; const dec = m?.[2]?.split('.')[1]?.length ?? 0;
  const [n, setN] = useState(reduce ? target : 0);
  useMotionValueEvent(p, 'change', (v) => { if (Number.isFinite(target) && !reduce) setN(target * clamp01(v)); });
  useEffect(() => { const id = requestAnimationFrame(() => { if (Number.isFinite(target) && !reduce) setN(target * clamp01(p.get())); }); return () => cancelAnimationFrame(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [target]);
  if (!m || !Number.isFinite(target)) return <span ref={ref} className={className}>{value}</span>;
  return <span ref={ref} className={className} aria-label={value}>{m[1]}{n.toFixed(dec)}{m[3]}</span>;
}

/** A bar that fills as it scrolls into view. */
export function ScrubBar({ pct, tone }: { pct: number; tone: 'coral' | 'blue' }) {
  const reduce = useReducedMotion(); const { ref, p } = useScrub(['start 96%', 'start 62%']);
  const w = useTransform(p, [0, 1], ['0%', `${Math.max(2, Math.min(100, pct))}%`]);
  return <div ref={ref} className="h-2.5 w-full overflow-hidden rounded-full bg-slate"><motion.div className={`h-full rounded-full ${tone === 'coral' ? 'bg-coral' : 'bg-blue'}`} style={reduce ? { width: `${Math.max(2, Math.min(100, pct))}%` } : { width: w }} /></div>;
}

/** A tall section whose content stays pinned while you scroll through it, reporting 0..1 progress.
 *  Pinned on every screen size: phones get the same scroll-driven stage as desktop (children pick a compact layout with useIsLg). */
export function ScrollStage({ vh = 300, children, className = '' }: { vh?: number; className?: string; children: (p: MotionValue<number>, goTo: (frac: number) => void) => ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] as never });
  const goTo = (f: number) => { const el = ref.current; if (!el) return; const top = el.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: top + clamp01(f) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' }); };
  return (
    <section ref={ref} style={{ height: `${vh}svh` }} className="relative">
      <div className={`sticky top-[4.5rem] flex h-[calc(100svh-5.25rem)] items-stretch lg:top-[4.75rem] lg:h-[calc(100svh-5.5rem)] lg:items-center ${className}`}><div className="h-full w-full min-w-0 lg:h-auto">{children(p, goTo)}</div></div>
    </section>
  );
}