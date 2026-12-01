import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronLeft, FileSpreadsheet, ChevronRight, ListOrdered, Pause, Play, RotateCcw, X } from 'lucide-react';
import { request, type ReqOpts } from '@/api/http';
import { setDemoSession, type Session } from '@/lib/session';
import { setPortalToken } from '@/api/portal';
import { DEMO_PORTAL_TOKEN, PEOPLE, resetDemoDb } from './backend';
import { audioUrl, narration } from './narration';
import { CAST, CHAPTERS, STEPS, story, type Ctx, type Find, type Step, type Who } from './steps';

const EASE = [0.22, 1, 0.36, 1] as const;
const SPEEDS = [1, 1.5, 2];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
const duration = (st: Step) => Math.min(14000, Math.max(6200, 3600 + st.body.length * 36));

const sessionFor = (k: keyof typeof PEOPLE): Session => ({ accessToken: 'demo', refreshToken: 'demo', user: { ...PEOPLE[k]!, mustChangePassword: false, telegramLinked: true, notifyEmail: true, notifyTelegram: true } });
const actAs = (who: Who) => setDemoSession(who in PEOPLE ? sessionFor(who as keyof typeof PEOPLE) : null);
/** Called before the first render so the staff dashboard has someone signed in. */
export const bootSession = () => actAs('nadia');
const leave = () => { setPortalToken(null); window.location.assign('/'); };
const routeOf = (st: Step) => st.route.replace('{a}', story.a).replace('{b}', story.b).replace('{atok}', `tok-${story.a}`);

