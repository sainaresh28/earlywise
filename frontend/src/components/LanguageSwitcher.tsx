import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { applyLanguage, currentLanguage, isOnline, LANGUAGES, restoreLanguage } from '@/lib/googleTranslate';
import { useMode } from '@/lib/mode';
import { useSession } from '@/lib/session';

const CONSENT_KEY = 'ew.translate.consent';
const short = (code: string) => code.split('-')[0].toUpperCase();

/** Top-bar language menu. Uses Google Translate for the whole site, online only.
 *  A code chip + caption trigger opens a tile grid of languages written in their own script. */
export function LanguageSwitcher({ size = 'md', align = 'end' }: { size?: 'md' | 'lg' | 'compact'; align?: 'start' | 'end' }) {
  const [lang, setLang] = useState(currentLanguage());
  const [online, setOnline] = useState(isOnline());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mode = useMode(); const session = useSession(); const path = useLocation().pathname;
  const inStaffWorkspace = mode === 'real' && Boolean(session) && !path.startsWith('/p/') && !path.startsWith('/my-care') && !path.startsWith('/verify');
  const lg = size === 'lg'; const compact = size === 'compact';
  const up = align === 'start'; // mobile menus: open upward so the panel never runs off the bottom of the screen
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    void restoreLanguage();
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const choose = async (code: string) => {
    setError(null); setOpen(false);
    if (code === lang) return;
    if (code !== 'en' && inStaffWorkspace && sessionStorage.getItem(CONSENT_KEY) !== '1') {
      const ok = window.confirm('Translation uses Google Translate. While it is on, the text shown on screen, which can include patient information, is sent to Google. Patient names are excluded, but notes and other text are not.\n\nContinue?');
      if (!ok) return;
      sessionStorage.setItem(CONSENT_KEY, '1');
    }
    setBusy(true);
    try { await applyLanguage(code); setLang(code); } catch (e) { setError(e instanceof Error ? e.message : 'Could not change language.'); setLang(currentLanguage()); } finally { setBusy(false); }
  };

  return (
    <div ref={box} translate="no" className="notranslate relative">
      <button type="button" disabled={!online || busy} aria-haspopup="listbox" aria-expanded={open} aria-label={`Site language: ${current.label}`} onClick={() => setOpen((o) => !o)}
        title={online ? 'Translate the whole site with Google Translate (machine translation, online only)' : 'Translation needs an internet connection'}
        className={`group flex items-center gap-2.5 rounded-lg border border-night/10 bg-white pe-2 ps-1.5 text-start shadow-[0_6px_14px_-8px_rgba(10,42,67,0.55)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_10px_18px_-8px_rgba(10,42,67,0.65)] focus:outline-none focus-visible:ring-4 focus-visible:ring-night/30 disabled:cursor-not-allowed disabled:opacity-60 ${lg ? 'h-11 w-44 py-1' : compact ? 'h-9 w-auto gap-2 py-0.5 2xl:w-36 2xl:gap-2.5' : 'h-9 w-36 py-0.5'}`}>
        <span className={`relative flex shrink-0 items-center justify-center rounded-md bg-night font-display font-extrabold text-yellow ${lg ? 'h-9 w-9 text-sm' : 'h-7 w-7 text-xs'} ${busy ? 'animate-pulse' : ''}`}>
          {short(current.code)}
          <Globe aria-hidden className="absolute -end-1 -top-1 h-3.5 w-3.5 rounded-[3px] bg-yellow p-[1px] text-night transition-transform duration-500 group-hover:rotate-[360deg]" />
        </span>
        <span className={`min-w-0 flex-1 leading-tight ${compact ? 'hidden 2xl:block' : ''}`}>
          <span className="block text-[8.5px] font-bold uppercase tracking-[0.16em] text-muted">Language</span>
          <span className={`block truncate font-bold text-ink ${lg ? 'text-[13px]' : 'text-xs'}`}>{current.native}</span>
        </span>
        <span className={`flex shrink-0 items-center justify-center rounded-md bg-yellow text-ink transition-transform duration-300 ${lg ? 'h-6 w-6' : 'h-5 w-5'} ${compact ? '2xl:ms-0' : ''} ${open ? 'rotate-180' : ''}`}><ChevronDown className="h-3.5 w-3.5" strokeWidth={3} /></span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div role="listbox" aria-label="Site language" initial={{ opacity: 0, y: up ? 10 : -10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: up ? 8 : -8, scale: 0.97 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className={`bg-violet-night absolute z-50 w-[min(19.5rem,calc(100vw-2rem))] rounded-xl border-2 border-white p-2 text-white shadow-[0_28px_50px_-18px_rgba(6,27,44,0.85)] ${up ? 'bottom-full mb-2 origin-bottom-left' : 'top-full mt-2 origin-top-right'} ${align === 'end' ? 'end-0' : 'start-0'}`}>
            <div className="flex items-center justify-between px-2 pb-2 pt-1">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-yellow"><Globe className="h-3.5 w-3.5" />Pick your language</span>
              <span className="rounded-[4px] bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/70">{LANGUAGES.length}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {LANGUAGES.map((l, i) => {
                const on = l.code === lang;
                return (
                  <motion.button key={l.code} type="button" role="option" aria-selected={on} lang={l.code} onClick={() => void choose(l.code)}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 + i * 0.022, duration: 0.2 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                    className={`relative flex min-h-[3.1rem] flex-col justify-center overflow-hidden rounded-lg px-3 py-2 text-start transition-colors ${on ? 'bg-yellow text-ink' : 'bg-white/10 text-white hover:bg-white/20'}`}>
                    <span dir="auto" className="truncate font-display text-[15px] font-bold leading-tight">{l.native}</span>
                    <span className={`text-[10px] font-semibold uppercase tracking-wide ${on ? 'text-ink/70' : 'text-white/55'}`}>{l.label}</span>
                    {on && <span className="absolute end-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-[4px] bg-night text-yellow"><Check className="h-3 w-3" strokeWidth={3.5} /></span>}
                  </motion.button>
                );
              })}
            </div>
            <p className="px-2 pb-1 pt-2.5 text-[10px] leading-4 text-white/55">Machine translation by Google. Online only. Check anything clinical with a person.</p>
          </motion.div>
        )}
      </AnimatePresence>

      {(error || !online) && <p role="status" className="absolute end-0 top-full z-50 mt-2 w-64 rounded-xl border border-line bg-white p-3 text-xs leading-5 text-ink shadow-soft">{error ?? 'You are offline. Translation needs an internet connection, so the site stays in English.'}</p>}
    </div>
  );
}