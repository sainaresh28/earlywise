import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * LensHero: "nothing is lost under the lens".
 *
 * Thousands of screening results (ASCII glyphs) flow left to right through the care-loop stages.
 * At the handoffs some of them leak away and are lost. A magnifier follows the cursor (or patrols
 * on its own); any leaking result that passes under it is caught and put back on the path.
 * Every few seconds the flow condenses into a medical cross, then a check mark: the verified ending.
 *
 * Canvas 2D, no dependencies. Everything shown is simulated and labelled as such.
 */

export interface LensStage { key: string; label: string; owner: string; clock: string }
export type LensFocus = { i: number; n: number } | null;
interface Props { stages: readonly LensStage[]; focus: LensFocus; onGate: (i: number) => void; start?: number }

const LEAK = [0, 0.03, 0.1, 0.05, 0.06, 0.12, 0.05, 0.08, 0.14, 0.04, 0]; // leak chance per particle at each handoff
const LIGHT = '.:-=+*';
const HEAVY = '0123456789ABCDEF';
const SHAPE = '#%@&8';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const MAG = 1.7;
const RGB = { lilac: '210,203,255', yellow: '255,201,61', mint: '255,228,136', coral: '242,84,75', green: '52,194,106' };

interface P { s: number; off: number; home: number; tr: boolean; v: number; vOff: number; ch: string; w: number; mode: 0 | 1 | 2; life: number; x: number; y: number; tx: number; ty: number; morph: boolean; ph: number; flick: number }
type Shape = 'none' | 'cross' | 'check';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = (w: number) => (w > 0.55 ? HEAVY : LIGHT)[Math.floor(Math.random() * (w > 0.55 ? HEAVY.length : LIGHT.length))];