/* Finding things on the real pages: by visible text, or by selector. Nothing in the app is changed to support this. */
const visible = (e: HTMLElement) => e.offsetWidth > 0 && e.offsetHeight > 0;
/** Does this element look like a card, tile or panel? (a visible fill, border or shadow, and a sensible size) */
function looksLikeCard(n: HTMLElement): boolean {
  if (n.offsetWidth < 120 || n.offsetHeight < 40) return false;
  const cs = getComputedStyle(n); const bg = cs.backgroundColor;
  const fill = !/^(rgba\(0, 0, 0, 0\)|transparent|rgb\(255, 255, 255\))$/.test(bg);
  const border = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
  return fill || border || cs.boxShadow !== 'none';
}
/** The panel a piece of text lives in: the nearest ancestor that looks like a card, never the whole page. */
function closestCard(e: HTMLElement): HTMLElement {
  const main = document.querySelector('main');
  for (let n: HTMLElement | null = e; n && n !== main && n !== document.body; n = n.parentElement) if (looksLikeCard(n)) return n;
  return e.parentElement && e.parentElement !== main ? e.parentElement : e;
}
function find(f?: Find): HTMLElement | null {
  if (!f) return null;
  const q = typeof f === 'string' ? { text: f } : f;
  if ('sel' in q) { try { const e = document.querySelector<HTMLElement>(q.sel); return e && visible(e) ? e : null; } catch { return null; } }
  const needle = q.text.toLowerCase(); let hit: HTMLElement | null = null;
  const scan = (root: ParentNode, skipChrome: boolean) => {
    for (const n of Array.from(root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,button,a,label,p,span,div,li,th,td,summary'))) {
      if (n.closest('[data-tour-ui]') || !visible(n) || (skipChrome && n.closest('nav,aside,header'))) continue;
      const t = (n.textContent ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (q.exact ? t !== needle : !t.includes(needle)) continue;
      if (!q.exact && Array.from(n.children).some((c) => (c.textContent ?? '').toLowerCase().includes(needle))) continue;
      return n;
    }
    return null;
  };
  /* The page's own content first; only then the rest of the screen (drawers and dialogs sit outside it), never the sidebar. */
  const main = document.querySelector('main');
  hit = (main && scan(main, false)) || scan(document.body, true);
  if (!hit) return null;
  let e: HTMLElement = hit; for (let i = 0; i < (q.up ?? 0) && e.parentElement; i++) e = e.parentElement;
  return q.card ? closestCard(e) : e;
}
/** Pick a sweet, natural Indian-English female voice if the browser has one, otherwise the best English voice. */
function pickVoice(name?: string | null): SpeechSynthesisVoice | null {
  const all = window.speechSynthesis.getVoices();
  if (name) { const v = all.find((x) => x.name === name); if (v) return v; }
  const indian = all.filter((v) => /en[-_]IN/i.test(v.lang) || /India/i.test(v.name));
  const women = indian.filter((v) => !/Ravi|Rishi|Prabhat|Madhur|Aarav|Male/i.test(v.name)); const pool = women.length ? women : indian;
  for (const re of [/Neerja/i, /Veena/i, /Heera/i, /Kalpana/i, /Google.*India|English India/i]) { const v = pool.find((x) => re.test(x.name)); if (v) return v; }
  if (pool[0]) return pool[0];
  const en = all.filter((v) => /^en/i.test(v.lang));
  for (const re of [/Google UK English Female/i, /Samantha/i, /Microsoft (Aria|Jenny|Sonia|Libby)/i, /Google US English/i, /Natural/i]) { const v = en.find((x) => re.test(x.name)); if (v) return v; }
  return en.find((v) => v.default) ?? en[0] ?? null;
}
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
interface Rect { x: number; y: number; w: number; h: number }
const rectOf = (e: HTMLElement): Rect => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

export function TourController() {
  const nav = useNavigate(); const loc = useLocation(); const qc = useQueryClient(); const reduce = !!useReducedMotion();
  const [started, setStarted] = useState(false); const [i, setI] = useState(0); const [playing, setPlaying] = useState(true); const [speed, setSpeed] = useState(1);
  const [ready, setReady] = useState(false); const [menu, setMenu] = useState(false); const [seen, setSeen] = useState<Set<number>>(new Set());
  const [rect, setRect] = useState<Rect | null>(null); const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null); const [pressing, setPressing] = useState(0);
  const [chip, setChip] = useState<string | null>(null); const [carry, setCarry] = useState<string | null>(null); const [toast, setToast] = useState<{ text: string; kind: 'work' | 'ok' } | null>(null); const zoomed = useRef<{ el: HTMLElement; transform: string; transition: string; origin: string } | null>(null);
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight }); const [prev, setPrev] = useState<Who>('nadia');
  const [more, setMore] = useState(false); const [sheetH, setSheetH] = useState(230); const sheet = useRef<HTMLDivElement>(null);
  const voice = true; /* the narration always plays */
  const voiceName: string | null = null; /* automatic voice */
  const audioRef = useRef<HTMLAudioElement | null>(null); const players = useRef<HTMLAudioElement[]>([]); const missing = useRef<Set<number>>(new Set()); const readyRef = useRef(false); const voiceRef = useRef(true); const [busy, setBusy] = useState(false);
  const gate = useRef({ bar: false, speech: true, drive: false }); const speedRef = useRef(1); const playingRef = useRef(true); const nextRef = useRef<() => void>(() => undefined);
  const run = useRef(0); const el = useRef<HTMLElement | null>(null); const locRef = useRef(loc.pathname); locRef.current = loc.pathname;
  const step = STEPS[i]!; const last = STEPS.length - 1; const mobile = vp.w < 768;

  const ctx: Ctx = useMemo(() => ({ call: async <T,>(who: Who, path: string, opts?: ReqOpts) => { actAs(who); return request<T>(path, opts); } }), []);

  /* Phones: the explainer is a bottom sheet. Reserve its height so page content can scroll clear of it. */
  useEffect(() => {
    const node = sheet.current; if (!started || vp.w >= 768 || !node) { document.body.style.paddingBottom = ''; return; }
    const apply = () => { const h = node.offsetHeight; setSheetH(h); document.body.style.paddingBottom = `${h + 12}px`; };
    apply(); const ro = new ResizeObserver(apply); ro.observe(node); return () => { ro.disconnect(); document.body.style.paddingBottom = ''; };
  }, [started, vp.w, i, more]);
  useEffect(() => { setMore(false); }, [i]);
  useEffect(() => { const on = () => setVp({ w: window.innerWidth, h: window.innerHeight }); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);

  /** Zoom: the real element grows slightly in place and the spotlight follows it. Nothing is copied, so any component works. */
  const unzoom = useCallback(() => { const z = zoomed.current; if (z) { z.el.style.transform = z.transform; z.el.style.transformOrigin = z.origin; setTimeout(() => { if (zoomed.current?.el !== z.el) z.el.style.transition = z.transition; }, 700); zoomed.current = null; } }, []);
  const zoomIn = useCallback((e: HTMLElement) => {
    if (reduce || window.innerWidth < 768) return; const r = e.getBoundingClientRect(); if (r.width < 60) return;
    const k = r.height > window.innerHeight * 0.5 || r.width > window.innerWidth * 0.7 ? 1.03 : r.width < window.innerWidth * 0.3 ? 1.12 : r.width < window.innerWidth * 0.5 ? 1.08 : 1.05;
    zoomed.current = { el: e, transform: e.style.transform, transition: e.style.transition, origin: e.style.transformOrigin };
    e.style.transition = 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)'; e.style.transformOrigin = 'center center'; e.style.transform = `${e.style.transform ? `${e.style.transform} ` : ''}scale(${k})`;
  }, [reduce]);
  useEffect(() => () => unzoom(), [unzoom]);

  /** A button visibly takes a press: it lifts, dips and springs back, with a ring of light. */
  const pressFx = (e: HTMLElement) => { if (reduce || !e.animate) return; e.animate([{ transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,214,0,0)' }, { transform: 'scale(1.07)', boxShadow: '0 0 0 9px rgba(255,214,0,0.5)', offset: 0.34 }, { transform: 'scale(0.9)', boxShadow: '0 0 0 3px rgba(255,214,0,0.8)', offset: 0.62 }, { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,214,0,0)' }], { duration: 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); };
  /** The result of an action slides and fades in, so you see it appear. */
  const revealFx = (e: HTMLElement) => { if (reduce || !e.animate) return; e.animate([{ opacity: 0, transform: 'translateY(34px) scale(0.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 800, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }); };
  const waitFor = async (f: Find, ms: number, alive: () => boolean) => { for (let k = 0; k < ms / 80; k++) { const e = find(f); if (e) return e; await sleep(80); if (!alive()) return null; } return null; };

  /** Bring the real page into the state the step needs, then point at the real element. */
  const enter = useCallback(async (n: number, opts: { silent?: boolean } = {}) => {
    const token = ++run.current; const st = STEPS[n]!; const alive = () => token === run.current;
    setReady(false); unzoom(); setPressing(0); el.current = null;
    if (!opts.silent) setRect(null);
    if (st.run) { try { await st.run(ctx); } catch (e) { console.warn('demo step', n, e); } }
    if (!alive()) return;
    if (opts.silent) return;
    const to = routeOf(st); const staff = st.who in PEOPLE; setPrev((p) => (p === st.who ? p : st.who));
    if (to.startsWith('/my-care')) setPortalToken(DEMO_PORTAL_TOKEN);
    if (staff) { actAs(st.who); if (locRef.current !== to) nav(to); } else { if (locRef.current !== to) nav(to); await sleep(60); actAs(st.who); }
    await qc.invalidateQueries(); await sleep(220); if (!alive()) return;
    if (st.prep) { try { await st.prep(); } catch (e) { console.warn('demo prep', n, e); } await sleep(250); if (!alive()) return; }
    if (st.chip) { setChip(st.chip); setTimeout(() => setChip((c) => (c === st.chip ? null : c)), 2600); }
    let target: HTMLElement | null = null;
    for (let k = 0; k < 24 && !target; k++) { target = find(st.target); if (!target && k === 4 && st.open) find(st.open)?.click(); if (!target) await sleep(80); if (!alive()) return; }
    if (!target && st.target) console.warn(`[tour] step ${n + 1} ("${st.title}"): could not find its target`, st.target);
    el.current = target;
    if (target) {
      const r = target.getBoundingClientRect(); const phone = window.innerWidth < 768;
      const top = 64; const bottom = window.innerHeight - (phone ? (sheet.current?.offsetHeight ?? 230) + 12 : 0); const avail = bottom - top;
      const want = phone ? (r.height <= avail ? top + (avail - r.height) / 2 : top) : Math.max(80, window.innerHeight / 2 - Math.min(r.height, window.innerHeight * 0.5) / 2 - 40);
      window.scrollTo({ top: window.scrollY + r.top - want, behavior: reduce ? 'auto' : 'smooth' }); await sleep(reduce ? 50 : 420); if (!alive()) return;
      setSeen((s) => new Set(s).add(n));
    }
    if (st.click) {
      const c = find(st.click) ?? target;
      if (c) {
        const aim = (r: Rect) => ({ x: r.x + Math.min(r.w * 0.7, r.w - 12), y: r.y + Math.min(r.h * 0.55, r.h - 8) });
        if (st.drag && !reduce) { setCursor({ x: window.innerWidth * 0.1, y: window.innerHeight * 0.7 }); setCarry(st.drag); await sleep(450); if (!alive()) return; }   // a file is picked up and carried in
        setCursor(aim(rectOf(c))); await sleep(reduce ? 100 : st.drag ? 1500 : 1050); if (!alive()) return;
        pressFx(c); await sleep(reduce ? 60 : 380); if (!alive()) return;                                                                                           // the press
        setPressing((p) => p + 1); setCarry(null);
        if (st.act) { try { await st.act(c); } catch (e) { console.warn('demo act', n, e); } } else c.click();
        if (st.then) setToast({ text: st.working ?? 'Working…', kind: 'work' });
        await sleep(450); await qc.invalidateQueries(); await sleep(reduce ? 50 : st.then ? 700 : 300); if (!alive()) return;
        if (st.then) {
          const res = await waitFor(st.then, 3500, alive); if (!alive()) return;
          if (res) { const r = res.getBoundingClientRect(); const phone = window.innerWidth < 768; const top = 64; const bottom = window.innerHeight - (phone ? (sheet.current?.offsetHeight ?? 230) + 12 : 90); window.scrollTo({ top: window.scrollY + r.top - (r.height <= bottom - top ? top + (bottom - top - r.height) / 2 : top), behavior: reduce ? 'auto' : 'smooth' }); revealFx(res); el.current = res; await sleep(reduce ? 50 : 700); }
        } else if (st.target) el.current = find(st.target) ?? el.current;
        if (st.done) { setToast({ text: st.done, kind: 'ok' }); setTimeout(() => setToast(null), 2200); } else setToast(null);
      }
    } else if (target) { const r = rectOf(target); setCursor({ x: r.x + Math.min(r.w * 0.7, r.w - 14), y: r.y + Math.min(r.h * 0.5, r.h - 10) }); }
    else setCursor(null);
    if (!alive()) return;
    const e = el.current; if (st.target && e && st.zoom !== false) zoomIn(e);
    setReady(true);
  }, [ctx, nav, qc, reduce, unzoom, zoomIn]);

  /** Back and jumps rebuild the story from the start, silently, so the app is always in the state the step expects. */
  const jump = useCallback(async (n: number) => {
    const to = Math.max(0, Math.min(last, n)); const token = ++run.current;
    if (to === i + 1) { await enter(to); setI(to); return; }
    setBusy(true); setReady(false); setRect(null); unzoom(); setCursor(null); setCarry(null); setToast(null); resetDemoDb(); qc.clear();
    story.a = 'EW-2001'; story.b = 'EW-2002';
    for (let k = 0; k < to; k++) { const st = STEPS[k]!; if (st.run) { try { await st.run(ctx); } catch (e) { console.warn('demo replay', k, e); } } if (st.effect) { try { await st.effect(ctx); } catch (e) { console.warn('demo effect', k, e); } } }
    if (token !== run.current) return;
    setBusy(false); setI(to); await enter(to);
  }, [ctx, enter, i, last, qc, unzoom]);
  const go = (n: number) => { if (n === i) return; setI(Math.max(0, Math.min(last, n))); void (n === i + 1 ? enter(n) : jump(n)); };
  const restart = () => { setStarted(true); setPlaying(true); void jump(0); setI(0); };

  useEffect(() => { if (started && i === 0 && !ready) void enter(0); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [started]);

  /* Keep the spotlight glued to the real element, whatever scrolls or re-renders. */
  useEffect(() => {
    if (!started) return; let raf = 0;
    const tick = () => { const e = el.current; if (e && e.isConnected) { const r = rectOf(e); setRect((o) => (o && Math.abs(o.x - r.x) < 0.5 && Math.abs(o.y - r.y) < 0.5 && Math.abs(o.w - r.w) < 0.5 && Math.abs(o.h - r.h) < 0.5 ? o : r)); } raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [started]);

  /* Hands off: while the tour runs the visitor cannot scroll, click or tab into the page. Only the tour controls respond.
     The tour itself still scrolls the page for them (window.scrollTo is not user input, so it is not blocked). */
  useEffect(() => {
    const inCtl = (t: EventTarget | null) => t instanceof Element && !!t.closest('[data-tour-control]');
    const block = (e: Event) => { if (!inCtl(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); } };
    const scrollKeys = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown']);
    const key = (e: KeyboardEvent) => { const typing = inCtl(e.target) && /^(SELECT|INPUT|TEXTAREA)$/.test((e.target as Element).tagName); if (scrollKeys.has(e.key) && !typing) e.preventDefault(); };
    const focus = (e: FocusEvent) => { if (!inCtl(e.target) && e.target instanceof HTMLElement) e.target.blur(); };
    const opt = { passive: false, capture: true } as const;
    window.addEventListener('wheel', block, opt); window.addEventListener('touchmove', block, opt);
    window.addEventListener('keydown', key, true); window.addEventListener('focusin', focus, true);
    return () => { window.removeEventListener('wheel', block, opt); window.removeEventListener('touchmove', block, opt); window.removeEventListener('keydown', key, true); window.removeEventListener('focusin', focus, true); };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
      else if (!started) { if (e.key === 'Enter') setStarted(true); }
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); } else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });

  const next = () => { if (i < last) go(i + 1); else setPlaying(false); };
  nextRef.current = next; speedRef.current = speed; playingRef.current = playing; readyRef.current = ready; voiceRef.current = voice;
  /** The step moves on when its progress bar has run out and, if the voice is on, the narration has finished too. */
  /** With a voice, the narration sets the pace: when it ends, the next step begins almost at once, so it flows. */
  const settle = () => { setTimeout(() => { if (gate.current.drive && gate.current.speech && playingRef.current && readyRef.current && voiceRef.current) { gate.current.speech = false; nextRef.current(); } }, 250); };
  const barDone = () => { gate.current.bar = true; if (!gate.current.drive) nextRef.current(); };


  /* Voice-over. It starts the moment a step begins (the screen catches up while she speaks), the next step's audio is
     loaded while the current one plays, and the next step starts as soon as the sentence ends. A recorded file is used when
     there is one (public/voiceover/step-001.mp3 ...), otherwise the browser's own voice. */
  const getPlayers = () => (players.current.length ? players.current : (players.current = [new Audio(), new Audio()]));
  const preload = (n: number) => {
    if (n > last || missing.current.has(n)) return; const p = getPlayers()[n % 2]!; if (p.dataset.n === String(n)) return;
    p.dataset.n = String(n); p.preload = 'auto'; p.onerror = () => { missing.current.add(n); }; p.src = audioUrl(STEPS[n]!); p.load();
  };
  useEffect(() => {
    if (canSpeak) window.speechSynthesis.cancel();
    gate.current = { bar: false, speech: !voice, drive: false };
    if (!started || !voice || busy) return;
    let live = true;
    const finish = () => { if (!live) return; gate.current.speech = true; settle(); };
    const speak = () => {
      if (!live) return; console.info(`[tour] step ${i + 1}: no recording for this wording, using the browser voice. Run: npm run voiceover`); if (!canSpeak) { gate.current.speech = true; return; }
      const synth = window.speechSynthesis; const u = new SpeechSynthesisUtterance(narration(step));
      const v = pickVoice(voiceName); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
      u.rate = Math.min(1.7, 0.95 * speedRef.current); u.pitch = 1.08;
      u.onend = finish; u.onerror = finish; gate.current.drive = true; synth.speak(u); if (!playingRef.current) synth.pause();
    };
    const p = getPlayers()[i % 2]!; audioRef.current = p;
    if (missing.current.has(i)) speak();
    else {
      if (p.dataset.n !== String(i)) { p.dataset.n = String(i); p.src = audioUrl(step); p.load(); }
      try { p.currentTime = 0; } catch { /* not loaded yet */ }
      p.playbackRate = Math.min(1.6, speedRef.current); p.onended = finish;
      p.onerror = () => { missing.current.add(i); p.onerror = null; speak(); };
      gate.current.drive = true;
      p.play().then(() => { if (!playingRef.current) p.pause(); preload(i + 1); }).catch(() => { if (live && !missing.current.has(i)) { missing.current.add(i); gate.current.drive = false; speak(); } });
    }
    return () => { live = false; p.onended = null; p.onerror = null; p.pause(); if (canSpeak) window.speechSynthesis.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, started, voice, voiceName, busy]);
  useEffect(() => { if (ready && gate.current.speech && gate.current.drive) settle(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready]);
  useEffect(() => {
    const a = audioRef.current; if (a && a.dataset.n === String(i)) { if (playing) void a.play().catch(() => undefined); else a.pause(); }
    if (canSpeak) { if (playing) window.speechSynthesis.resume(); else window.speechSynthesis.pause(); }
    if (playing && gate.current.speech && gate.current.drive) settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
  useEffect(() => () => { players.current.forEach((p) => p.pause()); if (canSpeak) window.speechSynthesis.cancel(); }, []);
  const spoken = ([step.chip, step.title, step.body].join(' ').split(/\s+/).length / 2.5 / speed) * 1000 + 1500; const dur = Math.max(duration(step) / speed, voice ? spoken : 0); const person = CAST.find((c) => c.key === step.who) ?? { key: 'public' as Who, name: 'Anyone', role: 'No sign-in needed', ini: 'ANY' };
  const chapterStart = (c: number) => STEPS.findIndex((s) => s.chapter === c);
  const pad = mobile ? 6 : 10;
  const zoneTop = 56; const zoneBottom = vp.h - (mobile ? sheetH + 8 : 90);
  const shown: Rect | null = rect ? (() => { const y1 = Math.max(rect.y, zoneTop); const y2 = Math.min(rect.y + rect.h, zoneBottom); return y2 - y1 > 24 ? { x: Math.max(0, rect.x), y: y1, w: Math.min(rect.w, vp.w - Math.max(0, rect.x)), h: y2 - y1 } : null; })() : null;
  const pointer = cursor ? { x: Math.min(Math.max(cursor.x, 12), vp.w - 40), y: Math.min(Math.max(cursor.y, zoneTop + 8), zoneBottom - 24) } : null;
  const cardW = mobile ? vp.w - 16 : 400;
  const cardPos = useMemo(() => {
    if (mobile) return { x: 8, y: 0 };
    const H = 270; const boxes = [{ x: vp.w - cardW - 20, y: vp.h - H - 96 }, { x: 20, y: vp.h - H - 96 }, { x: vp.w - cardW - 20, y: 84 }, { x: 20, y: 84 }];
    if (!shown) return boxes[0]!;
    const over = (b: { x: number; y: number }) => Math.max(0, Math.min(b.x + cardW, shown.x + shown.w + 12) - Math.max(b.x, shown.x - 12)) * Math.max(0, Math.min(b.y + H, shown.y + shown.h + 12) - Math.max(b.y, shown.y - 12));
    return boxes.reduce((best, b) => (over(b) < over(best) ? b : best), boxes[0]!);
  }, [shown, vp, mobile, cardW]);

  const btn = mobile ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-35' : 'flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35';
  const t = reduce ? { duration: 0.01 } : { duration: 0.7, ease: EASE };

  const explainer = (
    <div data-tour-control className={cx('rounded-2xl border-2 border-white bg-violet-night text-white shadow-[0_28px_60px_-20px_rgba(6,27,44,0.9)]', mobile ? 'p-3' : 'p-4 sm:p-5')}>
      <div className="flex items-center justify-between gap-2"><span className="rounded-md bg-yellow px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink">{CHAPTERS[step.chapter]}</span>{mobile && <span className="min-w-0 flex-1 truncate text-end text-[10px] text-white/70"><b className="text-white">{person.name}</b> · {person.role}</span>}<span className="shrink-0 text-[11px] font-semibold text-white/60">{i + 1}/{STEPS.length}</span></div>
      <div className={cx('mt-3 items-center gap-2 text-[11px] text-white/70', mobile ? 'hidden' : 'flex')}><span className="flex h-6 w-6 items-center justify-center rounded-md bg-yellow text-[10px] font-bold text-ink">{person.ini}</span><span><b className="text-white">{person.name}</b> · {person.role}</span></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
          <h2 className={cx('font-display font-bold leading-snug', mobile ? 'mt-2 text-[15px]' : 'mt-2 text-lg sm:text-xl')}>{step.title}</h2>
          <p onClick={() => mobile && setMore((m) => !m)} className={cx('text-white/80', mobile ? cx('mt-1 text-[12px] leading-[1.45]', !more && 'line-clamp-3') : 'mt-2 text-[13px] leading-6')}>{step.body}</p>
          {mobile && step.body.length > 130 && <button type="button" onClick={() => setMore((m) => !m)} className="mt-0.5 text-[11px] font-bold text-yellow">{more ? 'Show less' : 'Read more'}</button>}
          {step.cta && (
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="/login" className="inline-flex items-center gap-1.5 rounded-lg bg-yellow px-4 py-2.5 text-xs font-bold text-ink">Open the dashboard<ArrowUpRight className="h-4 w-4" /></a>
              <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-4 py-2.5 text-xs font-bold"><RotateCcw className="h-3.5 w-3.5" />Watch again</button>
              <a href="/" className="inline-flex items-center rounded-lg bg-white/15 px-4 py-2.5 text-xs font-bold">Back to home</a>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  const bar = (
    <div data-tour-control className="relative rounded-2xl border border-white/20 bg-night p-1.5 text-white sm:p-2 shadow-[0_24px_50px_-18px_rgba(6,27,44,0.9)]">
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => (i === last && !playing ? restart() : setPlaying((p) => !p))} className={cx('flex items-center justify-center gap-1.5 rounded-lg bg-yellow text-xs font-bold text-ink', mobile ? 'h-8 w-12 shrink-0' : 'h-9 min-w-[5.5rem] px-3')}>{playing ? <><Pause className="h-4 w-4" />{!mobile && 'Pause'}</> : <><Play className="h-4 w-4" />{!mobile && 'Play'}</>}</button>
        <button type="button" className={btn} onClick={() => go(i + 1)} disabled={i === last} aria-label="Next step"><ChevronRight className="h-4 w-4" /></button>
        <div className="mx-1 hidden min-w-0 flex-1 gap-1 sm:flex">{CHAPTERS.map((c, ci) => <button key={c} type="button" title={c} onClick={() => go(chapterStart(ci))} className="h-9 min-w-0 flex-1 rounded-lg px-1 text-start"><span className={cx('block truncate text-[10px] font-bold', ci === step.chapter ? 'text-yellow' : 'text-white/50')}>{c}</span><span className="mt-1 block h-1 overflow-hidden rounded-[2px] bg-white/15"><span className={cx('block h-full rounded-[2px] bg-yellow', ci < step.chapter ? 'w-full' : 'w-0')} />{ci === step.chapter && <span key={`${i}-${speed}-${ready}`} onAnimationEnd={barDone} className="-mt-1 block h-1 origin-left rounded-[2px] bg-yellow" style={{ animation: `tourfill ${dur}ms linear forwards`, animationPlayState: playing && ready ? 'running' : 'paused', transform: ready ? undefined : 'scaleX(0)' }} />}</span></button>)}</div>
        <div className="ms-auto flex shrink-0 gap-1 sm:ms-0 sm:gap-1.5">
          <button type="button" className={cx(btn, 'w-auto min-w-8 px-2 text-[11px] font-bold')} onClick={() => setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]!)}>{speed}x</button>
          <button type="button" className={btn} onClick={() => setMenu((m) => !m)} aria-label="Chapters"><ListOrdered className="h-4 w-4" /></button>
          <button type="button" onClick={() => leave()} aria-label="End tour" title="End tour" className="flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-red-600 px-2.5 text-xs font-bold text-white transition-colors hover:bg-red-700 active:bg-red-800 sm:h-9 sm:px-3"><X className="h-4 w-4" /><span>End Tour</span></button>
        </div>
      </div>
      <div className="mx-1 flex min-w-0 flex-1 gap-1 sm:hidden">{CHAPTERS.map((c, ci) => <span key={c} className="h-1 flex-1 overflow-hidden rounded-[2px] bg-white/15"><span className={cx('block h-full rounded-[2px] bg-yellow', ci < step.chapter ? 'w-full' : 'w-0')} />{ci === step.chapter && <span key={`m-${i}-${speed}-${ready}`} onAnimationEnd={barDone} className="-mt-1 block h-1 origin-left rounded-[2px] bg-yellow" style={{ animation: `tourfill ${dur}ms linear forwards`, animationPlayState: playing && ready ? 'running' : 'paused', transform: ready ? undefined : 'scaleX(0)' }} />}</span>)}</div>
      <AnimatePresence>{menu && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute inset-x-0 bottom-full mb-2 rounded-2xl border border-white/20 bg-night p-2">
          {CHAPTERS.map((c, ci) => <button key={c} type="button" onClick={() => { setMenu(false); setPlaying(true); go(chapterStart(ci)); }} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start text-sm font-semibold', ci === step.chapter ? 'bg-yellow text-ink' : 'hover:bg-white/10')}><span className={cx('flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold', ci === step.chapter ? 'bg-night text-yellow' : 'bg-white/10')}>{ci + 1}</span>{c}</button>)}
        </motion.div>
      )}</AnimatePresence>
    </div>
  );

  return (
    <div data-tour-ui>
      <style>{'@keyframes tourfill{from{transform:scaleX(0)}to{transform:scaleX(1)}}'}</style>
      {/* A transparent shield: the real app stays alive underneath, but visitors cannot knock the story off course. */}
      <div className="fixed inset-0 z-[90]" style={{ cursor: 'default' }} />

      {started && (
        <>
          {/* who is acting now: the cast, with the active person lit */}
          <div className="pointer-events-none fixed inset-x-0 top-1.5 z-[100] flex justify-center px-2">
            <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full border border-white/25 bg-night/95 p-1 text-white shadow-[0_16px_34px_-16px_rgba(6,27,44,0.9)] backdrop-blur">
              {CAST.filter((c) => !mobile || c.key === step.who).map((c) => { const on = c.key === step.who; return <span key={c.key} className={cx('flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[10px] font-semibold transition-all duration-500', on ? 'bg-yellow pe-3 text-ink' : 'text-white/55')}><span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold', on ? 'bg-night text-yellow' : 'bg-white/10')}>{c.ini}</span>{(on || !mobile) && <span className={cx(!on && 'hidden xl:inline')}>{on ? `${c.name} · ${c.role}` : c.name.split(' ')[0]}</span>}</span>; })}
              {step.who === 'public' && <span className="rounded-full bg-yellow px-3 py-1 text-[10px] font-bold text-ink">Public page · no sign-in</span>}
            </div>
          </div>

          <AnimatePresence>{toast && <motion.div key={toast.text} initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-x-0 top-[3.4rem] z-[101] flex justify-center px-3"><span className="inline-flex items-center gap-2 rounded-full border-2 border-white bg-violet-night px-4 py-2 text-xs font-bold text-white shadow-[0_18px_40px_-14px_rgba(6,27,44,0.9)]">{toast.kind === 'work' ? <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-yellow" />{toast.text}</> : <><span className="flex h-4 w-4 items-center justify-center rounded-full bg-yellow text-ink"><Check className="h-3 w-3" strokeWidth={3.5} /></span>{toast.text}</>}</span></motion.div>}</AnimatePresence>
          <AnimatePresence>{chip && <motion.div initial={{ opacity: 0, y: -10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-x-0 top-[18%] z-[100] flex justify-center px-4"><span className="rounded-2xl border-2 border-white bg-violet-night px-4 py-2 text-center font-display text-base font-bold text-yellow shadow-[0_24px_50px_-16px_rgba(6,27,44,0.9)] sm:px-6 sm:py-3 sm:text-3xl">{chip}</span></motion.div>}</AnimatePresence>

          {shown && (
            <>
              <motion.div aria-hidden initial={false} animate={{ x: shown.x - pad, y: shown.y - pad, width: shown.w + pad * 2, height: shown.h + pad * 2 }} transition={t} className="pointer-events-none fixed left-0 top-0 z-[95] rounded-2xl ring-[3px] ring-yellow" style={{ boxShadow: '0 0 0 9999px rgba(20,14,80,0.5)' }}>
                {!reduce && <span className="absolute -inset-1 animate-pulseRing rounded-2xl ring-2 ring-yellow/80" />}
              </motion.div>
            </>
          )}
          {pointer && (
            <motion.div aria-hidden initial={false} animate={{ x: pointer.x, y: pointer.y }} transition={reduce ? { duration: 0.01 } : { duration: 1.1, ease: EASE }} className="pointer-events-none fixed left-0 top-0 z-[110]">
              <AnimatePresence>{carry && <motion.span key="carry" initial={{ opacity: 0, scale: 0.7, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: -5 }} exit={{ opacity: 0, scale: 0.5, y: 10 }} transition={{ duration: 0.3, ease: EASE }} className="absolute left-4 top-5 inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink shadow-[0_16px_34px_-12px_rgba(6,27,44,0.75)]"><FileSpreadsheet className="h-4 w-4 text-night" />{carry}</motion.span>}</AnimatePresence>
              {pressing > 0 && !reduce && <motion.span key={`r${pressing}`} className="absolute -left-5 -top-5 h-10 w-10 rounded-full bg-yellow" initial={{ scale: 0, opacity: 0.9 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.7 }} />}
              <motion.svg key={`c${pressing}`} width="30" height="30" viewBox="0 0 24 24" className="drop-shadow-[0_6px_8px_rgba(20,14,80,0.5)]" initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ duration: 0.25 }}><path d="M3 2l7.6 19 2.6-7.8L21 10.6 3 2z" fill="#0A2A43" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></motion.svg>
            </motion.div>
          )}

          {!mobile && <motion.div aria-live="polite" initial={false} animate={{ x: cardPos.x, y: cardPos.y }} transition={t} className="fixed left-0 top-0 z-[100]" style={{ width: cardW }}>{explainer}</motion.div>}
          {!mobile && <div className="fixed inset-x-0 bottom-4 z-[100] mx-auto w-[min(46rem,calc(100%-2rem))]">{bar}</div>}
          {mobile && <div ref={sheet} className="fixed inset-x-0 bottom-0 z-[100] space-y-1.5 p-1.5" style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))' }}>{explainer}{bar}</div>}
          {!ready && <div className="pointer-events-none fixed inset-x-0 top-14 z-[100] flex justify-center"><span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-night shadow">Loading the next screen…</span></div>}
        </>
      )}

      <AnimatePresence>{!started && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-tour-control className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-night/65 p-4 backdrop-blur-sm">
          <motion.div initial={{ y: 16, scale: 0.97 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }} className="bg-violet-night w-full max-w-xl rounded-3xl border-2 border-white p-5 text-white shadow-[0_40px_80px_-24px_rgba(6,27,44,0.9)] sm:p-7">
            <span className="rounded-md bg-yellow px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink">Guided product tour</span>
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight sm:text-3xl">Watch Patient Zero</h2>
            <p className="mt-3 rounded-xl bg-white/10 p-3 text-sm font-semibold leading-6 text-white">This is a guided tour of our product. Sit back and watch the complete patient flow and how the system works. The tour plays by itself and your screen stays locked while it runs, so only the tour controls respond. You can pause, skip or end it at any time.</p>
            <p className="mt-2 text-sm leading-6 text-white/80">Follow one patient’s screening result through the real EARLYWISE dashboards, each shown as the person who uses it. First it goes wrong in the ways real life makes it go wrong. Then the same case runs the way it should.</p>
            <div className="mt-4 flex flex-wrap gap-1.5">{CAST.map((c) => <span key={c.key} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 py-1 pe-3 ps-1 text-[11px] font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-yellow text-[9px] font-bold text-ink">{c.ini}</span>{c.name.split(' ')[0]} · {c.role}</span>)}</div>
            <p className="mt-4 text-[11px] text-white/60">About {Math.round(STEPS.reduce((a, s) => a + duration(s), 0) / 60000)} minutes · {STEPS.length} steps · invented patients and data. Nothing real is read or changed.</p>
            <div className="mt-5 flex flex-wrap gap-2"><button type="button" autoFocus onClick={() => { if (canSpeak) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance('')); } getPlayers().forEach((p) => { p.src = SILENT; void p.play().then(() => p.pause()).catch(() => undefined); delete p.dataset.n; }); setStarted(true); setPlaying(true); }} className="inline-flex items-center gap-2 rounded-lg bg-yellow px-5 py-3 text-sm font-bold text-ink"><Play className="h-4 w-4" />Start the tour</button><button type="button" onClick={() => leave()} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"><X className="h-4 w-4" />End Tour</button></div>
          </motion.div>
        </motion.div>
      )}</AnimatePresence>
    </div>
  );
}
