import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { SignInMenu } from '@/components/SignInMenu';
import { InstallHeaderButton } from '@/components/PwaKit';
import { useScrolled } from '@/lib/motion';
import { scrollToTop } from '@/lib/scrollTop';
import { Logo } from '@/components/Logo';
import { ModeSwitch } from '@/components/ModeSwitch';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { PUBLIC_PAGES } from '@/lib/publicNav';

/* The top bar is built from the same pieces as the home hero and the phone dock: deep navy glass (#0A2A43 into #061B2C),
   full capsule shapes, and the light-aqua gradient for "you are here". Effects are all in that palette:
   a glow and lit edge that follow the cursor, a gliding hover highlight, and a gliding active capsule. */

const links: [string, string][] = [['/', 'Home'], ['/problem', 'Problem'], ['/how-it-works', 'How it works'], ['/features', 'Features'], ['/whats-new', 'What\u2019s new'], ['/evidence', 'Evidence'], ['/governance', 'Governance'], ['/contact', 'Contact']];
/** These three sit inside a "More" menu between 1280px and 1536px, and inline from 1536px up. */
const overflow = ['/evidence', '/governance', '/contact'];
const spring = { type: 'spring' as const, stiffness: 420, damping: 34 };
const ease = [0.22, 1, 0.36, 1] as const;

const AQUA_PILL = 'bg-gradient-to-br from-[#B6EBFA] via-[#7AD3EE] to-[#3FB6D9] shadow-[0_6px_18px_-6px_rgba(122,211,238,0.8)]';
const NAVY_GLASS = { background: 'linear-gradient(180deg, rgba(12,48,76,.9) 0%, rgba(6,27,44,.95) 100%)', WebkitBackdropFilter: 'blur(22px) saturate(1.6)', backdropFilter: 'blur(22px) saturate(1.6)' } as const;
const SHEEN = 'radial-gradient(60% 240% at 14% 0%, rgba(47,143,176,.38), transparent 62%), radial-gradient(40% 200% at 92% 100%, rgba(143,211,234,.10), transparent 70%)';
const GLOW = 'radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), rgb(143 211 234 / .16), transparent 70%)';
const EDGE = 'radial-gradient(200px circle at var(--mx, 50%) var(--my, 0%), rgb(143 211 234) 0%, rgb(255 255 255 / .5) 36%, transparent 74%)';
const EDGE_MASK = { WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)', WebkitMaskComposite: 'xor', mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)' } as const;

