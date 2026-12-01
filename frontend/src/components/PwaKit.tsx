import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, RefreshCw, Share, SquarePlus, WifiOff, X } from 'lucide-react';
import { applyUpdate, clearOfflineReady, clearUpdate, dismissInstall, promptInstall, usePwa } from '@/lib/pwa';

/** Shared install logic. The offer shows only when the browser can install the app (or on iPhone and iPad, where it explains
 *  Add to Home Screen), and it disappears for good once the app is installed. */
function useInstallOffer() {
  const { canInstall, ios, installed, dismissed } = usePwa();
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState(false);
  const needsSteps = ios && !canInstall;
  // Testing aid: open any page with ?pwa=preview to force the offer to show (clears the 3-day dismiss too). Clicking Install then shows a notice instead of the browser dialog.
  const preview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pwa') === 'preview';
  const available = preview || (!installed && !dismissed && (canInstall || ios));
  const install = async () => { if (preview && !canInstall && !ios) { window.alert('Preview only: the real browser install dialog appears on the deployed HTTPS site.'); return; } if (needsSteps) { setSteps((v) => !v); return; } setBusy(true); try { await promptInstall(); } finally { setBusy(false); } };
  return { available, needsSteps, busy, steps, setSteps, install, dismiss: dismissInstall };
}

const GREEN_BTN = 'bg-gradient-to-b from-[#5BA774] to-[#2F7D4F] text-white shadow-[0_8px_18px_-8px_rgba(47,125,79,0.9)]';

function IosSteps({ className = '' }: { className?: string }) {
  return (
    <ol className={`space-y-2 text-[12px] leading-5 ${className}`}>
      <li className="flex items-start gap-2"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-night/10 text-[11px] font-bold">1</span><span>Tap the <Share className="inline h-3.5 w-3.5 -translate-y-px text-[#2F7D4F]" /> <b>Share</b> button in your browser.</span></li>
      <li className="flex items-start gap-2"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-night/10 text-[11px] font-bold">2</span><span>Choose <SquarePlus className="inline h-3.5 w-3.5 -translate-y-px text-[#2F7D4F]" /> <b>Add to Home Screen</b>, then <b>Add</b>.</span></li>
    </ol>
  );
}

/** Phones and tablets: a compact green "Install" button that sits right beside the hamburger in the site header. */
export function InstallHeaderButton() {
  const o = useInstallOffer();
  const box = useRef<HTMLDivElement>(null);
  const { steps, setSteps } = o;
  useEffect(() => {
    if (!steps) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setSteps(false); };
    document.addEventListener('pointerdown', down); return () => document.removeEventListener('pointerdown', down);
  }, [steps, setSteps]);
  if (!o.available) return null;
  return (
    <div ref={box} className="relative xl:hidden">
      <motion.button type="button" aria-label="Install the EARLYWISE app" onClick={() => void o.install()} disabled={o.busy} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.6 }} whileTap={{ scale: 0.94 }}
        className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold ring-1 ring-white/25 disabled:opacity-60 ${GREEN_BTN}`}>
        <Download className="h-3.5 w-3.5" strokeWidth={2.5} /><span className="max-[359px]:sr-only">Install</span>
      </motion.button>
      <AnimatePresence>
        {steps && (
          <motion.div role="dialog" aria-label="How to install EARLYWISE" initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.16 }}
            className="absolute end-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] origin-top-right rounded-2xl bg-white p-3.5 text-night shadow-[0_24px_44px_-16px_rgba(6,27,44,0.7)]">
            <p className="mb-2 text-sm font-bold">Install EARLYWISE</p>
            <IosSteps />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Desktop: a small banner centred at the bottom of the screen. Hidden below the width where the header hamburger appears. */
function InstallBanner() {
  const o = useInstallOffer();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 hidden justify-center px-4 xl:flex">
      <AnimatePresence>
        {o.available && (
          <motion.div role="dialog" aria-label="Install the EARLYWISE app" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ type: 'spring', stiffness: 380, damping: 32, delay: 1.2 }}
            className="pointer-events-auto w-full max-w-[26rem] rounded-xl border-2 border-[#4A80AA] bg-white p-2 pe-1.5 text-night shadow-[0_18px_36px_-14px_rgba(6,27,44,0.6)]">
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="" width={36} height={36} draggable={false} className="h-9 w-9 shrink-0 object-contain" />
              <span aria-hidden="true" className="h-7 w-px shrink-0 bg-night/10" />
              <div className="min-w-0 flex-1"><p className="text-[13px] font-bold leading-4">Install EARLYWISE</p><p className="text-[11px] leading-4 text-slate-500">Works offline and opens like an app.</p></div>
              <button type="button" onClick={() => void o.install()} disabled={o.busy} className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-transform hover:-translate-y-px active:scale-[0.97] disabled:opacity-60 ${GREEN_BTN}`}>{o.needsSteps ? 'How to install' : o.busy ? 'Opening…' : 'Install'}</button>
              <button type="button" onClick={o.dismiss} aria-label="Not now" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-night/5 hover:text-night"><X className="h-4 w-4" /></button>
            </div>
            <AnimatePresence initial={false}>
              {o.steps && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><IosSteps className="px-1 pb-1 pt-3" /></motion.div>}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Slides up from the bottom when the connection drops or returns, and once when the app is ready to run offline. */
