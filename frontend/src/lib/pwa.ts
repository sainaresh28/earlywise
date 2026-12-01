import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/* Progressive web app state, kept outside React so it can start listening before the first render.
   `beforeinstallprompt` fires once, early, and is lost if nobody is listening, so initPwa() runs from main.tsx. */

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
export interface PwaState { canInstall: boolean; ios: boolean; installed: boolean; online: boolean; updateReady: boolean; offlineReady: boolean; dismissed: boolean }

export const isStandalone = (): boolean => {
  if (typeof window === 'undefined') return false;
  const mq = (q: string) => window.matchMedia?.(q).matches;
  return Boolean(mq('(display-mode: standalone)') || mq('(display-mode: fullscreen)') || mq('(display-mode: minimal-ui)') || mq('(display-mode: window-controls-overlay)') || (navigator as Navigator & { standalone?: boolean }).standalone === true);
};
/** iPhone and iPad have no install prompt: the app is added from the Share menu. iPadOS reports itself as a Mac with a touch screen. */
const isIos = (): boolean => typeof navigator !== 'undefined' && (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let deferred: InstallEvent | null = null;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let state: PwaState = { canInstall: false, ios: false, installed: isStandalone(), online: typeof navigator === 'undefined' ? true : navigator.onLine, updateReady: false, offlineReady: false, dismissed: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<PwaState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

let started = false;
export function initPwa(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  set({ ios: isIos() && !isStandalone() });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; set({ canInstall: true }); });
  window.addEventListener('appinstalled', () => { deferred = null; set({ canInstall: false, installed: true, ios: false }); });
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', (e) => { if (e.matches) set({ installed: true, canInstall: false, ios: false }); });
  // Production only: the plugin does not register a worker during `npm run dev`.
  updateSW = registerSW({ immediate: true, onNeedRefresh: () => set({ updateReady: true }), onOfflineReady: () => set({ offlineReady: true }) });
}

/** Opens the browser's own install dialog. Resolves true if the person accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const ev = deferred; deferred = null; set({ canInstall: false });
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  if (outcome === 'accepted') set({ installed: true });
  return outcome === 'accepted';
}
/** "Not now": hides the install offer (header button and banner) until the page is refreshed. Nothing is stored, so it comes back on every reload. */
export const dismissInstall = (): void => set({ dismissed: true });
export const applyUpdate = (): void => { void updateSW?.(true); };
export const clearUpdate = (): void => set({ updateReady: false });
export const clearOfflineReady = (): void => set({ offlineReady: false });

export function usePwa(): PwaState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}