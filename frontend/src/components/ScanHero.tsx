import { useEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * ScanHero: the story of one result, told as a scan.
 *
 *  1. A synthetic CT slice sits in the hero. A scan line sweeps across it and turns the picture into
 *     ASCII, like the reference video: pixels become data.
 *  2. A finding is flagged. A loupe opens on it.
 *  3. The finding's glyphs fly out of the scan and land in the phone: a case is opened.
 *  4. The phone walks the case through the 11 care-loop stages until the closure is verified.
 *  5. The scan line sweeps back and the loop restarts.
 *
 * The canvas fills the hero panel. The scan is fitted into `anchorRef`; the stream ends at `phoneRef`.
 * The image is generated in code (no patient data). Everything shown is simulated.
 */

export type SeekReq = { i: number; n: number } | null;
interface Props { anchorRef: RefObject<HTMLElement | null>; phoneRef: RefObject<HTMLElement | null>; seek: SeekReq; stages: number; onStage: (i: number) => void }

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const RAMP = ' .:-=+*x#%$&@';
const TAU = Math.PI * 2;
const L = 24, T_FLAG = 5.2, T_STREAM = 6.2, T_STAGE0 = 7, T_REV = 20, T_STILL = 12;
const MAG = 1.9;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const rng = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- a synthetic axial chest slice, drawn with canvas primitives ---------- */
function makeChest(W: number, H: number) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!; const r = rng(11);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.5, rx = W * 0.46, ry = H * 0.42;

  // body, skin and the fat layer under it
  const body = g.createRadialGradient(cx, cy, ry * 0.2, cx, cy, rx);
  body.addColorStop(0, '#606060'); body.addColorStop(1, '#343434');
  g.fillStyle = body; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill();
  g.strokeStyle = '#a0a0a0'; g.lineWidth = H * 0.012; g.stroke();
  g.strokeStyle = '#262626'; g.lineWidth = H * 0.05; g.beginPath(); g.ellipse(cx, cy, rx * 0.93, ry * 0.92, 0, 0, TAU); g.stroke();

  // ribs as short bright arcs, and the sternum
  g.strokeStyle = '#d8d8d8'; g.lineCap = 'round'; g.lineWidth = H * 0.017;
  for (let a = -1.3; a < 1.3; a += 0.27) for (const base of [0, Math.PI]) {
    g.beginPath(); g.ellipse(cx, cy, rx * 0.84, ry * 0.82, 0, base + a, base + a + 0.13); g.stroke();
  }
  g.fillStyle = '#cfcfcf'; g.fillRect(cx - W * 0.018, cy - ry * 0.86, W * 0.036, ry * 0.12);

  // lungs with their vessel trees
  const tree = (x: number, y: number, ang: number, len: number, depth: number, w: number) => {
    if (depth <= 0 || len < 2) return;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    const n = depth > 2 ? 2 : 1 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) tree(x2, y2, ang + (r() - 0.5) * 1.3, len * (0.72 + r() * 0.12), depth - 1, w * 0.74);
  };
  for (const side of [-1, 1]) {
    const lx = cx + side * rx * 0.42, ly = cy - ry * 0.04;
    g.save();
    g.beginPath(); g.ellipse(lx, ly, rx * 0.31, ry * 0.66, -side * 0.1, 0, TAU);
    g.fillStyle = '#050505'; g.fill(); g.clip();
    for (let i = 0; i < 280; i++) { g.fillStyle = `rgba(95,95,95,${r() * 0.1})`; g.beginPath(); g.arc(lx + (r() - 0.5) * rx * 0.62, ly + (r() - 0.5) * ry * 1.32, r() * 4 + 1, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(175,175,175,.55)'; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) tree(cx + side * rx * 0.14, cy - ry * 0.02, (side < 0 ? Math.PI : 0) + (r() - 0.5) * 1.9, ry * 0.16, 6, H * 0.0075);
    g.restore();
    g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.ellipse(lx, ly, rx * 0.31, ry * 0.66, -side * 0.1, 0, TAU); g.stroke();
  }

  // mediastinum, heart, aorta
  g.fillStyle = '#585858'; g.beginPath(); g.ellipse(cx, cy - ry * 0.1, rx * 0.12, ry * 0.5, 0, 0, TAU); g.fill();
  const heart = g.createRadialGradient(cx - rx * 0.05, cy + ry * 0.08, 4, cx, cy + ry * 0.12, ry * 0.34);
  heart.addColorStop(0, '#9a9a9a'); heart.addColorStop(1, '#5c5c5c');
  g.fillStyle = heart; g.beginPath(); g.ellipse(cx - rx * 0.03, cy + ry * 0.12, rx * 0.2, ry * 0.3, 0.3, 0, TAU); g.fill();
  g.fillStyle = '#6c6c6c'; g.beginPath(); g.ellipse(cx - rx * 0.06, cy + ry * 0.14, rx * 0.07, ry * 0.12, 0.3, 0, TAU); g.fill();
  g.fillStyle = '#b4b4b4'; g.beginPath(); g.arc(cx + rx * 0.02, cy - ry * 0.2, rx * 0.065, 0, TAU); g.fill();
  g.fillStyle = '#7a7a7a'; g.beginPath(); g.arc(cx + rx * 0.02, cy - ry * 0.2, rx * 0.04, 0, TAU); g.fill();

  // spine
  g.fillStyle = '#e2e2e2'; g.beginPath(); g.arc(cx, cy + ry * 0.74, ry * 0.11, 0, TAU); g.fill();
  g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(cx, cy + ry * 0.74, ry * 0.05, 0, TAU); g.fill();
  g.fillStyle = '#cdcdcd';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * ry * 0.16, cy + ry * 0.72, ry * 0.06, ry * 0.03, s * 0.5, 0, TAU); g.fill(); }

  // the finding: a small dense nodule in the image-left lung
  const nx = cx - rx * 0.5, ny = cy + ry * 0.12, nr = ry * 0.05;
  const nod = g.createRadialGradient(nx, ny, 0, nx, ny, nr);
  nod.addColorStop(0, '#fff'); nod.addColorStop(0.7, '#e0e0e0'); nod.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = nod; g.beginPath(); g.arc(nx, ny, nr, 0, TAU); g.fill();

  // soften and add grain
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d')!; o.filter = 'blur(1.3px)'; o.drawImage(c, 0, 0); o.filter = 'none';
  const id = o.getImageData(0, 0, W, H), d = id.data, gr = rng(5);
  for (let i = 0; i < d.length; i += 4) if (d[i] > 12) { const v = clamp(d[i] + (gr() - 0.5) * 16, 0, 255); d[i] = d[i + 1] = d[i + 2] = v; }
  o.putImageData(id, 0, 0);
  return { canvas: out, data: d, W, H, nx: nx / W, ny: ny / H };
}

