import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { PageFallback } from '@/components/PageFallback';
import { useLocation } from 'react-router-dom';
import { scrollToTop } from '@/lib/scrollTop';

/** Quiet section reveal: a short rise, no blur. Used sparingly on inner pages. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={reduce ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1, margin: '0px 0px -40px 0px' }} transition={{ duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>;
}

export function FloatIn({ children, className = '' }: { children: ReactNode; className?: string }) { const reduce = useReducedMotion(); return <motion.div className={className} animate={reduce ? undefined : { y: [0, -8, 0] }} transition={reduce ? undefined : { duration: 5, repeat: Infinity, ease: 'easeInOut' }}>{children}</motion.div>; }

/** Route transition: the new page rises in as the path changes, and the scroll position resets. */
export function RouteTransition({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { pathname } = useLocation();
  useEffect(() => { scrollToTop(); }, [pathname]);
  /* Suspense sits here so a page that is still downloading only blanks the content area: the header and sidebar stay put. */
  return <div key={pathname} className={`route-in ${className}`}><Suspense fallback={<PageFallback />}>{children}</Suspense></div>;
}

/** Thin yellow bar at the top of the screen that fills as the page scrolls. */
export function ScrollProgress() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.3 });
  if (reduce) return null;
  return <motion.div aria-hidden style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-yellow" />;
}

/** True once the page has scrolled past `offset` pixels. Used to lift and shrink sticky headers. */
export function useScrolled(offset = 8) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > offset);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [offset]);
  return scrolled;
}

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 14, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.36, ease: [0.16, 1, 0.3, 1] as const } } };

/** Children rise in one after another the first time the group scrolls into view. */
export function Stagger({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} variants={container} initial={reduce ? false : 'hidden'} whileInView="show" viewport={{ once: true, amount: 0.1 }}>{children}</motion.div>;
}
export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <motion.div className={className} variants={item}>{children}</motion.div>;
}

/** Numbers count up to their value when a tile appears, and glide to the new value when data changes.
 *  Only plain figures such as "78%", "4.1d", "3,000" or "12" animate; anything else (text, dashes, dates) is shown exactly as given. */
const FIGURE = /^([^\d\-]{0,3})(\d[\d,]*(?:\.\d+)?)([^\d]{0,4})$/;
export function CountUp({ value, duration = 900 }: { value: string | number; duration?: number }) {
  const reduce = useReducedMotion();
  const text = String(value);
  const m = FIGURE.exec(text);
  const target = m ? Number(m[2]!.replace(/,/g, '')) : NaN;
  const decimals = m?.[2]?.split('.')[1]?.length ?? 0;
  const commas = !!m?.[2]?.includes(',');
  const [shown, setShown] = useState<number>(Number.isFinite(target) && !reduce ? 0 : target);
  const from = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(target) || reduce) { setShown(target); return; }
    const start = performance.now(); const begin = from.current; const dur = begin === 0 ? duration : 450;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur); const eased = 1 - Math.pow(1 - t, 4);
      const v = begin + (target - begin) * eased; from.current = v; setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduce, duration]);
  if (!m || !Number.isFinite(target)) return <>{text}</>;
  const body = shown.toFixed(decimals);
  const out = commas ? Number(body).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : body;
  return <span aria-label={text}>{m[1]}{out}{m[3]}</span>;
}

/** A thin bar that sweeps across the top of the screen each time the page changes. */
export function RouteSweep() {
  const { pathname } = useLocation();
  const first = useRef(true);
  const [tick, setTick] = useState(0);
  useEffect(() => { if (first.current) { first.current = false; return; } setTick((n) => n + 1); }, [pathname]);
  if (!tick) return null;
  return <div key={tick} aria-hidden className="ew-sweep" />;
}