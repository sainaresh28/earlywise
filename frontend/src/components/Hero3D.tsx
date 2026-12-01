import { useId, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';

/* Premium "soft 3D" hero art for the right-hand side of each page header.
   Pure SVG (no images, no WebGL): glossy cobalt / ceramic / frosted-glass objects with extruded edges, specular highlights and
   soft contact shadows, one scene per page idea. There is no card or background behind it: the objects sit straight on the page.
   Decorative only (aria-hidden). Floats gently and tilts with the pointer; both stand still with reduced motion. */

export type Hero3DKind = 'problem' | 'how' | 'features' | 'evidence' | 'governance' | 'alignment' | 'about' | 'docs';
export type Hero3DChip = { text: string; className: string };

type P = { p: string };
const u = (p: string, n: string) => `url(#${p}${n})`;
const FONT = 'Inter, system-ui, sans-serif';

/* ------------------------------------------------------------------ shared paint */

function Defs({ p }: P) {
  const lin = (id: string, stops: [number, string][], x2 = 1, y2 = 1) => (
    <linearGradient id={`${p}${id}`} x1="0" y1="0" x2={x2} y2={y2}>{stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
  );
  const rad = (id: string, stops: [number, string][]) => (
    <radialGradient id={`${p}${id}`} cx=".34" cy=".3" r=".85">{stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</radialGradient>
  );
  return (
    <defs>
      {lin('blue', [[0, '#6C97FF'], [0.45, '#2457F0'], [1, '#0B2A9E']])}
      {lin('blueSide', [[0, '#1B3FC4'], [1, '#08196B']], 0, 1)}
      {lin('blueTop', [[0, '#A5BEFF'], [1, '#5B86FF']], 0, 1)}
      {lin('aqua', [[0, '#C9F1FF'], [0.5, '#8FD3EA'], [1, '#3E9DBE']])}
      {lin('aquaSide', [[0, '#4FA9C9'], [1, '#2A7794']], 0, 1)}
      {lin('aquaTop', [[0, '#E6FAFF'], [1, '#A8E2F3']], 0, 1)}
      {lin('white', [[0, '#FFFFFF'], [1, '#D3DDF1']], 0, 1)}
      {lin('whiteSide', [[0, '#BCC9E4'], [1, '#93A5CB']], 0, 1)}
      {lin('shield', [[0, '#E3EDFF'], [1, '#9DB6F2']], 0, 1)}
      {lin('silver', [[0, '#FFFFFF'], [0.45, '#B7C4DE'], [1, '#6F81A8']])}
      {lin('dark', [[0, '#68738A'], [1, '#1B2232']], 0, 1)}
      {lin('glass', [[0, 'rgba(255,255,255,.95)'], [1, 'rgba(226,236,255,.6)']], 0, 1)}
      {lin('liquid', [[0, '#8FD3EA'], [1, '#2457F0']], 0, 1)}
      {rad('sphB', [[0, '#A9C2FF'], [0.45, '#2457F0'], [1, '#08196B']])}
      {rad('sphW', [[0, '#FFFFFF'], [0.55, '#E4EBF8'], [1, '#A9B7D4']])}
      {rad('sphA', [[0, '#F0FCFF'], [0.5, '#8FD3EA'], [1, '#2F86A6']])}
      {rad('lens', [[0, 'rgba(255,255,255,.92)'], [0.42, 'rgba(214,228,255,.4)'], [1, 'rgba(120,160,255,.22)']])}
      <filter id={`${p}blur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter>
      <filter id={`${p}drop`} x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="9" floodColor="#0A1F73" floodOpacity=".26" /></filter>
    </defs>
  );
}

const SETS = {
  blue: ['blue', 'blueSide', 'blueTop'],
  white: ['white', 'whiteSide', 'white'],
  aqua: ['aqua', 'aquaSide', 'aquaTop'],
  dark: ['dark', 'dark', 'dark'],
} as const;
type SetKey = keyof typeof SETS;

function Floor({ p, cx, cy, rx, ry }: P & { cx: number; cy: number; rx: number; ry: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#0A1F73" opacity=".2" filter={u(p, 'blur')} />;
}

/** A chunky extruded rounded slab: darker side face below, glossy front face, a soft top-edge highlight. */
function Slab({ p, x, y, w, h, r = 20, depth = 12, tone = 'blue', shadow = true, children }: P & { x: number; y: number; w: number; h: number; r?: number; depth?: number; tone?: SetKey; shadow?: boolean; children?: ReactNode }) {
  const [front, side] = SETS[tone];
  const light = tone === 'white';
  return (
    <g filter={shadow ? u(p, 'drop') : undefined}>
      <rect x={x} y={y + depth} width={w} height={h} rx={r} fill={u(p, side)} />
      <rect x={x} y={y} width={w} height={h} rx={r} fill={u(p, front)} />
      <rect x={x + 2} y={y + 1.5} width={w - 4} height={h * 0.5} rx={Math.max(r - 3, 4)} fill="#fff" opacity={light ? 0.45 : 0.16} />
      <rect x={x + 0.75} y={y + 0.75} width={w - 1.5} height={h - 1.5} rx={r - 0.75} fill="none" stroke={light ? '#B9C7E6' : '#fff'} strokeOpacity={light ? 0.8 : 0.38} strokeWidth="1.5" />
      {children}
    </g>
  );
}

function Sphere({ p, cx, cy, r, k = 'B', shadow = true }: P & { cx: number; cy: number; r: number; k?: 'B' | 'W' | 'A'; shadow?: boolean }) {
  return (
    <g>
      {shadow && <circle cx={cx + r * 0.18} cy={cy + r * 0.9} r={r * 0.8} fill="#0A1F73" opacity=".16" filter={u(p, 'blur')} />}
      <circle cx={cx} cy={cy} r={r} fill={u(p, `sph${k}`)} />
      {k === 'W' && <circle cx={cx} cy={cy} r={r - 0.5} fill="none" stroke="#B3C1DE" strokeWidth="1" />}
      <ellipse cx={cx - r * 0.34} cy={cy - r * 0.4} rx={r * 0.34} ry={r * 0.22} fill="#fff" opacity=".7" transform={`rotate(-32 ${cx - r * 0.34} ${cy - r * 0.4})`} />
    </g>
  );
}

function Orbit({ cx, cy, rx, ry, rot = 0 }: { cx: number; cy: number; rx: number; ry: number; rot?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rot} ${cx} ${cy})`} fill="none" stroke="#8FA3CF" strokeOpacity=".6" strokeWidth="1.3" />;
}

function Sparkle({ x, y, s = 10 }: { x: number; y: number; s?: number }) {
  return <path d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`} fill="#fff" stroke="#8FA9EC" strokeWidth="1" />;
}

/** A glass magnifier: cobalt ring, frosted lens, specular arc, handle at `angle` degrees (0 = right, 90 = down). */
function Lens({ p, cx, cy, r, angle = 45, ring = 14, children }: P & { cx: number; cy: number; r: number; angle?: number; ring?: number; children?: ReactNode }) {
  return (
    <g filter={u(p, 'drop')}>
      <g transform={`rotate(${angle} ${cx} ${cy})`}>
        <rect x={cx + r - 2} y={cy - ring * 0.62} width={r * 0.95} height={ring * 1.24} rx={ring * 0.62} fill={u(p, 'blueSide')} />
        <rect x={cx + r - 2} y={cy - ring * 0.62 - 2} width={r * 0.95} height={ring * 1.24} rx={ring * 0.62} fill={u(p, 'blue')} />
        <rect x={cx + r + 6} y={cy - ring * 0.38 - 2} width={r * 0.7} height="3" rx="1.5" fill="#fff" opacity=".45" />
      </g>
      <circle cx={cx} cy={cy} r={r} fill={u(p, 'lens')} />
      {children}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={u(p, 'blue')} strokeWidth={ring} />
      <circle cx={cx} cy={cy} r={r - ring / 2} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" />
      <path d={`M${cx - r * 0.66} ${cy - r * 0.2} A${r * 0.7} ${r * 0.7} 0 0 1 ${cx - r * 0.16} ${cy - r * 0.68}`} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function Tick({ x, y, s = 1, color = '#2457F0', w = 14 }: { x: number; y: number; s?: number; color?: string; w?: number }) {
  return <path d="M0 14 L15 29 L42 -4" transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

function Pill({ p, x, y, w, text, rot = -8 }: P & { x: number; y: number; w: number; text: string; rot?: number }) {
  return (
    <g transform={`rotate(${rot} ${x + w / 2} ${y + 15})`}>
      <Slab p={p} x={x} y={y} w={w} h={30} r={15} depth={7} tone="dark">
        <text x={x + w / 2} y={y + 20} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#fff" fontFamily={FONT} letterSpacing=".2">{text}</text>
      </Slab>
    </g>
  );
}

function Bar({ p, x, h, tone, base = 300, w = 40, dx = 15, dy = 10 }: P & { x: number; h: number; tone: SetKey; base?: number; w?: number; dx?: number; dy?: number }) {
  const [front, side, top] = SETS[tone];
  const y = base - h;
  return (
    <g>
      <polygon points={`${x + w},${y} ${x + w + dx},${y - dy} ${x + w + dx},${base - dy} ${x + w},${base}`} fill={u(p, side)} />
      <rect x={x} y={y} width={w} height={h} rx="3" fill={u(p, front)} />
      <polygon points={`${x},${y} ${x + dx},${y - dy} ${x + w + dx},${y - dy} ${x + w},${y}`} fill={u(p, top)} />
      <rect x={x + 4} y={y + 5} width="7" height={Math.max(h - 12, 4)} rx="3.5" fill="#fff" opacity=".22" />
    </g>
  );
}

/* ------------------------------------------------------------------ scenes */

/** Problem: a result slips out of a drawer, nobody owns it. */
function Problem({ p }: P) {
  return (
    <g>
      <Floor p={p} cx={205} cy={338} rx={150} ry={20} />
      <Orbit cx={205} cy={190} rx={175} ry={60} rot={-12} />
      <rect x="120" y="104" width="200" height="176" rx="26" fill={u(p, 'blueSide')} />
      <rect x="134" y="118" width="172" height="110" rx="14" fill="#0A1A66" />
      {[{ y: 118, t: 'Proof', o: 0.55 }, { y: 136, t: 'Owner', o: 0.74 }, { y: 154, t: 'Result', o: 0.95 }].map((c, i) => (
        <g key={c.t} transform={`rotate(${[-2, 1.5, -1][i]} 220 ${c.y + 30})`}>
          <rect x={146 + i * 6} y={c.y} width="146" height="54" rx="12" fill={u(p, 'glass')} opacity={c.o} />
          <rect x={146 + i * 6} y={c.y} width="146" height="54" rx="12" fill="none" stroke="#fff" strokeOpacity=".8" />
          <text x={212 + i * 6} y={c.y + (i < 2 ? 14 : 28)} fontSize={i < 2 ? 12 : 14} fontWeight="600" fill="#3B4A6B" fontFamily={FONT}>{c.t}</text>
        </g>
      ))}
      <Slab p={p} x={104} y={198} w={232} h={96} r={24} depth={14}>
        <Slab p={p} x={176} y={232} w={88} h={26} r={13} depth={6} shadow={false} />
      </Slab>
      <Lens p={p} cx={160} cy={170} r={36} angle={128} ring={13} />
      <g transform="rotate(16 326 262)">
        <Slab p={p} x={296} y={218} w={64} h={84} r={14} depth={8} tone="white">
          <text x="328" y="272" textAnchor="middle" fontSize="40" fontWeight="800" fill="#2457F0" fontFamily={FONT}>?</text>
        </Slab>
      </g>
      <Pill p={p} x={212} y={324} w={118} text="No owner yet" rot={-7} />
      <Sphere p={p} cx={356} cy={112} r={11} k="A" />
      <Sphere p={p} cx={64} cy={232} r={9} k="W" />
      <Sparkle x={330} y={66} />
    </g>
  );
}

/** How it works: an eight-stage loop, five stages done. */
function How({ p }: P) {
  const cx = 200, cy = 190, rx = 136, ry = 78, rot = -14, a = (rot * Math.PI) / 180;
  const pts = Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    return { x: cx + ex * Math.cos(a) - ey * Math.sin(a), y: cy + ex * Math.sin(a) + ey * Math.cos(a), done: i < 5 };
  });
  const tf = `rotate(${rot} ${cx} ${cy})`;
  return (
    <g>
      <Floor p={p} cx={200} cy={334} rx={150} ry={20} />
      <ellipse cx={cx} cy={cy + 14} rx={rx} ry={ry} transform={tf} fill="none" stroke={u(p, 'blueSide')} strokeWidth="32" />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} transform={tf} fill="none" stroke={u(p, 'blue')} strokeWidth="30" />
      <ellipse cx={cx} cy={cy - 4} rx={rx} ry={ry} transform={tf} fill="none" stroke="#fff" strokeOpacity=".38" strokeWidth="3" strokeDasharray="180 520" />
      <Slab p={p} x={150} y={146} w={100} h={96} r={28} depth={14} tone="white">
        <Tick x={176} y={178} s={1.1} />
      </Slab>
      {pts.map((q, i) => <Sphere key={i} p={p} cx={q.x} cy={q.y} r={q.done ? 14 : 13} k={q.done ? 'A' : 'W'} shadow={false} />)}
      <Pill p={p} x={262} y={318} w={104} text="Clock running" rot={-8} />
      <Sparkle x={338} y={86} />
      <Sparkle x={66} y={296} s={8} />
    </g>
  );
}

/** Features: the agent drafts, a person approves. */
function Features({ p }: P) {
  return (
    <g>
      <Floor p={p} cx={200} cy={338} rx={150} ry={20} />
      <Orbit cx={200} cy={200} rx={176} ry={52} rot={14} />
      <g transform="rotate(-13 160 300)"><Slab p={p} x={86} y={108} w={140} h={196} r={24} depth={10} tone="white">
        <rect x="104" y="132" width="52" height="9" rx="4.5" fill="#8FD3EA" /><rect x="104" y="152" width="98" height="8" rx="4" fill="#C9D5EB" /><rect x="104" y="170" width="74" height="8" rx="4" fill="#DCE4F3" />
      </Slab></g>
      <g transform="rotate(9 250 300)"><Slab p={p} x={178} y={96} w={140} h={200} r={24} depth={10} tone="aqua">
        <rect x="198" y="122" width="48" height="9" rx="4.5" fill="#fff" opacity=".85" /><rect x="198" y="142" width="92" height="8" rx="4" fill="#fff" opacity=".5" />
      </Slab></g>
      <Slab p={p} x={128} y={146} w={148} h={168} r={28} depth={14}>
        <rect x="150" y="172" width="46" height="10" rx="5" fill="#8FD3EA" />
        <rect x="150" y="194" width="98" height="9" rx="4.5" fill="#fff" opacity=".4" /><rect x="150" y="214" width="70" height="9" rx="4.5" fill="#fff" opacity=".28" />
        <rect x="150" y="262" width="96" height="30" rx="15" fill="#fff" opacity=".95" />
        <text x="198" y="282" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#1F4FE0" fontFamily={FONT}>Approve</text>
      </Slab>
      <g filter={u(p, 'drop')}>
        <circle cx="282" cy="150" r="30" fill={u(p, 'white')} stroke="#B9C7E6" strokeWidth="1.5" />
        <Tick x={266} y={138} s={0.62} w={12} />
      </g>
      <Sphere p={p} cx={70} cy={120} r={11} k="B" />
      <Sphere p={p} cx={344} cy={268} r={10} k="A" />
      <Sparkle x={346} y={78} />
    </g>
  );
}

/** Evidence: bars that rise, a trend line, a magnifier on the numbers. */
function Evidence({ p }: P) {
  const hs = [64, 98, 84, 140, 196];
  const trend: [number, number][] = [[176, 192], [214, 166], [252, 124], [300, 76]];
  return (
    <g>
      <Floor p={p} cx={200} cy={336} rx={160} ry={20} />
      <Slab p={p} x={44} y={298} w={312} h={22} r={11} depth={9} tone="white" />
      {hs.map((h, i) => <Bar key={i} p={p} x={68 + i * 52} h={h} tone={i === 4 ? 'aqua' : 'blue'} />)}
      <polyline points={trend.map((t) => t.join(',')).join(' ')} fill="none" stroke="#8FD3EA" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 11" />
      {trend.slice(0, 3).map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#fff" stroke="#3E9DBE" strokeWidth="3" />)}
      <path d="M300 62 L322 70 L304 88 Z" fill="#3E9DBE" />
      <Lens p={p} cx={112} cy={150} r={46} angle={58} ring={14}>
        <g opacity=".85"><rect x="82" y="150" width="26" height="40" rx="3" fill="#2457F0" opacity=".5" /><rect x="116" y="132" width="26" height="58" rx="3" fill="#2457F0" opacity=".5" /></g>
      </Lens>
      <Sphere p={p} cx={352} cy={150} r={12} k="B" />
      <Sphere p={p} cx={58} cy={60} r={8} k="W" />
      <Sparkle x={236} y={54} />
    </g>
  );
}

/** Governance: boundaries and a human decision. */
function Governance({ p }: P) {
  return (
    <g>
      <Floor p={p} cx={200} cy={340} rx={140} ry={19} />
      <g filter={u(p, 'drop')}>
        <path d="M200 52 L322 96 L322 192 C322 256 270 296 200 326 C130 296 78 256 78 192 L78 96 Z" fill={u(p, 'shield')} stroke="#fff" strokeWidth="2.5" />
        <path d="M200 74 L302 111 L302 191 C302 245 258 279 200 305 C142 279 98 245 98 191 L98 111 Z" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" />
      </g>
      <path d="M158 212 L158 176 A42 42 0 0 1 242 176 L242 212" fill="none" stroke={u(p, 'silver')} strokeWidth="20" strokeLinecap="round" />
      <path d="M164 180 A36 36 0 0 1 200 142" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".85" />
      <Slab p={p} x={128} y={200} w={144} h={104} r={26} depth={14}>
        <circle cx="200" cy="246" r="15" fill="#fff" /><rect x="194.5" y="250" width="11" height="30" rx="5" fill="#fff" />
      </Slab>
      <Pill p={p} x={236} y={322} w={146} text="A person signs off" rot={-7} />
      <Sphere p={p} cx={52} cy={152} r={10} k="B" />
      <Sphere p={p} cx={352} cy={186} r={11} k="A" />
      <Sparkle x={338} y={76} />
    </g>
  );
}

/** Alignment: six requirements ticked off. */
function Alignment({ p }: P) {
  const rows = [108, 142, 176, 210, 244];
  return (
    <g>
      <Floor p={p} cx={200} cy={338} rx={140} ry={19} />
      <Orbit cx={200} cy={190} rx={170} ry={56} rot={-16} />
      <Slab p={p} x={108} y={64} w={184} h={252} r={28} depth={14} />
      <rect x="124" y="94" width="152" height="214" rx="14" fill={u(p, 'white')} />
      {rows.map((y, i) => (
        <g key={y}>
          <rect x="138" y={y + 3} width="24" height="24" rx="7" fill={i < 4 ? u(p, 'blue') : 'none'} stroke={i < 4 ? 'none' : '#9DB0D6'} strokeWidth="2" strokeDasharray={i < 4 ? undefined : '4 3'} />
          {i < 4 && <Tick x={142.5} y={y + 9} s={0.3} color="#fff" w={9} />}
          <rect x="174" y={y + 5} width={[88, 74, 92, 66, 80][i]} height="7" rx="3.5" fill="#C9D5EB" /><rect x="174" y={y + 17} width={[54, 62, 44, 50, 40][i]} height="6" rx="3" fill="#DDE5F3" />
        </g>
      ))}
      <Slab p={p} x={158} y={46} w={84} h={36} r={15} depth={7} tone="dark"><rect x="184" y="56" width="32" height="8" rx="4" fill="#fff" opacity=".35" /></Slab>
      <Sphere p={p} cx={334} cy={130} r={12} k="A" />
      <Sphere p={p} cx={64} cy={248} r={10} k="B" />
      <Sparkle x={338} y={276} s={9} />
    </g>
  );
}

/** About: a prevention lab. A magnifier with a medical cross, and a flask. */
function About({ p }: P) {
  return (
    <g>
      <Floor p={p} cx={206} cy={348} rx={150} ry={18} />
      <Orbit cx={200} cy={190} rx={172} ry={70} rot={-24} />
      <Orbit cx={200} cy={190} rx={150} ry={56} rot={32} />
      <Lens p={p} cx={206} cy={170} r={88} angle={46} ring={22}>
        <circle cx="206" cy="170" r="76" fill="#6F97F7" opacity=".38" />
        <g filter={u(p, 'drop')}>
          <rect x="187" y="112" width="38" height="116" rx="10" fill={u(p, 'whiteSide')} transform="translate(0 8)" /><rect x="148" y="151" width="116" height="38" rx="10" fill={u(p, 'whiteSide')} transform="translate(0 8)" />
          <rect x="187" y="112" width="38" height="116" rx="10" fill={u(p, 'white')} /><rect x="148" y="151" width="116" height="38" rx="10" fill={u(p, 'white')} />
          <rect x="191" y="116" width="12" height="108" rx="6" fill="#8FB0FF" opacity=".28" />
        </g>
      </Lens>
      <g filter={u(p, 'drop')}>
        <path d="M70 262 L70 288 L48 330 Q42 346 60 346 L122 346 Q140 346 134 330 L112 288 L112 262 Z" fill={u(p, 'glass')} stroke="#B9C7E6" strokeWidth="1.5" />
        <path d="M54 322 L128 322 L134 332 Q140 346 122 346 L60 346 Q42 346 48 332 Z" fill={u(p, 'liquid')} />
        <rect x="64" y="250" width="54" height="14" rx="6" fill={u(p, 'blue')} />
        <circle cx="76" cy="334" r="4" fill="#fff" opacity=".7" /><circle cx="100" cy="330" r="3" fill="#fff" opacity=".6" />
      </g>
      <Sphere p={p} cx={352} cy={236} r={14} k="B" />
      <Sphere p={p} cx={318} cy={76} r={11} k="W" />
      <Sphere p={p} cx={40} cy={150} r={13} k="B" />
      <Sparkle x={104} y={66} />
    </g>
  );
}

/** Documentation: a product guide, plus a code tile for the technical docs. */
function Docs({ p }: P) {
  return (
    <g>
      <Floor p={p} cx={204} cy={338} rx={146} ry={19} />
      <g transform="rotate(-9 185 200)"><Slab p={p} x={96} y={84} w={176} h={224} r={20} depth={16} /></g>
      <g transform="rotate(5 215 190)"><Slab p={p} x={128} y={66} w={176} h={224} r={16} depth={9} tone="white">
        <rect x="150" y="96" width="62" height="12" rx="6" fill="#8FD3EA" />
        {[126, 146, 166, 186, 206].map((y, i) => <rect key={y} x="150" y={y} width={[120, 104, 116, 92, 108][i]} height="8" rx="4" fill="#C9D5EB" />)}
        <rect x="150" y="236" width="52" height="26" rx="13" fill={u(p, 'blue')} />
        <path d="M268 66 L268 124 L254 112 L240 124 L240 66 Z" fill={u(p, 'aqua')} />
      </Slab></g>
      <g transform="rotate(-6 326 256)">
        <Slab p={p} x={286} y={226} w={80} h={60} r={18} depth={9} tone="aqua">
          <text x="326" y="264" textAnchor="middle" fontSize="23" fontWeight="800" fill="#fff" fontFamily={FONT}>{'</>'}</text>
        </Slab>
      </g>
      <Pill p={p} x={216} y={322} w={110} text="Read first" rot={-8} />
      <Sphere p={p} cx={346} cy={110} r={11} k="B" />
      <Sphere p={p} cx={58} cy={246} r={9} k="W" />
      <Sparkle x={334} y={56} />
    </g>
  );
}

const SCENES: Record<Hero3DKind, (a: P) => ReactNode> = { problem: Problem, how: How, features: Features, evidence: Evidence, governance: Governance, alignment: Alignment, about: About, docs: Docs };

/* ------------------------------------------------------------------ frame (no card, no background) */

export function Hero3D({ kind, chips = [], className = '', compactOnPhone = true }: { kind: Hero3DKind; chips?: Hero3DChip[]; className?: string; compactOnPhone?: boolean }) {
  const p = `h3${useId().replace(/[^a-zA-Z0-9]/g, '')}${kind}-`;
  const reduce = useReducedMotion();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 90, damping: 16 }), sy = useSpring(my, { stiffness: 90, damping: 16 });
  const rotY = useTransform(sx, [-1, 1], [-7, 7]), rotX = useTransform(sy, [-1, 1], [6, -6]);
  const Scene = SCENES[kind];
  return (
    <div
      aria-hidden
      onPointerMove={reduce ? undefined : (e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set(((e.clientX - r.left) / r.width) * 2 - 1); my.set(((e.clientY - r.top) / r.height) * 2 - 1); }}
      onPointerLeave={() => { mx.set(0); my.set(0); }}
      className={`relative isolate mx-auto aspect-square w-full ${compactOnPhone ? 'max-w-[22rem] sm:max-w-md lg:max-w-none' : ''} ${className}`}
    >
      <motion.div
        style={reduce ? undefined : { rotateX: rotX, rotateY: rotY, transformPerspective: 900 }}
        initial={reduce ? false : { opacity: 0, scale: 0.92, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0"
      >
        <motion.svg viewBox="0 0 400 400" className="h-full w-full overflow-visible" role="presentation" animate={reduce ? undefined : { y: [0, -7, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
          <Defs p={p} />
          <Scene p={p} />
        </motion.svg>
      </motion.div>
      {chips.map((c, i) => (
        <motion.span key={c.text} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 + i * 0.15, duration: 0.5 }} className={`absolute z-10 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#0B2A9E] shadow-lift ring-1 ring-[#D5DEF2] ${c.className}`}>{c.text}</motion.span>
      ))}
    </div>
  );
}
