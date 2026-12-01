import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, LayoutDashboard, LogIn, Play, UserRound } from 'lucide-react';
import { useWorkspaceRole } from '@/lib/role';

/** One entry button for everyone: choose Staff dashboard or Patient sign-in.
 *  `up` opens the menu above the button (used inside the mobile menu); `full` stretches the button. */
export function SignInMenu({ up = false, full = false, hideDemo = false, onNavigate }: { up?: boolean; full?: boolean; hideDemo?: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const role = useWorkspaceRole();
  const staffTo = ['Care Coordinator', 'Clinician', 'Patient Navigator', 'Nurse'].includes(role) ? '/my-day' : '/ledger';
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const items = [
    ...(!hideDemo ? [{ to: '/demo', Icon: Play, title: 'Watch Patient Zero', sub: 'A 2-minute guided walkthrough of one case' }] : []),
    { to: staffTo, Icon: LayoutDashboard, title: 'Staff dashboard', sub: 'Care team, quality leads and administrators' },
    { to: '/my-care', Icon: UserRound, title: 'Patient sign-in', sub: 'See your own care and next steps' },
  ];
  return (
    <div ref={box} className={`relative ${full ? 'w-full' : ''}`}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-yellow px-4 py-2.5 text-[13px] font-bold text-ink transition-all duration-200 hover:-translate-y-px hover:shadow-[0_10px_18px_-8px_rgba(143,211,234,0.8)] active:scale-[0.97] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50 ${full ? 'w-full py-3.5 text-sm' : ''}`}>
        <LogIn className="h-4 w-4" />Sign in
        <span className={`flex h-5 w-5 items-center justify-center rounded-md bg-night text-yellow transition-transform duration-300 ${open ? 'rotate-180' : ''}`}><ChevronDown className="h-3.5 w-3.5" strokeWidth={3} /></span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: up ? 10 : -10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: up ? 8 : -8, scale: 0.97 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className={`bg-violet-night absolute z-50 w-[min(19rem,calc(100vw-2rem))] rounded-xl border-2 border-white p-2 text-white shadow-[0_28px_50px_-18px_rgba(6,27,44,0.85)] ${up ? 'bottom-full mb-2 origin-bottom-right' : 'top-full mt-2 origin-top-right'} end-0`}>
            <p className="px-2 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-yellow">Who is signing in?</p>
            <div className="space-y-1.5">
              {items.map(({ to, Icon, title, sub }, i) => (
                <motion.div key={title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 + i * 0.05 }}>
                  <Link role="menuitem" to={to} reloadDocument={to === '/demo'} onClick={() => { setOpen(false); onNavigate?.(); }} className="group/item flex items-center gap-3 rounded-lg bg-white/10 p-2.5 transition-colors hover:bg-yellow hover:text-ink">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-yellow text-ink transition-colors group-hover/item:bg-night group-hover/item:text-yellow"><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{title}</span><span className="block text-[11px] leading-4 opacity-70">{sub}</span></span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover/item:-translate-y-0.5 group-hover/item:translate-x-0.5" />
                  </Link>
                </motion.div>
              ))}
            </div>
            <p className="px-2 pb-1 pt-2.5 text-[10px] leading-4 text-white/55">Sign in only. Accounts are created by your administrator or care team.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}