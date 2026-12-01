import { useId, useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';

/** Premium glass hourglass: polished steel plates, clear glass, and little blue people for sand.
 *  The people pile up at the top and fall one by one through the neck. Decorative only; stands still with reduced motion. */

const W = 400;
const H = 580;
const CX = 200;
const TOP = 76;      // glass starts under the top plate
const NECK = 300;    // narrowest point
const BOTTOM = 524;  // glass ends on the bottom plate
const MAX_HW = 150;  // widest half-width of a bulb
const NECK_HW = 11;

/** Half-width of the glass at height y: round bulbs, a short straight neck, symmetrical around the middle. */
function hw(y: number): number {
  const FLAT = 12;
  const span = (NECK - TOP) - FLAT;
  const d = Math.max(0, Math.abs(y - NECK) - FLAT);
  const t = 1 - Math.min(1, d / span); // 0 at the outer end of a bulb, 1 at the neck
  return NECK_HW + (MAX_HW - NECK_HW) * Math.pow(1 - Math.pow(t, 2.7), 1.2);
}

/** Small deterministic pseudo-random so the pile looks natural but never changes between renders. */
function rnd(n: number): number { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

interface P { x: number; y: number; s: number; r: number; k: number }
const shade = (depth: number, n: number) => Math.max(0, Math.min(4, Math.round(depth * 3.2 + (n - 0.5) * 1.6)));

function buildTopPile(): P[] {
  const out: P[] = []; let n = 0;
  for (let y = 178; y <= 286; y += 11.5) {
    const row = Math.round((y - 178) / 11.5);
    for (let x = CX - 150; x <= CX + 150; x += 15) {
      const xx = x + (row % 2 ? 7.5 : 0) + (rnd(++n) - 0.5) * 4;
      const surface = 176 + Math.abs(xx - CX) * 0.36 + (rnd(n + 91) - 0.5) * 5;
      if (y < surface) continue;
      if (Math.abs(xx - CX) > hw(y) - 11) continue;
      out.push({ x: xx, y: y + (rnd(n + 7) - 0.5) * 3, s: 0.94 + rnd(n + 3) * 0.2, r: (rnd(n + 5) - 0.5) * 28, k: shade((y - 178) / 108, rnd(n + 11)) });
    }
  }
  return out;
}

function buildBottomPile(): P[] {
  const out: P[] = []; let n = 200;
  const rows: [number, number][] = [[510, 11], [498, 9], [487, 7], [476, 5], [466, 3]];
  rows.forEach(([y, count], ri) => {
    for (let i = 0; i < count; i++) {
      const x = CX + (i - (count - 1) / 2) * 17 + (rnd(++n) - 0.5) * 8;
      out.push({ x, y: y + (rnd(n + 2) - 0.5) * 3, s: 0.97 + rnd(n + 4) * 0.15, r: (rnd(n + 6) - 0.5) * 40, k: shade(1 - ri / 4, rnd(n + 9)) });
    }
  });
  return out;
}

/** A frozen mid-air stream, used when motion is reduced. */
const STILL_STREAM: P[] = [[322, 0, 0], [350, 3, 1], [381, -5, 2], [414, 6, 0], [440, -8, 1], [468, 10, 2]].map(([y, dx, k], i) => ({ x: CX + dx, y, s: 1, r: (i % 2 ? 1 : -1) * 6, k }));

const FALLERS = [0, 0.55, 1.1, 1.65, 2.2, 2.75, 3.3, 3.85];

export function HourglassArt({ className = '', title }: { className?: string; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const id = (s: string) => `${s}-${uid}`;
  const geo = useMemo(() => {
    const ys: number[] = [];
    for (let y = TOP; y <= BOTTOM; y += 4) ys.push(y);
    ys.push(BOTTOM);
    const left = ys.map((y) => `${(CX - hw(y)).toFixed(1)},${y}`);
    const right = [...ys].reverse().map((y) => `${(CX + hw(y)).toFixed(1)},${y}`);
    const outline = `M${left.join(' L')} L${right.join(' L')} Z`;
    const edge = (inset: number, from: number, to: number, sign: 1 | -1) => {
      const pts: string[] = [];
      for (let y = from; y <= to; y += 4) pts.push(`${(CX + sign * Math.max(2, hw(y) - inset)).toFixed(1)},${y}`);
      return `M${pts.join(' L')}`;
    };
    const inner: string[] = [];
    for (let y = TOP + 3; y <= BOTTOM - 3; y += 4) inner.push(`${(CX - hw(y) + 6).toFixed(1)},${y}`);
    for (let y = BOTTOM - 3; y >= TOP + 3; y -= 4) inner.push(`${(CX + hw(y) - 6).toFixed(1)},${y}`);
    return {
      outline, inner: `M${inner.join(' L')} Z`,
      hlTopL: edge(10, 96, 250, -1), hlBotL: edge(10, 360, 506, -1),
      hlTopR: edge(8, 110, 230, 1), hlBotR: edge(8, 372, 500, 1),
      top: buildTopPile(), bottom: buildBottomPile(),
    };
  }, []);

  const person = (p: P, i: number) => (
    <use key={i} href={`#${id('person')}`} width="20" height="22" x={-10} y={-11} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.r.toFixed(1)}) scale(${p.s.toFixed(2)})`} fill={`url(#${id('blue' + p.k)})`} />
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false" style={{ overflow: 'visible' }}>
      <defs>
        {[['#9CC3FF', '#3F80F7', '#1C4DD4'], ['#74A8FF', '#2563EB', '#0B3BCB'], ['#5592FF', '#1D55E0', '#0A33B4'], ['#3F7DF2', '#1646CC', '#082A9C'], ['#2F6BE2', '#0F3AB3', '#061F7E']].map(([a, b, c], k) => (
          <linearGradient key={k} id={id('blue' + k)} x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.55" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
        ))}
        <radialGradient id={id('halo')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#CFE3FF" stopOpacity="0.55" /><stop offset="0.6" stopColor="#E7F0FF" stopOpacity="0.22" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></radialGradient>
        <linearGradient id={id('streak')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.9" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.05" /><stop offset="1" stopColor="#000" stopOpacity="0.25" /></linearGradient>
        <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6E767E" /><stop offset="0.12" stopColor="#C9CFD4" /><stop offset="0.28" stopColor="#FFFFFF" /><stop offset="0.45" stopColor="#9AA2AA" /><stop offset="0.62" stopColor="#E9ECEF" /><stop offset="0.82" stopColor="#8B939B" /><stop offset="1" stopColor="#5E656C" />
        </linearGradient>
        <linearGradient id={id('steelTop')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8A929A" /><stop offset="0.3" stopColor="#F4F6F8" /><stop offset="0.55" stopColor="#B4BBC2" /><stop offset="0.8" stopColor="#EEF0F2" /><stop offset="1" stopColor="#7F878F" />
        </linearGradient>
        <radialGradient id={id('well')} cx="0.5" cy="0.35" r="0.75"><stop offset="0" stopColor="#8F979F" /><stop offset="0.55" stopColor="#3A4047" /><stop offset="1" stopColor="#1A1E22" /></radialGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9FB3C4" stopOpacity="0.5" /><stop offset="0.18" stopColor="#FFFFFF" stopOpacity="0.28" /><stop offset="0.5" stopColor="#EAF3FA" stopOpacity="0.12" /><stop offset="0.82" stopColor="#FFFFFF" stopOpacity="0.3" /><stop offset="1" stopColor="#8CA3B6" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7C8E9D" /><stop offset="0.5" stopColor="#C8D4DE" /><stop offset="1" stopColor="#7C8E9D" /></linearGradient>
        <radialGradient id={id('shadow')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#0A2A43" stopOpacity="0.38" /><stop offset="1" stopColor="#0A2A43" stopOpacity="0" /></radialGradient>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id={id('drop')} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.1" floodColor="#071E5E" floodOpacity="0.45" /></filter>
        <clipPath id={id('clip')}><path d={geo.outline} /></clipPath>
        <symbol id={id('person')} viewBox="0 0 20 22"><circle cx="10" cy="5.6" r="4.7" /><path d="M1.4 21.4c0-5.8 3.6-8.8 8.6-8.8s8.6 3 8.6 8.8z" /><ellipse cx="8.1" cy="3.7" rx="1.9" ry="1.1" fill="#fff" fillOpacity="0.62" transform="rotate(-28 8.1 3.7)" /><path d="M4.2 17.2c.6-2.6 2.2-4 4.4-4.2" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.1" strokeLinecap="round" /><path d="M1.4 21.4h17.2" stroke="#031243" strokeOpacity="0.28" strokeWidth="1.4" /></symbol>
      </defs>

      {/* soft halo and ground shadow */}
      <ellipse cx={CX} cy={300} rx={250} ry={300} fill={`url(#${id('halo')})`} />
      <ellipse cx={CX} cy={558} rx={205} ry={19} fill={`url(#${id('shadow')})`} />
      <ellipse cx={CX} cy={551} rx={150} ry={6} fill="#06192A" fillOpacity="0.35" filter={`url(#${id('soft')})`} />
      {/* faint floor reflection of the plate */}
      <ellipse cx={CX} cy={566} rx={150} ry={5} fill="#fff" fillOpacity="0.5" />

      {/* bottom plate */}
      <g>
        <ellipse cx={CX} cy={541} rx={172} ry={15} fill="#4C535A" />
        <rect x={CX - 172} y={522} width={344} height={19} fill={`url(#${id('steel')})`} />
        <ellipse cx={CX} cy={522} rx={172} ry={15} fill={`url(#${id('steelTop')})`} />
        <ellipse cx={CX} cy={522} rx={152} ry={10.5} fill={`url(#${id('well')})`} />
        <path d={`M${CX - 168} 538 Q${CX} 556 ${CX + 168} 538`} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.4" />
        <ellipse cx={CX} cy={522} rx={171} ry={14.2} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.1" />
        <ellipse cx={CX} cy={522} rx={158} ry={11.6} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="0.8" />
        <rect x={CX - 118} y={523} width={34} height={17} fill={`url(#${id('streak')})`} opacity="0.8" />
        <rect x={CX + 62} y={523} width={20} height={17} fill={`url(#${id('streak')})`} opacity="0.45" />
        <path d={`M${CX - 172} 541 Q${CX} 560 ${CX + 172} 541`} fill="none" stroke="#1D2329" strokeOpacity="0.55" strokeWidth="1.6" />
      </g>

      <ellipse cx={CX} cy={518} rx={96} ry={8} fill="#2563EB" fillOpacity="0.35" filter={`url(#${id('soft')})`} />
      {/* people lying at the bottom */}
      <g filter={`url(#${id('drop')})`}>{geo.bottom.map(person)}</g>

      {/* the falling stream */}
      <g clipPath={`url(#${id('clip')})`} filter={`url(#${id('drop')})`}>
        {reduce
          ? STILL_STREAM.map(person)
          : FALLERS.map((begin, i) => (
            <g key={i} opacity="0">
              <use href={`#${id('person')}`} width="20" height="22" x={-10} y={-11} transform={`translate(${CX + (i % 2 ? 3 : -3)} 300) rotate(${i % 2 ? 8 : -8}) scale(0.95)`} fill={`url(#${id('blue' + (i % 3))})`}><animateTransform attributeName="transform" type="rotate" additive="sum" values="-9;9;-9" dur="2.2s" begin={`${begin}s`} repeatCount="indefinite" /></use>
              <animateTransform attributeName="transform" type="translate" values="0 -6; 0 150; 0 178" keyTimes="0;0.8;1" dur="4.4s" begin={`${begin}s`} repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.9 0.6; 0.3 0 0.5 1" />
              <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" dur="4.4s" begin={`${begin}s`} repeatCount="indefinite" />
            </g>
          ))}
      </g>

      {/* the glass body */}
      <path d={geo.outline} fill={`url(#${id('glass')})`} />
      <g clipPath={`url(#${id('clip')})`}>
        <ellipse cx={CX} cy={262} rx={104} ry={34} fill="#2563EB" fillOpacity="0.13" filter={`url(#${id('soft')})`} />
        <rect x={CX + 62} y={96} width={22} height={420} fill={`url(#${id('streak')})`} transform={`rotate(14 ${CX + 73} 300)`} opacity="0.7" />
        <rect x={CX - 98} y={110} width={9} height={380} fill={`url(#${id('streak')})`} transform={`rotate(-12 ${CX - 93} 300)`} opacity="0.55" />
      </g>

      {/* people piled at the top, inside the glass */}
      <g clipPath={`url(#${id('clip')})`} filter={`url(#${id('drop')})`}>{geo.top.map(person)}</g>

      {/* glass edge, reflections and shine */}
      <path d={geo.outline} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="3.2" strokeLinejoin="round" />
      <path d={geo.inner} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.1" strokeLinejoin="round" />
      <path d={geo.outline} fill="none" stroke="#5B7083" strokeOpacity="0.35" strokeWidth="0.8" strokeLinejoin="round" />
      <ellipse cx={CX} cy={TOP + 1} rx={hw(TOP) + 1} ry={7} fill="none" stroke="#243040" strokeOpacity="0.28" strokeWidth="1.4" />
      <ellipse cx={CX} cy={BOTTOM - 1} rx={hw(BOTTOM) + 1} ry={7} fill="none" stroke="#243040" strokeOpacity="0.22" strokeWidth="1.2" />
      <g filter={`url(#${id('soft')})`} strokeLinecap="round" fill="none">
        <path d={geo.hlTopL} stroke="#fff" strokeOpacity="0.85" strokeWidth="9" />
        <path d={geo.hlBotL} stroke="#fff" strokeOpacity="0.75" strokeWidth="8" />
        <path d={geo.hlTopR} stroke="#fff" strokeOpacity="0.6" strokeWidth="4" />
        <path d={geo.hlBotR} stroke="#fff" strokeOpacity="0.5" strokeWidth="4" />
      </g>
      <path d={geo.hlTopL} fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.95" transform="translate(5 0)" />
      <ellipse cx={CX} cy={NECK} rx={20} ry={5} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" />

      {/* top plate */}
      <g>
        <ellipse cx={CX} cy={72} rx={172} ry={15} fill="#4C535A" />
        <rect x={CX - 172} y={53} width={344} height={19} fill={`url(#${id('steel')})`} />
        <ellipse cx={CX} cy={53} rx={172} ry={15} fill={`url(#${id('steelTop')})`} />
        <ellipse cx={CX} cy={55} rx={152} ry={10.5} fill={`url(#${id('well')})`} />
        <path d={`M${CX - 168} 69 Q${CX} 87 ${CX + 168} 69`} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.4" />
        <ellipse cx={CX} cy={53} rx={171} ry={14.2} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.1" />
        <ellipse cx={CX} cy={55} rx={158} ry={11.6} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.8" />
        <ellipse cx={CX} cy={57} rx={110} ry={6.5} fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="1" />
        <rect x={CX - 118} y={54} width={34} height={17} fill={`url(#${id('streak')})`} opacity="0.8" />
        <rect x={CX + 62} y={54} width={20} height={17} fill={`url(#${id('streak')})`} opacity="0.45" />
        <path d={`M${CX - 172} 72 Q${CX} 91 ${CX + 172} 72`} fill="none" stroke="#1D2329" strokeOpacity="0.55" strokeWidth="1.6" />
      </g>
    </svg>
  );
}