/* ---------- the two renderings of the slice: a duotone "photo" and ASCII ---------- */
interface Layers { photo: HTMLCanvasElement; ascii: HTMLCanvasElement; pw: number; ph: number; sw: number; sh: number; dpr: number; cols: number; rows: number; cw: number; chh: number; fs: number; lum: Float32Array; nodule: { x: number; y: number }; near: [number, number][] }
let chestCache: ReturnType<typeof makeChest> | null = null;

function edgeMask(c: CanvasRenderingContext2D, pw: number, ph: number) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in';
  c.translate(pw / 2, ph / 2); c.scale(pw / ph, 1);
  const m = c.createRadialGradient(0, 0, ph * 0.38, 0, 0, ph * 0.52);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = m; c.fillRect(-ph, -ph, ph * 2, ph * 2); c.restore();
}

function build(sw: number, sh: number, dpr: number): Layers {
  const chest = chestCache ?? (chestCache = makeChest(512, 448));
  const pw = Math.round(sw * dpr), ph = Math.round(sh * dpr);

  const photo = document.createElement('canvas'); photo.width = pw; photo.height = ph;
  const p = photo.getContext('2d')!; p.imageSmoothingQuality = 'high'; p.drawImage(chest.canvas, 0, 0, pw, ph);
  const id = p.getImageData(0, 0, pw, ph), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = d[i] / 255; let rr: number, gg: number, bb: number;
    if (l < 0.5) { const t = l / 0.5; rr = 80 + 70 * t; gg = 60 + 70 * t; bb = 215 + 40 * t; } else { const t = (l - 0.5) / 0.5; rr = 150 + 95 * t; gg = 130 + 110 * t; bb = 255; }
    d[i] = rr; d[i + 1] = gg; d[i + 2] = bb; d[i + 3] = Math.min(1, l * 1.9) * 245;
  }
  p.putImageData(id, 0, 0);
  const ng = p.createRadialGradient(chest.nx * pw, chest.ny * ph, 0, chest.nx * pw, chest.ny * ph, ph * 0.055);
  ng.addColorStop(0, 'rgba(143,211,234,1)'); ng.addColorStop(0.5, 'rgba(143,211,234,.6)'); ng.addColorStop(1, 'rgba(143,211,234,0)');
  p.fillStyle = ng; p.fillRect(0, 0, pw, ph);
  edgeMask(p, pw, ph);

  const fs = clamp(sw / 80, 7, 10), cw = fs * 0.62, chh = fs * 1.04;
  const cols = Math.floor(sw / cw), rows = Math.floor(sh / chh);
  const ascii = document.createElement('canvas'); ascii.width = pw; ascii.height = ph;
  const a = ascii.getContext('2d')!; a.scale(dpr, dpr); a.font = `${fs}px ${MONO}`; a.textAlign = 'center'; a.textBaseline = 'middle';
  const lum = new Float32Array(cols * rows), near: [number, number][] = [];
  const nxp = chest.nx * sw, nyp = chest.ny * sh, nrad = sh * 0.07;
  const at = (fx: number, fy: number) => { let s = 0; for (let k = 0; k < 4; k++) { const x = clamp(Math.floor(fx * chest.W + (k & 1) * 1.5), 0, chest.W - 1), y = clamp(Math.floor(fy * chest.H + (k >> 1) * 1.5), 0, chest.H - 1); s += chest.data[(y * chest.W + x) * 4]; } return s / 1020; };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i + 0.5) * cw, y = (j + 0.5) * chh, l = at(x / sw, y / sh);
    lum[j * cols + i] = l;
    const hot = Math.hypot(x - nxp, y - nyp) < nrad;
    if (hot) near.push([x, y]);
    if (l < 0.07) continue;
    const lg = Math.pow(l, 0.62);
    const ch = hot ? '@' : RAMP[Math.floor(clamp(lg * 1.1, 0, 1) * (RAMP.length - 1))];
    if (ch === ' ') continue;
    a.fillStyle = hot ? 'rgba(143,211,234,1)' : `rgba(222,216,255,${0.45 + 0.55 * lg})`;
    a.fillText(ch, x, y);
  }
  edgeMask(a, pw, ph);
  return { photo, ascii, pw, ph, sw, sh, dpr, cols, rows, cw, chh, fs, lum, nodule: { x: nxp, y: nyp }, near };
}

