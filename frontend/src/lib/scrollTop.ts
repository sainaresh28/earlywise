import type Lenis from 'lenis';

/* The smooth-scroll engine keeps its own target position, so a plain window.scrollTo can be overridden by it.
   App.tsx registers the instance here and every "go to the top" goes through scrollToTop(). */
let engine: Lenis | null = null;
export function registerScrollEngine(l: Lenis | null) { engine = l; }

export function scrollToTop(smooth = false) {
  if (engine) engine.scrollTo(0, { immediate: !smooth, force: true });
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : ('instant' as ScrollBehavior) });
  if (!smooth) { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }
}
