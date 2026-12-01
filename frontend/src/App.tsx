import { Suspense, useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { RouteSweep, ScrollProgress } from '@/lib/motion';
import { installFeedback } from '@/lib/feedback';
import { registerScrollEngine, scrollToTop } from '@/lib/scrollTop';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Home } from '@/pages/Home';
import { PageFallback } from '@/components/PageFallback';
import { PwaKit } from '@/components/PwaKit';
import { SeoManager } from '@/lib/seo';
import { About, Account, Contact, Admin, AgentDesk, Alignment, AppShell, Autopsies, CaseDetail, CaseLab, Consults, Documentation, Evidence, Features, Governance, HowItWorks, LatencyMap, LeakScan, Ledger, Login, MyDay, Patients, PatientLink, Portal, Privacy, Problem, Queues, Referrals, Simulation, StallReasons, Terms, Verify, WhatsNew, preloadAll, preloadRoute } from '@/lib/lazyPages';

function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // lerp (not a fixed duration) keeps the wheel feeling immediate; nested scroll areas such as menus and modals scroll normally.
    const lenis = new Lenis({ lerp: 0.14, smoothWheel: true, wheelMultiplier: 1, allowNestedScroll: true });
    registerScrollEngine(lenis);
    let frame = 0;
    const raf = (time: number) => { lenis.raf(time); frame = requestAnimationFrame(raf); };
    const onVis = () => { cancelAnimationFrame(frame); if (!document.hidden) frame = requestAnimationFrame(raf); };
    frame = requestAnimationFrame(raf);
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', onVis); registerScrollEngine(null); lenis.destroy(); };
  }, []);
  return null;
}

/** Every page opens at its own header: the browser must not restore an old scroll position, and the smooth-scroll engine is reset too. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; }, []);
  useLayoutEffect(() => { if (!window.location.hash) scrollToTop(); }, [pathname]);
  return null;
}

/** Sound, haptics and tap ripples for every button, link, tab and card, from one global listener. */
function Feedback() { useEffect(() => installFeedback(), []); return null; }

/** Warm every page in the background once the first screen is up, and fetch a page the moment a link to it is hovered, focused or touched. */
function Prefetch() {
  useEffect(() => {
    preloadAll();
    const hint = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      preloadRoute(a.pathname);
    };
    const opts = { passive: true, capture: true } as const;
    document.addEventListener('pointerover', hint, opts); document.addEventListener('focusin', hint, opts); document.addEventListener('touchstart', hint, opts);
    return () => { document.removeEventListener('pointerover', hint, true); document.removeEventListener('focusin', hint, true); document.removeEventListener('touchstart', hint, true); };
  }, []);
  return null;
}

/** Every page of the app. The guided product tour renders this same tree, so it shows the real dashboards. */
export function AppRoutes() { return <Suspense fallback={<PageFallback />}><Routes><Route element={<PublicLayout />}><Route path="/" element={<Home />} /><Route path="/problem" element={<Problem />} /><Route path="/how-it-works" element={<HowItWorks />} /><Route path="/features" element={<Features />} /><Route path="/whats-new" element={<WhatsNew />} /><Route path="/privacy" element={<Privacy />} /><Route path="/terms" element={<Terms />} /><Route path="/evidence" element={<Evidence />} /><Route path="/governance" element={<Governance />} /><Route path="/alignment" element={<Alignment />} /><Route path="/about" element={<About />} /><Route path="/documentation" element={<Documentation />} /><Route path="/contact" element={<Contact />} /></Route><Route path="/login" element={<PublicLayout />}><Route index element={<Login />} /></Route><Route path="/my-care" element={<PublicLayout />}><Route index element={<Portal />} /></Route><Route path="/verify/:code" element={<PublicLayout />}><Route index element={<Verify />} /></Route><Route element={<AppShell />}><Route path="/admin" element={<Admin />} /><Route path="/account" element={<Account />} /><Route path="/patients" element={<Patients />} /><Route path="/consults" element={<Consults />} /><Route path="/leak-scan" element={<LeakScan />} /><Route path="/case-lab" element={<CaseLab />} /><Route path="/my-day" element={<MyDay />} /><Route path="/referrals" element={<Referrals />} /><Route path="/agent" element={<AgentDesk />} /><Route path="/ledger" element={<Ledger />} /><Route path="/ledger/queues" element={<Queues />} /><Route path="/cases/:id" element={<CaseDetail />} /><Route path="/p/:token" element={<PatientLink />} /><Route path="/latency-map" element={<LatencyMap />} /><Route path="/autopsies" element={<Autopsies />} /><Route path="/insights/reasons" element={<StallReasons />} /><Route path="/simulation" element={<Simulation />} /></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense>; }

export default function App() { return <BrowserRouter><SeoManager /><ScrollToTop /><ScrollProgress /><RouteSweep /><Feedback /><SmoothScroll /><Prefetch /><AppRoutes /><PwaKit /></BrowserRouter>; }