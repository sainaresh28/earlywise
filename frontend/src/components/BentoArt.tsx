import { useId } from 'react';
import { useReducedMotion } from 'framer-motion';

/** Premium illustrations for the "Why teams trust it" bento, drawn in the same language as the hourglass:
 *  polished steel, clear glass, glossy blue. Decorative only (hidden from screen readers); they hold still with reduced motion. */

function useIds() {
  const uid = useId().replace(/:/g, '');
  return { id: (s: string) => `${s}-${uid}`, reduce: Boolean(useReducedMotion()) };
}

const STEEL = [['0', '#6E767E'], ['0.14', '#C9CFD4'], ['0.3', '#FFFFFF'], ['0.48', '#9AA2AA'], ['0.66', '#E9ECEF'], ['0.84', '#8B939B'], ['1', '#5E656C']] as const;

function Defs({ id }: { id: (s: string) => string }) {
  return (
    <>
      <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="1">{STEEL.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
      <linearGradient id={id('blue')} x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#74A8FF" /><stop offset="0.5" stopColor="#2563EB" /><stop offset="1" stopColor="#0A33B4" /></linearGradient>
      <linearGradient id={id('deep')} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#3F7DF2" /><stop offset="0.55" stopColor="#1646CC" /><stop offset="1" stopColor="#071F7A" /></linearGradient>
      <linearGradient id={id('pearl')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCE9F5" /></linearGradient>
      <linearGradient id={id('streak')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <radialGradient id={id('halo')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#CFE3FF" stopOpacity="0.6" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></radialGradient>
      <radialGradient id={id('shadow')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#0A2A43" stopOpacity="0.36" /><stop offset="1" stopColor="#0A2A43" stopOpacity="0" /></radialGradient>
      <filter id={id('soft')} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
      <filter id={id('drop')} x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#0A2A43" floodOpacity="0.28" /></filter>
    </>
  );
}

const bob = (dur: number, delay: number, amp = 5) => (
  <animateTransform attributeName="transform" type="translate" values={`0 0;0 -${amp};0 0`} keyTimes="0;0.5;1" dur={`${dur}s`} begin={`${delay}s`} repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" />
);

/** A glossy phone with floating glass notification cards: patients are never left guessing. */
export function PhoneArt({ className = '' }: { className?: string }) {
  const { id, reduce } = useIds();
  const card = (x: number, y: number, w: number, badge: 'bell' | 'check' | 'person', delay: number) => (
    <g key={y} transform={`translate(${x} ${y})`}>
      <g filter={`url(#${id('drop')})`}>
        {!reduce && bob(4.2, delay, 5)}
        <rect width={w} height={50} rx={15} fill="#fff" fillOpacity="0.93" stroke="#fff" strokeWidth="1.2" />
        <rect x={0.6} y={0.6} width={w - 1.2} height={48.8} rx={14.4} fill="none" stroke="#B8CCE0" strokeOpacity="0.7" strokeWidth="0.8" />
        <circle cx={27} cy={25} r={15.5} fill={`url(#${id('blue')})`} />
        <ellipse cx={22} cy={18.5} rx={7} ry={3.6} fill="#fff" fillOpacity="0.45" transform="rotate(-28 22 18.5)" />
        {badge === 'bell' && <g transform="translate(27 25)" fill="#fff"><path d="M0-7.6c-4 0-5.7 2.9-5.7 6.2v3.4L-7.8 4.6h15.6L5.7 2V-1.4C5.7-4.7 4-7.6 0-7.6z" /><circle cy="7.6" r="1.9" /></g>}
        {badge === 'check' && <path d="M20.5 25.5l5 5 9-10.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />}
        {badge === 'person' && <g transform="translate(27 25)" fill="#fff"><circle cy="-4.4" r="4.2" /><path d="M-8 9c0-5 3.4-7.6 8-7.6s8 2.6 8 7.6z" /></g>}
        <rect x={52} y={14} width={w * 0.46} height={7} rx={3.5} fill="#0A2A43" fillOpacity="0.82" />
        <rect x={52} y={28} width={w * 0.62} height={6} rx={3} fill="#5B7083" fillOpacity="0.38" />
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 300 360" className={className} aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      <defs>
        <Defs id={id} />
        <linearGradient id={id('screen')} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#4C86F0" /><stop offset="0.5" stopColor="#1B4FBF" /><stop offset="1" stopColor="#0A2260" /></linearGradient>
        <clipPath id={id('scr')}><rect x={95} y={37} width={110} height={258} rx={22} /></clipPath>
      </defs>
      <ellipse cx={150} cy={190} rx={150} ry={170} fill={`url(#${id('halo')})`} />
      <ellipse cx={150} cy={338} rx={96} ry={13} fill={`url(#${id('shadow')})`} />
      <g transform="rotate(-7 150 185)" filter={`url(#${id('drop')})`}>
        <rect x={86} y={28} width={128} height={276} rx={30} fill={`url(#${id('steel')})`} />
        <rect x={88} y={30} width={124} height={272} rx={28} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1" />
        <rect x={82} y={96} width={4} height={26} rx={2} fill="#8B939B" /><rect x={82} y={132} width={4} height={26} rx={2} fill="#8B939B" /><rect x={214} y={118} width={4} height={44} rx={2} fill="#8B939B" />
        <rect x={94} y={36} width={112} height={260} rx={23} fill="#06101F" />
        <rect x={95} y={37} width={110} height={258} rx={22} fill={`url(#${id('screen')})`} />
        <g clipPath={`url(#${id('scr')})`}>
          <circle cx={178} cy={86} r={52} fill="#8FD3EA" fillOpacity="0.45" filter={`url(#${id('soft')})`} />
          <circle cx={112} cy={250} r={60} fill="#6AA2FF" fillOpacity="0.4" filter={`url(#${id('soft')})`} />
          <rect x={150} y={20} width={30} height={290} fill={`url(#${id('streak')})`} transform="rotate(18 165 160)" opacity="0.55" />
          <text x={150} y={96} textAnchor="middle" fontSize="30" fontWeight="300" fill="#fff" fillOpacity="0.92" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>10:24</text>
        </g>
        <rect x={131} y={44} width={38} height={11} rx={5.5} fill="#05080F" />
      </g>
      {card(26, 126, 186, 'bell', 0)}
      {card(78, 190, 186, 'check', 0.7)}
      {card(34, 254, 172, 'person', 1.4)}
    </svg>
  );
}

/** Three glass blocks joined by steel links, each lighting up in turn, the last one sealed: a signed audit trail. */
export function AuditArt({ className = '' }: { className?: string }) {
  const { id, reduce } = useIds();
  const xs = [12, 92, 172];
  return (
    <svg viewBox="0 0 260 130" className={className} aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      <defs>
        <Defs id={id} />
        <linearGradient id={id('glassD')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.34" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.1" /><stop offset="1" stopColor="#8FD3EA" stopOpacity="0.2" /></linearGradient>
        <radialGradient id={id('glow')} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#5C98FF" stopOpacity="0.85" /><stop offset="1" stopColor="#2563EB" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx={130} cy={108} rx={118} ry={10} fill="#000" fillOpacity="0.28" filter={`url(#${id('soft')})`} />
      {[0, 1].map((i) => (
        <g key={i}>
          <rect x={xs[i] + 68} y={44} width={24} height={13} rx={6.5} fill={`url(#${id('steel')})`} />
          <rect x={xs[i] + 68.5} y={44.5} width={23} height={12} rx={6} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="0.8" />
          <rect x={xs[i] + 74} y={47.5} width={12} height={6} rx={3} fill="#0A1A2C" fillOpacity="0.55" />
        </g>
      ))}
      {xs.map((x, i) => (
        <g key={x}>
          <rect x={x - 2} y={8} width={72} height={72} rx={20} fill={`url(#${id('glow')})`} opacity="0.5" filter={`url(#${id('soft')})`} />
          <rect x={x} y={14} width={68} height={68} rx={19} fill={`url(#${id('glassD')})`} stroke="#fff" strokeOpacity="0.7" strokeWidth="1.4" />
          <rect x={x + 5} y={19} width={58} height={58} rx={15} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1" />
          <rect x={x + 16} y={30} width={36} height={36} rx={11} fill={`url(#${id('blue')})`}>{!reduce && <animate attributeName="opacity" values="0.5;1;1;0.5" keyTimes="0;0.2;0.8;1" dur="3.6s" begin={`${i * 0.7}s`} repeatCount="indefinite" />}</rect>
          <ellipse cx={x + 28} cy={36.5} rx={9} ry={3.8} fill="#fff" fillOpacity="0.42" transform={`rotate(-24 ${x + 28} 36.5)`} />
          {i < 2
            ? <path d={`M${x + 25} ${48.5}l6.6 6.6 11-12.4`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            : <g><circle cx={x + 34} cy={48} r={13.5} fill={`url(#${id('steel')})`} /><circle cx={x + 34} cy={48} r={9.6} fill={`url(#${id('deep')})`} /><path d={`M${x + 29} ${48.4}l3.7 3.7 6.6-7.6`} fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></g>}
          <rect x={x + 6} y={88} width={56} height={4} rx={2} fill="#fff" fillOpacity="0.28" />
          <rect x={x + 16} y={97} width={36} height={4} rx={2} fill="#fff" fillOpacity="0.16" />
        </g>
      ))}
    </svg>
  );
}

/** A steel-rimmed glass shield with a person at its heart: screening information, with a person in the loop. */
export function ShieldArt({ className = '' }: { className?: string }) {
  const { id, reduce } = useIds();
  const shield = 'M130 18C158 34 198 44 234 44C234 150 212 232 130 284C48 232 26 150 26 44C62 44 102 34 130 18Z';
  return (
    <svg viewBox="0 0 260 310" className={className} aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      <defs>
        <Defs id={id} />
        <linearGradient id={id('glassL')} x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#F4FAFF" /><stop offset="0.6" stopColor="#CBE2F5" /><stop offset="1" stopColor="#A9CBE6" /></linearGradient>
        <linearGradient id={id('person')} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#BCD4F5" /></linearGradient>
        <clipPath id={id('clip')}><path d={shield} /></clipPath>
      </defs>
      <ellipse cx={130} cy={150} rx={150} ry={160} fill={`url(#${id('halo')})`} />
      <ellipse cx={130} cy={298} rx={80} ry={9} fill={`url(#${id('shadow')})`} />
      <g filter={`url(#${id('drop')})`}>
        {!reduce && bob(5, 0, 6)}
        <path d={shield} fill={`url(#${id('steel')})`} />
        <path d={shield} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.2" />
        <g transform="translate(130 160) scale(0.93) translate(-130 -160)"><path d={shield} fill={`url(#${id('glassL')})`} stroke="#6E7F8F" strokeOpacity="0.5" strokeWidth="1" /></g>
        <g transform="translate(130 160) scale(0.82) translate(-130 -160)">
          <path d={shield} fill={`url(#${id('deep')})`} />
          <g clipPath={`url(#${id('clip')})`}><rect x={40} y={0} width={46} height={320} fill={`url(#${id('streak')})`} transform="rotate(16 63 160)" opacity="0.55" /></g>
        </g>
        <g>
          <circle cx={130} cy={120} r={21} fill={`url(#${id('person')})`} />
          <ellipse cx={123} cy={112} rx={8} ry={4.6} fill="#fff" fillOpacity="0.85" transform="rotate(-28 123 112)" />
          <path d="M88 212c0-34 18-54 42-54s42 20 42 54c0 3-1 4-4 4H92c-3 0-4-1-4-4z" fill={`url(#${id('person')})`} />
          <path d="M96 196c3-14 11-24 24-27" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="translate(184 232)">
          <circle r={28} fill={`url(#${id('steel')})`} />
          <circle r={21.5} fill={`url(#${id('blue')})`} />
          <ellipse cx={-6} cy={-10} rx={11} ry={5} fill="#fff" fillOpacity="0.45" transform="rotate(-28 -6 -10)" />
          <path d="M-9 1.5l6.6 6.6L10-6.5" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}