/* ---------- the component ---------- */
interface Spark { t0: number; dur: number; sx: number; sy: number; ex: number; ey: number; cx: number; cy: number; ch: string }

export default function ScanHero({ anchorRef, phoneRef, seek, stages, onStage }: Props) {
  const reduce = useReducedMotion();
  const cvsRef = useRef<HTMLCanvasElement>(null);
  const onStageRef = useRef(onStage);
  const seekRef = useRef<SeekReq>(seek);
  const apiRef = useRef<{ applySeek: () => void } | null>(null);
  onStageRef.current = onStage; seekRef.current = seek;

  useEffect(() => { apiRef.current?.applySeek(); }, [seek]);

  useEffect(() => {
    const cvs = cvsRef.current, panel = cvs?.parentElement, ctx = cvs?.getContext('2d');
    if (!cvs || !panel || !ctx) return;
    const last = stages - 1;
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true, prev = 0;
    let T = reduce ? T_STILL : 0, lastStage = -2, streamed = reduce, lastSeek = -1;
    let layers: Layers | null = null;
    let ptr: { x: number; y: number; t: number } | null = null;
    const loupe = { x: 0, y: 0, k: 0 };
    let flag = 0;
    const sparks: Spark[] = [];

    const stageAt = (t: number) => (t < T_STAGE0 || t >= 22 ? -1 : Math.min(last, Math.floor(t - T_STAGE0)));
    const lineU = (t: number) => (t < 5 ? ease(t / 5) : t < T_REV ? 1 : 1 - ease((t - T_REV) / (L - T_REV)));

    const rects = () => {
      const pr = panel.getBoundingClientRect(), ar = anchorRef.current?.getBoundingClientRect(), hr = phoneRef.current?.getBoundingClientRect();
      const a = ar ?? pr;
      const fit = Math.min(a.width, (a.height * 512) / 448), fh = (fit * 448) / 512;
      return {
        sr: { x: a.left - pr.left + (a.width - fit) / 2, y: a.top - pr.top + (a.height - fh) / 2, w: fit, h: fh },
        phone: hr ? { x: hr.left - pr.left + hr.width * 0.5, y: hr.top - pr.top + hr.height * 0.3 } : { x: pr.width * 0.8, y: pr.height * 0.4 },
      };
    };

    const size = () => {
      const r = panel.getBoundingClientRect(); w = r.width; h = r.height;
      dpr = Math.min(window.innerWidth < 640 ? 1.5 : 2, window.devicePixelRatio || 1);
      cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ensure = (sw: number, sh: number) => {
      if (sw < 40 || sh < 40) return null;
      if (!layers || Math.abs(layers.sw - sw) > 1.5 || Math.abs(layers.sh - sh) > 1.5 || layers.dpr !== dpr) layers = build(sw, sh, dpr);
      return layers;
    };

    const draw = () => {
      const { sr, phone } = rects();
      ctx.clearRect(0, 0, w, h);
      const ly = ensure(sr.w, sr.h);
      if (!ly) return;
      const u = lineU(T), lxp = sr.x + sr.w * u;
      const noduleX = sr.x + ly.nodule.x, noduleY = sr.y + ly.nodule.y;

      // the two renderings, split by the scan line
      if (u < 1) ctx.drawImage(ly.photo, u * ly.pw, 0, ly.pw - u * ly.pw, ly.ph, lxp, sr.y, sr.w * (1 - u), sr.h);
      if (u > 0) ctx.drawImage(ly.ascii, 0, 0, u * ly.pw, ly.ph, sr.x, sr.y, sr.w * u, sr.h);

      // the scan line, with glitching glyphs around it
      const sweeping = u > 0.001 && u < 0.999;
      if (sweeping) {
        const dirSign = T >= T_REV ? 1 : -1;
        const trail = ctx.createLinearGradient(lxp + dirSign * 90, 0, lxp, 0);
        trail.addColorStop(0, 'rgba(143,211,234,0)'); trail.addColorStop(1, 'rgba(143,211,234,.2)');
        ctx.fillStyle = trail; ctx.fillRect(Math.min(lxp, lxp + dirSign * 90), sr.y, 90, sr.h);
        ctx.font = `${ly.fs}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const c0 = Math.floor((lxp - sr.x) / ly.cw);
        for (let i = c0 - 4; i <= c0 + 4; i++) {
          if (i < 0 || i >= ly.cols) continue;
          const al = 1 - Math.abs(i - c0) / 5;
          for (let j = 0; j < ly.rows; j++) if (ly.lum[j * ly.cols + i] > 0.12 && Math.random() < 0.45) {
            ctx.fillStyle = `rgba(143,211,234,${al * 0.9})`; ctx.fillText(RAMP[1 + Math.floor(Math.random() * (RAMP.length - 1))], sr.x + (i + 0.5) * ly.cw, sr.y + (j + 0.5) * ly.chh);
          }
        }
        ctx.save(); ctx.shadowColor = 'rgba(143,211,234,.95)'; ctx.shadowBlur = 18; ctx.strokeStyle = '#8FD3EA'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(lxp, sr.y - 10); ctx.lineTo(lxp, sr.y + sr.h + 10); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#8FD3EA';
        ctx.beginPath(); ctx.moveTo(lxp - 5, sr.y - 12); ctx.lineTo(lxp + 5, sr.y - 12); ctx.lineTo(lxp, sr.y - 4); ctx.fill();
        ctx.beginPath(); ctx.moveTo(lxp - 5, sr.y + sr.h + 12); ctx.lineTo(lxp + 5, sr.y + sr.h + 12); ctx.lineTo(lxp, sr.y + sr.h + 4); ctx.fill();
      }

      // reticle and label on the finding
      const st = stageAt(T), closed = st >= last;
      if (flag > 0.01) {
        const R = clamp(sr.w * 0.11, 38, 66), b = R * (1.12 + (1 - flag) * 0.7), cl = 11;
        ctx.save(); ctx.globalAlpha = flag; ctx.strokeStyle = closed ? '#6FE3C1' : '#8FD3EA'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath(); ctx.moveTo(noduleX + sx * b, noduleY + sy * (b - cl)); ctx.lineTo(noduleX + sx * b, noduleY + sy * b); ctx.lineTo(noduleX + sx * (b - cl), noduleY + sy * b); ctx.stroke();
        }
        const label = closed ? 'CLOSURE VERIFIED' : st >= 0 ? `CASE OPEN · ${String(st + 1).padStart(2, '0')}/${String(stages).padStart(2, '0')}` : 'FINDING FLAGGED';
        ctx.font = `700 10px ${MONO}`; const tw = ctx.measureText(label).width + 16;
        const bx = clamp(noduleX - b, 6, w - tw - 6), by = clamp(noduleY + b + 8, 6, h - 24);
        ctx.fillStyle = closed ? '#6FE3C1' : '#8FD3EA'; ctx.beginPath(); ctx.roundRect(bx, by, tw, 18, 9); ctx.fill();
        ctx.fillStyle = '#0B2233'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, bx + 8, by + 9.5);
        ctx.restore();
      }

      // loupe (follows the cursor, rests on the finding)
      if (loupe.k > 0.02) {
        const R = clamp(sr.w * 0.11, 38, 66) * loupe.k;
        const rel = { x: loupe.x - sr.x, y: loupe.y - sr.y };
        const src = loupe.x < lxp ? ly.ascii : ly.photo, half = R / MAG;
        ctx.save(); ctx.beginPath(); ctx.arc(loupe.x, loupe.y, R, 0, TAU); ctx.clip();
        const gl = ctx.createRadialGradient(loupe.x - R * 0.3, loupe.y - R * 0.35, R * 0.1, loupe.x, loupe.y, R);
        gl.addColorStop(0, '#2F8FB0'); gl.addColorStop(1, '#124F6B'); ctx.fillStyle = gl; ctx.fillRect(loupe.x - R, loupe.y - R, R * 2, R * 2);
        ctx.drawImage(src, (rel.x - half) * dpr, (rel.y - half) * dpr, half * 2 * dpr, half * 2 * dpr, loupe.x - R, loupe.y - R, R * 2, R * 2);
        ctx.restore();
        const a = Math.PI * 0.22, ca = Math.cos(a), sa = Math.sin(a);
        ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(8,4,60,.5)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 7;
        ctx.strokeStyle = '#8FD3EA'; ctx.lineWidth = R * 0.17; ctx.beginPath(); ctx.moveTo(loupe.x + ca * R, loupe.y + sa * R); ctx.lineTo(loupe.x + ca * R * 1.6, loupe.y + sa * R * 1.6); ctx.stroke();
        const rg = ctx.createLinearGradient(loupe.x - R, loupe.y - R, loupe.x + R, loupe.y + R); rg.addColorStop(0, '#D4EEF7'); rg.addColorStop(1, '#2F8FB0');
        ctx.strokeStyle = rg; ctx.lineWidth = R * 0.1; ctx.beginPath(); ctx.arc(loupe.x, loupe.y, R, 0, TAU); ctx.stroke();
        ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.lineWidth = R * 0.035;
        ctx.beginPath(); ctx.arc(loupe.x, loupe.y, R * 0.82, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke(); ctx.restore();
      }

      // glyphs flying from the finding into the phone
      if (sparks.length) {
        ctx.font = `600 12px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#8FD3EA';
        for (const s of sparks) {
          const k = (T - s.t0) / s.dur; if (k < 0 || k > 1) continue;
          for (let tail = 0; tail < 3; tail++) {
            const t = clamp(k - tail * 0.035, 0, 1), m = 1 - t;
            ctx.globalAlpha = Math.sin(Math.PI * t) * (1 - tail * 0.32);
            ctx.fillText(s.ch, m * m * s.sx + 2 * m * t * s.cx + t * t * s.ex, m * m * s.sy + 2 * m * t * s.cy + t * t * s.ey);
          }
        }
        ctx.globalAlpha = 1;
      }

      // caption: this is not patient data
      ctx.font = `600 9px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(210,203,255,.55)';
      ctx.fillText('AXIAL SLICE · SYNTHETIC IMAGE · SIMULATED', sr.x + 6, sr.y + sr.h - 2);
      void phone;
    };

    const step = (dt: number, now: number) => {
      const { sr, phone } = rects();
      const prevT = T; T += dt;
      if (T >= L) { T -= L; streamed = false; lastStage = -2; sparks.length = 0; }
      const ly = layers;
      if (!streamed && prevT < T_STREAM && T >= T_STREAM && ly) {
        streamed = true;
        const sx0 = sr.x + ly.nodule.x, sy0 = sr.y + ly.nodule.y;
        for (let i = 0; i < 72; i++) {
          const [px, py] = ly.near[Math.floor(Math.random() * ly.near.length)] ?? [ly.nodule.x, ly.nodule.y];
          const ex = phone.x + (Math.random() - 0.5) * 70, ey = phone.y + (Math.random() - 0.5) * 50;
          const sx = sr.x + px, sy = sr.y + py;
          sparks.push({ t0: T_STREAM + Math.random() * 0.5, dur: 0.8 + Math.random() * 0.4, sx, sy, ex, ey, cx: (sx0 + ex) / 2 + (Math.random() - 0.5) * 60, cy: Math.min(sy0, ey) - 60 - Math.random() * 60, ch: '01@#%+*ABCDEF'[Math.floor(Math.random() * 13)] });
        }
      }
      if (sparks.length && T > T_STREAM + 2.2) sparks.length = 0;
      const s = stageAt(T); if (s !== lastStage) { lastStage = s; onStageRef.current(s); }

      flag = smooth(T_FLAG, T_FLAG + 0.8, T) * (1 - smooth(T_REV + 0.2, T_REV + 0.9, T));
      // the loupe follows the cursor while it is over the scan, otherwise it rests on the finding
      const over = ptr && now - ptr.t < 2500 && ptr.x > sr.x && ptr.x < sr.x + sr.w && ptr.y > sr.y && ptr.y < sr.y + sr.h;
      let tx = loupe.x, ty = loupe.y, tk = 0;
      if (over && ptr) { tx = ptr.x; ty = ptr.y; tk = 1; } else if (flag > 0.5 && ly) { tx = sr.x + ly.nodule.x; ty = sr.y + ly.nodule.y; tk = 1; }
      if (loupe.k < 0.05 && tk) { loupe.x = tx; loupe.y = ty; }
      const k = 1 - Math.exp(-dt * 9);
      loupe.x += (tx - loupe.x) * k; loupe.y += (ty - loupe.y) * k; loupe.k += (tk - loupe.k) * (1 - Math.exp(-dt * 7));
    };

    const frame = (ms: number) => { const dt = Math.min(0.05, (ms - prev) / 1000); prev = ms; step(dt, ms); draw(); raf = requestAnimationFrame(frame); };
    const run = () => { if (!raf && !reduce) { prev = performance.now(); raf = requestAnimationFrame(frame); } };
    const halt = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

    const applySeek = () => {
      const s = seekRef.current; if (!s || s.n === lastSeek) return;
      lastSeek = s.n; T = T_STAGE0 + clamp(s.i, 0, last) + 0.02; streamed = true; sparks.length = 0; lastStage = -2;
      if (reduce) { step(0, performance.now()); flag = 1; loupe.k = 1; draw(); }
    };
    apiRef.current = { applySeek };

    const onMove = (e: PointerEvent) => { if (e.pointerType === 'touch') return; const r = panel.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    const onLeave = () => { ptr = null; };
    panel.addEventListener('pointermove', onMove); panel.addEventListener('pointerleave', onLeave);

    size();
    draw();
    if (reduce) { step(0, performance.now()); flag = 1; loupe.k = 1; const nl = layers as Layers | null; loupe.x = rects().sr.x + (nl?.nodule.x ?? 0); loupe.y = rects().sr.y + (nl?.nodule.y ?? 0); onStageRef.current(Math.min(last, 4)); T = T_STAGE0 + 4.02; draw(); }
    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(panel);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); else halt(); });
    io.observe(cvs);
    const vis = () => { if (document.hidden) halt(); else if (visible) run(); };
    document.addEventListener('visibilitychange', vis);
    run();

    return () => {
      halt(); ro.disconnect(); io.disconnect(); apiRef.current = null;
      document.removeEventListener('visibilitychange', vis);
      panel.removeEventListener('pointermove', onMove); panel.removeEventListener('pointerleave', onLeave);
    };
  }, [anchorRef, phoneRef, reduce, stages]);

  return <canvas ref={cvsRef} aria-hidden className="pointer-events-none absolute inset-0 z-0 h-full w-full" />;
}