function StatusBanner() {
  const { online, offlineReady } = usePwa();
  const lift = useInstallOffer().available ? 'xl:pb-20' : '';
  const first = useRef(true);
  const [note, setNote] = useState<'offline' | 'back' | 'ready' | null>(() => (online ? null : 'offline'));
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!online) { setNote('offline'); return; }
    setNote('back'); const t = window.setTimeout(() => setNote(null), 3200); return () => window.clearTimeout(t);
  }, [online]);
  useEffect(() => {
    if (!offlineReady) return;
    setNote((n) => (n === 'offline' ? n : 'ready')); const t = window.setTimeout(() => { setNote((n) => (n === 'ready' ? null : n)); clearOfflineReady(); }, 3800); return () => window.clearTimeout(t);
  }, [offlineReady]);
  const look = note === 'offline' ? { cls: 'bg-amber text-ink', Icon: WifiOff, text: 'You are offline. Pages you have opened and Mock mode still work. Real mode needs a connection.' }
    : note === 'back' ? { cls: 'bg-yellow text-ink', Icon: CheckCircle2, text: 'Back online.' }
    : { cls: 'bg-night text-white', Icon: CheckCircle2, text: 'EARLYWISE is ready to work offline.' };
  return (
    <AnimatePresence>
      {note && (
        <motion.div key={note} role="status" aria-live="polite" initial={{ y: 64, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 64, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex justify-center px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6 ${lift}`}>
          <p className={`pointer-events-auto inline-flex max-w-xl items-center gap-2.5 rounded-xl px-4 py-2.5 text-[13px] font-semibold shadow-[0_18px_36px_-14px_rgba(6,27,44,0.6)] ${look.cls}`}><look.Icon className="h-4 w-4 shrink-0" />{look.text}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** "A new version is ready": the worker has downloaded an update. Reloading applies it, so work in progress is never interrupted. */
function UpdateToast() {
  const { updateReady } = usePwa();
  return (
    <AnimatePresence>
      {updateReady && (
        <motion.div role="alertdialog" aria-label="Update available" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="fixed inset-x-3 z-[65] mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-white bg-night p-3 text-white shadow-[0_24px_48px_-16px_rgba(6,27,44,0.8)] bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-yellow text-ink"><RefreshCw className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-5">A new version is ready.</p>
          <button type="button" onClick={clearUpdate} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-white/70 hover:text-white">Later</button>
          <button type="button" onClick={applyUpdate} className="rounded-lg bg-yellow px-3.5 py-2 text-xs font-bold text-ink active:scale-95">Reload</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PwaKit() { return <><StatusBanner /><UpdateToast /><InstallBanner /></>; }