/** Compact "More" menu for the least-used links on mid-size desktops. */
function More() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const active = overflow.includes(pathname);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={box} className="relative 2xl:hidden">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`relative flex items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${active ? `${AQUA_PILL} text-night` : 'text-white/75 hover:bg-white/10 hover:text-white'}`}>
        More<ChevronDown className={`h-3.5 w-3.5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} strokeWidth={3} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={spring} style={NAVY_GLASS} className="absolute start-0 top-full z-50 mt-3 w-48 origin-top-left rounded-3xl border border-[#8FD3EA]/20 p-1.5 shadow-[0_28px_50px_-18px_rgba(4,18,31,0.85)]">
            {links.filter(([to]) => overflow.includes(to)).map(([to, label]) => <NavLink key={to} to={to} role="menuitem" onClick={() => { if (pathname === to) scrollToTop(true); }} className={({ isActive }) => `block rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${isActive ? `${AQUA_PILL} text-night` : 'text-white hover:bg-white/10'}`}>{label}</NavLink>)}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  /* the cursor position goes straight into CSS variables, so React never re-renders while the mouse moves */
  const track = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = bar.current; if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);
  const link = (to: string) => ({ isActive }: { isActive: boolean }) => `relative whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors 2xl:px-4 ${overflow.includes(to) ? 'max-2xl:hidden ' : ''}${isActive ? 'text-night' : 'text-white/75 hover:text-white'}`;
  return (
    <>
      <motion.header initial={reduce ? false : { y: -34, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 210, damping: 24 }} className="sticky top-0 z-40 px-3 pt-3 sm:px-5 lg:px-5 2xl:px-8">
        <div ref={bar} onPointerMove={track} style={{ ...NAVY_GLASS, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.14), 0 20px 44px -18px rgba(4,18,31,.75)' }} className={`group/bar relative mx-auto flex max-w-[120rem] items-center gap-3 rounded-full border border-[#8FD3EA]/15 p-1.5 ps-3 transition-[height] duration-300 xl:gap-4 xl:ps-4 ${scrolled ? 'h-12 lg:h-[3.5rem]' : 'h-14 lg:h-[3.75rem]'}`}>
          <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit]" style={{ background: SHEEN }} />
          <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/bar:opacity-100 lg:block" style={{ background: GLOW }} />
          <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden rounded-[inherit] p-px opacity-0 transition-opacity duration-300 group-hover/bar:opacity-100 lg:block" style={{ background: EDGE, ...EDGE_MASK }} />
          <Logo size={34} byline light className="min-w-0 shrink-0" />
          <nav aria-label="Main" onPointerLeave={() => setHover(null)} className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex 2xl:gap-1.5">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} onPointerEnter={() => setHover(to)} onClick={() => { if (pathname === to) scrollToTop(true); }} className={link(to)}>
                {({ isActive }) => <>
                  {hover === to && !isActive && <motion.span aria-hidden layoutId="site-nav-hover" transition={spring} className="absolute inset-0 rounded-full bg-white/10" />}
                  {isActive && <motion.span layoutId="site-nav-pill" transition={spring} className={`absolute inset-0 rounded-full ${AQUA_PILL}`} />}
                  <span className="relative inline-flex items-center gap-1.5">{label}
                    {to === '/whats-new' && <span aria-hidden className="relative inline-flex h-2 w-2"><span className="absolute inset-0 animate-pulseRing rounded-full bg-[#8FD3EA]" /><span className={`relative h-2 w-2 rounded-full ${isActive ? 'bg-night' : 'bg-[#8FD3EA]'}`} /></span>}
                  </span>
                </>}
              </NavLink>
            ))}
            <More />
          </nav>
          <div className="ms-auto flex shrink-0 items-center gap-2 xl:ms-0">
            <div className="hidden xl:block"><SignInMenu /></div>
            <div className="hidden items-center gap-1.5 rounded-full bg-white/[0.08] p-1 ring-1 ring-white/10 lg:flex"><LanguageSwitcher size="compact" /><ModeSwitch /></div>
            <InstallHeaderButton />
            <button className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/10 xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>
              <AnimatePresence mode="wait" initial={false}><motion.span key={open ? 'x' : 'm'} initial={reduce ? false : { rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.14 }} className="flex">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</motion.span></AnimatePresence>
            </button>
          </div>
        </div>
      </motion.header>
      <AnimatePresence>
        {open && (
          <motion.div key="mobile-menu" initial={reduce ? false : { clipPath: 'circle(0% at 92% 0%)' }} animate={{ clipPath: 'circle(150% at 92% 0%)' }} exit={reduce ? undefined : { clipPath: 'circle(0% at 92% 0%)' }} transition={{ duration: 0.5, ease }} style={{ background: 'radial-gradient(120% 70% at 85% 0%, #14507a 0%, #0A2A43 48%, #061B2C 100%)' }} className="fixed inset-x-0 bottom-0 top-[4.75rem] z-[45] overflow-hidden xl:hidden">
            <nav aria-label="Mobile" className="mx-auto flex h-full max-w-xl flex-col gap-2.5 px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3">
              <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2">
                {PUBLIC_PAGES.map(({ to, label, icon: Icon }, i) => (
                  <motion.div key={to} initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 + i * 0.04, duration: 0.4, ease }} className="min-h-0">
                    <NavLink to={to} end className={({ isActive }) => `flex h-full min-h-0 items-center gap-2.5 rounded-3xl px-3 text-[15px] font-semibold ring-1 transition-colors active:scale-[0.97] ${isActive ? `${AQUA_PILL} text-night ring-transparent` : 'bg-white/[0.07] text-white ring-white/10'}`}>
                      {({ isActive }) => <><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isActive ? 'bg-night text-[#8FD3EA]' : 'bg-white/10 text-[#8FD3EA]'}`}><Icon className="h-4 w-4" /></span><span className="min-w-0 truncate">{label}</span></>}
                    </NavLink>
                  </motion.div>
                ))}
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-2">
                <Link to="/demo" reloadDocument onClick={() => setOpen(false)} className="flex items-center justify-center gap-1.5 rounded-full border border-[#8FD3EA]/60 px-3 py-2.5 text-[13px] font-bold text-[#8FD3EA]">Patient Zero<ArrowUpRight className="h-4 w-4" /></Link>
                <SignInMenu up full hideDemo onNavigate={() => setOpen(false)} />
              </div>
              <div className="flex shrink-0 flex-nowrap items-center gap-2 rounded-full bg-white/[0.08] p-1.5 ring-1 ring-white/10"><div className="min-w-0 flex-1 [&>div]:w-full [&>div>button]:!w-full"><LanguageSwitcher size="lg" align="start" /></div><div className="shrink-0"><ModeSwitch /></div></div>
              <p className="shrink-0 text-center text-[11px] text-white/60">Synthetic data · Prototype · Not a medical device</p>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}