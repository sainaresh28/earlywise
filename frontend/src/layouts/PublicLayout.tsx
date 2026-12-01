import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, ArrowUpRight, ChevronDown, X } from 'lucide-react';
import { ScrollDock } from '@/components/kit';
import { PUBLIC_PAGES } from '@/lib/publicNav';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ModeSwitch } from '@/components/ModeSwitch';
import { SignInMenu } from '@/components/SignInMenu';
import { content } from '@/config';
import { SiteHeader } from '@/components/SiteHeader';
import { Logo } from '@/components/Logo';
import { RouteTransition } from '@/lib/motion';

const tabs = PUBLIC_PAGES;

/** Full-page list of every public page, plus language and mode. Opens from the dock's "All" button. */
function PublicSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pathname } = useLocation();
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', key); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; }; }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-night/60 backdrop-blur-sm" />
          <motion.div role="dialog" aria-modal="true" aria-label="All pages" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36, mass: 0.9 }}
            className="bg-violet-night absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col rounded-t-2xl border-x-2 border-t-2 border-white text-white shadow-[0_-24px_60px_-20px_rgba(6,27,44,0.9)]">
            <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-3"><Logo size={28} light /><button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10"><X className="h-5 w-5" /></button></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
              <p className="mb-2 mt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-yellow">All pages</p>
              <div className="grid grid-cols-3 gap-2">
                {tabs.map(({ to, label, icon: Icon }) => { const on = pathname === to; return (
                  <NavLink key={to} to={to} end onClick={onClose} className={`flex min-h-[4.6rem] flex-col items-center justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center transition-colors active:scale-95 ${on ? 'bg-yellow text-ink' : 'bg-white/10 text-white'}`}>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${on ? 'bg-night text-yellow' : 'bg-white/10 text-yellow'}`}><Icon className="h-4 w-4" /></span>
                    <span className="text-[11px] font-semibold leading-tight">{label}</span>
                  </NavLink>
                ); })}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link to="/demo" reloadDocument onClick={onClose} className="flex items-center justify-center gap-1.5 rounded-lg border border-yellow/70 px-3 py-2.5 text-[13px] font-bold text-yellow">Patient Zero<ArrowUpRight className="h-4 w-4" /></Link>
                <SignInMenu up full hideDemo onNavigate={onClose} />
              </div>
              <div className="mt-4 flex flex-nowrap items-center gap-2 rounded-lg bg-yellow p-2"><div className="min-w-0 flex-1 [&>div]:w-full [&>div>button]:!w-full"><LanguageSwitcher size="lg" align="start" /></div><div className="shrink-0"><ModeSwitch /></div></div>
              <p className="mt-4 text-center text-xs text-white/60">Synthetic data · Prototype · Not a medical device</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function PublicLayout() {
  const [all, setAll] = useState(false); const { pathname } = useLocation();
  useEffect(() => setAll(false), [pathname]);
  return <div className="relative min-h-screen overflow-x-clip bg-white text-ink"><div className="relative z-10"><SiteHeader /><ScrollDock items={tabs} allOpen={all} onAll={() => setAll(true)} /><PublicSheet open={all} onClose={() => setAll(false)} /><main><RouteTransition><Outlet /></RouteTransition></main><Footer /><div className="h-24 bg-night lg:hidden" /></div></div>;
}

const columns: [string, [string, string][]][] = [
  ['Explore', [['/problem', 'Problem'], ['/how-it-works', 'How it works'], ['/features', 'Features'], ['/whats-new', 'What\u2019s new'], ['/evidence', 'Evidence']]],
  ['Trust', [['/governance', 'Governance'], ['/alignment', 'Challenge alignment'], ['/documentation', 'Documentation'], ['/privacy', 'Privacy Policy'], ['/terms', 'Terms & Conditions']]],
  ['Company', [['/about', 'About MEDSKD Labs'], ['/contact', 'Contact'], ['/demo', 'Watch Patient Zero']]],
];

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} reloadDocument={to === '/demo'} className="group flex w-fit items-center gap-2 py-2 text-lg font-medium text-white/80 transition-all duration-200 hover:translate-x-1 hover:text-white md:py-1.5 md:text-xl"><span className="h-px w-0 bg-yellow transition-all duration-200 group-hover:w-4" />{children}<ArrowUpRight className="h-4 w-4 -translate-x-1 text-yellow opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" /></Link>;
}

/** On phones each column is a collapsible module (tap the title); from md up it is a plain open column. */
function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label={title} className="rounded-xl border border-white/10 bg-white/[0.05] md:rounded-none md:border-0 md:bg-transparent">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-4 text-start text-sm font-bold uppercase tracking-[0.16em] text-yellow md:pointer-events-none md:px-0 md:pb-4 md:pt-0">
        {title}<ChevronDown className={`h-5 w-5 text-white/70 transition-transform duration-300 md:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out md:!grid-rows-[1fr] ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden"><div className="px-4 pb-3 md:px-0 md:pb-0">{children}</div></div>
      </div>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="bg-violet-night relative mt-8 w-full overflow-hidden text-white sm:mt-12">
      <div className="mx-auto max-w-[96rem] px-4 sm:px-8 lg:px-12">
        {/* slogan */}
        <div className="overflow-hidden border-b border-white/15 py-6 sm:py-10">
          <h2 className="whitespace-nowrap font-light leading-[1.15] tracking-[-0.03em]" style={{ fontSize: 'min(3.15vw, 3.6rem)' }}>Every Case matters. <span className="font-bold text-yellow">Every outcome deserves closure.</span></h2>
        </div>

        {/* brand + link modules */}
        <div className="grid gap-6 py-6 sm:py-10 md:grid-cols-3 md:gap-8 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <div className="md:col-span-3 lg:col-span-1">
            <Logo size={52} light />
            <p className="mt-3 max-w-sm text-base leading-7 text-white/75 sm:mt-4 sm:text-lg sm:leading-8">{content.brand.tagline}</p>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/60">© 2026 EarlyWise Care · A MEDSKD Labs product · All rights reserved</p>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold transition-colors hover:bg-yellow hover:text-ink">Back to top<ArrowUp className="h-4 w-4" /></button>
          </div>
          <div className="grid gap-2.5 md:contents">
            {columns.map(([title, items]) => (
              <FooterColumn key={title} title={title}>
                {items.map(([to, label]) => <FooterLink key={to} to={to}>{label}</FooterLink>)}
              </FooterColumn>
            ))}
          </div>
        </div>
      </div>

      {/* giant watermark: full-bleed, stretched edge to edge (textLength) so it reaches both corners at every breakpoint */}
      <div aria-hidden translate="no" className="notranslate pointer-events-none relative w-full select-none overflow-hidden px-[1vw] pt-2 sm:pt-4">
        <svg viewBox="0 0 1000 122" preserveAspectRatio="none" className="block h-auto w-full" style={{ aspectRatio: '1000 / 122' }}>
          <text x="0" y="119" textLength="1000" lengthAdjust="spacingAndGlyphs" className="font-display" fontSize="168" fontWeight="800" fill="rgba(255,255,255,0.10)">EARLYWISE</text>
        </svg>
      </div>

    </footer>
  );
}