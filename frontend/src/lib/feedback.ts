/* Sound + haptics + tap ripple, as one global layer.
   - Sounds are synthesised with the Web Audio API (no audio files to download).
   - Haptics use the Vibration API where it exists (Android browsers) and a hidden iOS "switch" input as a best-effort fallback.
   - Everything starts from a real click, because browsers only allow audio and vibration after a user gesture.
   - Off switch: localStorage 'ew.fx' = 'off'  (or call setFeedbackEnabled(false)). Silent inside the guided demo, which has its own voiceover. */

export type FxKind = 'tap' | 'nav' | 'toggle' | 'open' | 'success';

const KEY = 'ew.fx';
let enabled = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
export const isFeedbackEnabled = (): boolean => enabled;
export function setFeedbackEnabled(on: boolean): void {
  enabled = on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage unavailable: keep in memory */ }
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
function audio(): AudioContext | null {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined); return ctx; }
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { ctx = null; }
  return ctx;
}

/** One short blip: a sine/triangle that glides from `from` to `to` Hz with a fast attack and an exponential fade. */
function blip(c: AudioContext, at: number, from: number, to: number, dur: number, peak: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(master ?? c.destination);
  o.start(at); o.stop(at + dur + 0.02);
}

const sounds: Record<FxKind, (c: AudioContext, t: number) => void> = {
  tap: (c, t) => blip(c, t, 520, 330, 0.07, 0.16),
  toggle: (c, t) => { blip(c, t, 420, 640, 0.06, 0.14, 'triangle'); },
  nav: (c, t) => { blip(c, t, 360, 540, 0.09, 0.15); blip(c, t + 0.05, 540, 760, 0.1, 0.1, 'triangle'); },
  open: (c, t) => { blip(c, t, 300, 620, 0.14, 0.14, 'triangle'); },
  success: (c, t) => { blip(c, t, 523, 523, 0.12, 0.14); blip(c, t + 0.09, 659, 659, 0.12, 0.13); blip(c, t + 0.18, 784, 784, 0.2, 0.12); },
};

const patterns: Record<FxKind, number | number[]> = { tap: 8, toggle: 12, nav: 14, open: 16, success: [10, 40, 18] };

let iosLabel: HTMLLabelElement | null = null;
function haptic(kind: FxKind) {
  if (typeof navigator.vibrate === 'function') { try { navigator.vibrate(patterns[kind]); } catch { /* blocked */ } return; }
  // iOS Safari 17.4+: toggling a native switch input gives a light tap. Best effort; harmless where unsupported.
  try {
    if (!iosLabel) {
      iosLabel = document.createElement('label');
      iosLabel.setAttribute('aria-hidden', 'true');
      iosLabel.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', ''); input.tabIndex = -1;
      iosLabel.appendChild(input); document.body.appendChild(iosLabel);
    }
    iosLabel.click();
  } catch { /* unsupported */ }
}

let last = 0;
export function feedback(kind: FxKind = 'tap'): void {
  if (!enabled || document.hidden || document.documentElement.classList.contains('ew-demo')) return;
  const now = performance.now();
  if (now - last < 45) return; // one click can bubble through several handlers
  last = now;
  haptic(kind);
  const c = audio();
  if (c && master) sounds[kind](c, c.currentTime + 0.005);
}

/* ---------- Tap ripple: a soft ring at the pointer, drawn on top of the page, never inside it (so no layout or React tree is touched) ---------- */
function ripple(x: number, y: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = document.createElement('span');
  r.className = 'ew-ripple'; r.setAttribute('aria-hidden', 'true');
  r.style.left = `${x}px`; r.style.top = `${y}px`;
  r.addEventListener('animationend', () => r.remove(), { once: true });
  document.body.appendChild(r);
}

const INTERACTIVE = 'button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="switch"], summary, label[for], input[type="checkbox"], input[type="radio"], select';
const isDisabled = (el: Element) => (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true';

function kindFor(el: Element): FxKind {
  const role = el.getAttribute('role');
  if (role === 'tab' || role === 'switch' || role === 'option' || el.matches('input[type="checkbox"], input[type="radio"], label[for], summary')) return 'toggle';
  if (el instanceof HTMLAnchorElement && el.origin === window.location.origin && el.target !== '_blank') return 'nav';
  return 'tap';
}

/** Wire everything up once. Returns a cleanup function. */
export function installFeedback(): () => void {
  const onDown = (e: PointerEvent) => {
    if (!enabled) return;
    const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
    if (el && !isDisabled(el)) ripple(e.clientX, e.clientY);
  };
  const onClick = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
    if (!el || isDisabled(el)) return;
    if (el.closest('.ew-no-fx')) return;
    feedback(kindFor(el));
  };
  // Dialogs, sheets and menus that appear get a soft "open" cue.
  const seen = new WeakSet<Element>();
  const mo = new MutationObserver((records) => {
    for (const rec of records) rec.addedNodes.forEach((n) => {
      if (!(n instanceof Element)) return;
      const d = n.matches('[role="dialog"]') ? n : n.querySelector('[role="dialog"]');
      if (d && !seen.has(d)) { seen.add(d); feedback('open'); }
    });
  });
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerdown', onDown, { capture: true, passive: true });
  document.addEventListener('click', onClick, { capture: true, passive: true });
  return () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('click', onClick, true); mo.disconnect(); };
}