export default function LensHero({ stages, focus, onGate, start = 2 }: Props) {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvsRef = useRef<HTMLCanvasElement>(null);
  const onGateRef = useRef(onGate);
  const apiRef = useRef<{ applyFocus: () => void } | null>(null);
  const focusRef = useRef<LensFocus>(focus);
  const [hud, setHud] = useState({ g: start, caught: 0, lost: 0, closed: 0 });
  onGateRef.current = onGate;
  focusRef.current = focus;

  useEffect(() => { apiRef.current?.applyFocus(); }, [focus]);

  useEffect(() => {
    const wrap = wrapRef.current, cvs = cvsRef.current;
    const ctx = cvs?.getContext('2d');
    if (!wrap || !cvs || !ctx) return;
    const n = stages.length;
    const rnd = Math.random;

    let w = 0, h = 0, x0 = 0, W = 1, yc = 0, A = 0, R = 100, band = 30, fs = 12.5, shapeS = 170;
    const yAt = (s: number) => yc + A * Math.sin(s * 6.9115 + 0.6) + A * 0.35 * Math.sin(s * 14.45);
    const xAt = (s: number) => x0 + s * W;

    const ps: P[] = [];
    const make = (initial: boolean): P => {
      const wgt = rnd();
      const home = (rnd() + rnd() + rnd() - 1.5) * band * 1.6;
      return { s: initial ? rnd() : -rnd() * 0.06, off: home, home, tr: rnd() < 0.12, v: 0.035 + rnd() * 0.03, vOff: 0, ch: pick(wgt), w: wgt, mode: 0, life: 0, x: 0, y: 0, tx: 0, ty: 0, morph: false, ph: rnd() * 6.28, flick: rnd() };
    };

    let shape: Shape = 'none';
    let tAcc = 0, last = 0, raf = 0, visible = true, hudT = 0;
    let lx = 0, ly = 0, hold = 0, lastFocusN = -1, gate = start;
    let caught = 0, lost = 0, closed = 0;
    const ap = { s: clamp(start / Math.max(1, n - 1), 0.04, 0.96), dir: 1 };
    let ptr: { x: number; y: number; t: number } | null = null;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      w = r.width; h = r.height;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = w < 640;
      x0 = small ? 16 : 44; W = Math.max(1, w - 2 * x0); yc = h * 0.46; A = Math.min(h * 0.14, small ? 24 : 40);
      R = Math.min(small ? 60 : 98, h * 0.3); band = Math.min(h * 0.1, small ? 18 : 28);
      fs = small ? 11 : 12.5; shapeS = Math.min(h * 0.6, small ? 130 : 190);
      const want = Math.round(clamp(w / 1.25, 320, 1000));
      while (ps.length < want) ps.push(make(true));
      while (ps.length > want) ps.pop();
      if (!lx) { lx = xAt(ap.s); ly = yAt(ap.s); }
    };

    // the shape as a grid of character cells, so it reads as ASCII art
    const shapeCells = (kind: Shape): [number, number][] => {
      const cx = xAt(0.5), cy = yAt(0.5), half = shapeS / 2, cw = fs * 0.64, ch = fs * 1.0, out: [number, number][] = [];
      const seg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
        const vx = bx - ax, vy = by - ay, u = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
        return Math.hypot(px - (ax + vx * u), py - (ay + vy * u));
      };
      for (let gy = -half; gy <= half; gy += ch) for (let gx = -half; gx <= half; gx += cw) {
        let inside: boolean;
        if (kind === 'cross') { const t = shapeS * 0.17; inside = (Math.abs(gx) <= t && Math.abs(gy) <= half) || (Math.abs(gy) <= t && Math.abs(gx) <= half); }
        else { const S = shapeS, th = S * 0.075; inside = seg(gx, gy, -0.5 * S, 0.02 * S, -0.16 * S, 0.4 * S) < th || seg(gx, gy, -0.16 * S, 0.4 * S, 0.52 * S, -0.42 * S) < th; }
        if (inside) out.push([cx + gx, cy + gy]);
      }
      return out;
    };

    const release = () => {
      for (const p of ps) if (p.morph) { p.morph = false; p.s = clamp((p.x - x0) / W, 0.001, 0.999); p.off = p.y - yAt(p.s); p.mode = 0; }
    };

    const setShape = (kind: Shape) => {
      release();
      shape = kind;
      if (kind === 'none') return;
      const cells = shapeCells(kind).sort((a, b) => a[0] - b[0]);
      const cx = xAt(0.5);
      const pool = ps.filter((p) => p.mode === 0 && p.s > 0.05 && p.s < 0.95).sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx)).slice(0, cells.length);
      pool.sort((a, b) => a.x - b.x);
      pool.forEach((p, i) => { const c = cells[Math.floor((i / pool.length) * cells.length)]; p.morph = true; p.tx = c[0]; p.ty = c[1]; p.ch = SHAPE[Math.floor(rnd() * SHAPE.length)]; });
    };

    const respawn = (p: P) => { const q = make(false); Object.assign(p, q); };

    const step = (dt: number, now: number) => {
      // lens target: cursor, a focus request, or an autopilot patrol along the path
      let tgx: number, tgy: number;
      if (ptr && now - ptr.t < 3000) { tgx = ptr.x; tgy = ptr.y; ap.s = clamp((lx - x0) / W, 0.04, 0.96); }
      else {
        ptr = null;
        if (now >= hold) { ap.s += ap.dir * dt * (0.92 / 16); if (ap.s > 0.96) { ap.s = 0.96; ap.dir = -1; } if (ap.s < 0.04) { ap.s = 0.04; ap.dir = 1; } }
        tgx = xAt(ap.s); tgy = yAt(ap.s);
      }
      tgx = clamp(tgx, x0, x0 + W); tgy = clamp(tgy, R + 8, Math.max(R + 8, h - R * 1.05 - 6));
      const k = 1 - Math.exp(-dt * (ptr ? 10 : 5));
      lx += (tgx - lx) * k; ly += (tgy - ly) * k;
      const g = Math.round(clamp((lx - x0) / W, 0, 1) * (n - 1));
      if (g !== gate) { gate = g; if (now >= hold) onGateRef.current(g); }

      // glyph shapes on a timer
      if (!reduce) {
        const c = tAcc % 15;
        const want: Shape = c >= 7 && c < 9.6 ? 'cross' : c >= 9.6 && c < 12.4 ? 'check' : 'none';
        if (want !== shape) setShape(want);
      }

      for (const p of ps) {
        p.flick -= dt;
        if (p.flick <= 0 && !p.morph) { p.flick = 0.3 + rnd() * 0.9; p.ch = pick(p.w); }
        if (p.morph) { const kk = Math.min(1, dt * 6); p.x += (p.tx - p.x) * kk; p.y += (p.ty - p.y) * kk; continue; }
        if (p.mode === 0) {
          const g0 = Math.floor(clamp(p.s, 0, 1) * (n - 1));
          p.s += p.v * dt; p.off += (p.home - p.off) * Math.min(1, dt * 1.2);
          const g1 = Math.floor(clamp(p.s, 0, 1) * (n - 1));
          if (g1 > g0 && p.s < 1 && rnd() < (LEAK[g1] ?? 0.05)) { p.mode = 1; p.life = 3.2; p.vOff = (rnd() < 0.5 ? -1 : 1) * (26 + rnd() * 30); }
          if (p.s >= 1) { if (p.tr) closed++; respawn(p); }
        } else if (p.mode === 1) {
          p.off += p.vOff * dt; p.vOff *= 1 + dt * 0.6; p.s += p.v * 0.35 * dt; p.life -= dt;
          if (p.life <= 0) { if (p.tr) lost++; respawn(p); }
        } else { // saved: glide back onto the path
          p.off += (p.home - p.off) * Math.min(1, dt * 4); p.s += p.v * dt; p.life -= dt;
          if (p.life <= 0) p.mode = 0;
        }
        p.x = xAt(p.s); p.y = yAt(p.s) + p.off + Math.sin(tAcc * 1.3 + p.ph) * 1.5;
        if (p.mode === 1) { const dx = p.x - lx, dy = p.y - ly; if (dx * dx + dy * dy < R * R * 0.8) { p.mode = 2; p.life = 1.4; p.vOff = 0; if (p.tr) caught++; } }
      }
      hudT += dt;
      if (hudT > 0.3) { hudT = 0; setHud((o) => (o.g === gate && o.caught === caught && o.lost === lost && o.closed === closed ? o : { g: gate, caught, lost, closed })); }
    };

    const glyphs = (mode: 0 | 1 | 2 | 'morph', rgb: string, size: number, mag: boolean) => {
      ctx.font = `500 ${size}px ${MONO}`; ctx.fillStyle = `rgb(${rgb})`;
      const lim = (R / MAG) * (R / MAG);
      for (const p of ps) {
        if (mode === 'morph' ? !p.morph : p.morph || p.mode !== mode) continue;
        if (p.s < 0 && !p.morph) continue;
        let a = 1;
        if (!p.morph) {
          const edge = smooth(0, 0.05, p.s) * smooth(1, 0.94, p.s);
          a = p.mode === 0 ? (0.25 + 0.6 * p.w) * edge : p.mode === 1 ? Math.min(1, p.life) * 0.95 : 1;
        }
        let x = p.x, y = p.y;
        if (mag) { const dx = x - lx, dy = y - ly; if (dx * dx + dy * dy > lim) continue; x = lx + dx * MAG; y = ly + dy * MAG; a = Math.min(1, a + 0.35); }
        ctx.globalAlpha = a; ctx.fillText(p.ch, x, y);
      }
      ctx.globalAlpha = 1;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      // path hairline and the handoff gates
      ctx.strokeStyle = `rgba(${RGB.lilac},.14)`; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 90; i++) { const s = i / 90; if (i) ctx.lineTo(xAt(s), yAt(s)); else ctx.moveTo(xAt(s), yAt(s)); }
      ctx.stroke();
      ctx.font = `600 10px ${MONO}`;
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1), on = i === gate, gx = xAt(s), gy = yAt(s);
        ctx.strokeStyle = on ? `rgba(${RGB.yellow},.75)` : `rgba(${RGB.lilac},.16)`; ctx.lineWidth = on ? 1.5 : 1;
        ctx.beginPath(); ctx.moveTo(gx, gy - band * 2.3); ctx.lineTo(gx, gy + band * 2.3); ctx.stroke();
        ctx.fillStyle = on ? `rgb(${RGB.yellow})` : `rgba(255,255,255,.38)`;
        ctx.fillText(String(i + 1).padStart(2, '0'), gx, h - 10);
      }
      // the field of results
      glyphs(0, RGB.lilac, fs, false);
      glyphs(1, RGB.coral, fs, false);
      glyphs(2, RGB.yellow, fs, false);
      glyphs('morph', shape === 'check' ? RGB.green : RGB.yellow, fs, false);
      // the lens: glass, magnified glyphs, then the frame
      ctx.save();
      ctx.beginPath(); ctx.arc(lx, ly, R, 0, Math.PI * 2); ctx.clip();
      const gl = ctx.createRadialGradient(lx - R * 0.3, ly - R * 0.35, R * 0.1, lx, ly, R);
      gl.addColorStop(0, '#2F8FB0'); gl.addColorStop(1, '#2A1D9A');
      ctx.fillStyle = gl; ctx.fillRect(lx - R, ly - R, R * 2, R * 2);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      glyphs(0, RGB.mint, fs * MAG, true);
      glyphs(1, RGB.coral, fs * MAG, true);
      glyphs(2, RGB.yellow, fs * MAG, true);
      glyphs('morph', shape === 'check' ? RGB.green : RGB.yellow, fs * MAG, true);
      ctx.restore();
      const a = Math.PI * 0.22, ca = Math.cos(a), sa = Math.sin(a);
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(8,4,60,.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
      ctx.strokeStyle = '#8FD3EA'; ctx.lineWidth = R * 0.17;
      ctx.beginPath(); ctx.moveTo(lx + ca * R, ly + sa * R); ctx.lineTo(lx + ca * R * 1.62, ly + sa * R * 1.62); ctx.stroke();
      const rg = ctx.createLinearGradient(lx - R, ly - R, lx + R, ly + R);
      rg.addColorStop(0, '#D4EEF7'); rg.addColorStop(1, '#2F8FB0');
      ctx.strokeStyle = rg; ctx.lineWidth = R * 0.1;
      ctx.beginPath(); ctx.arc(lx, ly, R, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = R * 0.035;
      ctx.beginPath(); ctx.arc(lx, ly, R * 0.82, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx + ca * R * 1.18, ly + sa * R * 1.18 - R * 0.045); ctx.lineTo(lx + ca * R * 1.52, ly + sa * R * 1.52 - R * 0.045); ctx.stroke();
    };

    const applyFocus = () => {
      const f = focusRef.current;
      if (!f || f.n === lastFocusN) return;
      lastFocusN = f.n; ptr = null; hold = performance.now() + 5000;
      ap.s = clamp(f.i / Math.max(1, n - 1), 0.02, 0.98); gate = f.i;
      if (reduce) { lx = xAt(ap.s); ly = clamp(yAt(ap.s), R + 8, Math.max(R + 8, h - R * 1.05 - 6)); draw(); setHud((o) => ({ ...o, g: gate })); }
    };
    apiRef.current = { applyFocus };

    const frame = (ms: number) => {
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms; tAcc += dt;
      step(dt, ms); draw(); raf = requestAnimationFrame(frame);
    };
    const run = () => { if (!raf && !reduce) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const halt = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

    const local = (e: PointerEvent) => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch') ptr = local(e); };
    const onDown = (e: PointerEvent) => { ptr = local(e); };
    const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') ptr = null; };
    wrap.addEventListener('pointermove', onMove); wrap.addEventListener('pointerdown', onDown); wrap.addEventListener('pointerleave', onLeave);

    resize();
    if (reduce) {
      // settle the field once, then park the lens on the starting stage with clean counters
      for (let i = 0; i < 140; i++) { tAcc += 0.1; step(0.1, performance.now()); }
      caught = 0; lost = 0; closed = 0; gate = start; ap.s = clamp(start / Math.max(1, n - 1), 0.04, 0.96);
      lx = xAt(ap.s); ly = clamp(yAt(ap.s), R + 8, Math.max(R + 8, h - R * 1.05 - 6));
      onGateRef.current(start); setHud({ g: start, caught: 0, lost: 0, closed: 0 }); draw();
    }
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(); });
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); else halt(); });
    io.observe(wrap);
    const vis = () => { if (document.hidden) halt(); else if (visible) run(); };
    document.addEventListener('visibilitychange', vis);
    run();

    return () => {
      halt(); ro.disconnect(); io.disconnect(); apiRef.current = null;
      document.removeEventListener('visibilitychange', vis);
      wrap.removeEventListener('pointermove', onMove); wrap.removeEventListener('pointerdown', onDown); wrap.removeEventListener('pointerleave', onLeave);
    };
  }, [stages, reduce, start]);

  const st = stages[clamp(hud.g, 0, stages.length - 1)];
  return (
    <div>
      <div aria-hidden className="flex flex-wrap items-center justify-center gap-2 px-4 text-[11px] font-semibold sm:justify-between sm:px-8 sm:text-xs">
        <span className="inline-flex max-w-full items-center gap-2 rounded-md bg-white/10 py-1.5 pe-3.5 ps-1.5 text-white">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-yellow px-1 font-bold text-ink">{String(hud.g + 1).padStart(2, '0')}</span>
          <span className="truncate">Under the lens · {st.label}<span className="hidden sm:inline"> · {st.owner} · {st.clock}</span></span>
        </span>
        <span className="inline-flex items-center gap-3 rounded-md bg-white/10 px-3.5 py-1.5 text-white/80">
          <span><b className="text-yellow">{hud.caught}</b> caught</span>
          <span><b className="text-[#FF8A83]">{hud.lost}</b> lost<span className="hidden sm:inline"> without the lens</span></span>
          <span className="hidden text-white/50 min-[430px]:inline">simulated</span>
        </span>
      </div>
      <div ref={wrapRef} className="relative mt-1 h-[16.5rem] w-full cursor-none [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent)] sm:h-[19rem] lg:h-[21rem]" style={{ touchAction: 'pan-y' }}>
        <canvas ref={cvsRef} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>
      <p className="sr-only">Animation: simulated screening results flow through the eleven stages of the care loop. A lens catches results that would otherwise be lost, and the flow forms a cross and then a check mark.</p>
    </div>
  );
}