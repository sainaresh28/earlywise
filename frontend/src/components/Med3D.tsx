import { useRef, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';

/* Realistic 3D-style medical objects drawn as layered SVG: soft gradients, specular highlights, contact shadows.
   Palette follows the reference images (teal-blue #1A6F8F, navy, white) with the orange kit and red heart accents. */

type P = { className?: string; size?: number };
const S = ({ size = 200, children, className = '', label }: { size?: number; children: ReactNode; className?: string; label: string }) => (
  <svg role="img" aria-label={label} viewBox="0 0 200 200" width={size} height={size} className={`obj-3d ${className}`} style={{ overflow: 'visible' }}>{children}</svg>
);
const Shadow = ({ cx = 100, cy = 186, rx = 56 }: { cx?: number; cy?: number; rx?: number }) => <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.14} fill="#0A2A43" opacity=".16" />;

export function Heart3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D heart with pulse line">
      <defs>
        <radialGradient id="hrt" cx="35%" cy="28%" r="80%"><stop offset="0" stopColor="#FF9AA4" /><stop offset=".45" stopColor="#E8394F" /><stop offset="1" stopColor="#8E1630" /></radialGradient>
        <linearGradient id="hrtHi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <Shadow rx={52} />
      <g className="ew-beat">
        <path d="M100 172 C40 130 18 96 18 66 C18 40 38 24 60 24 C78 24 92 34 100 48 C108 34 122 24 140 24 C162 24 182 40 182 66 C182 96 160 130 100 172Z" fill="url(#hrt)" />
        <path d="M44 52 C48 40 60 34 72 36 C58 40 50 48 48 62 C42 62 40 58 44 52Z" fill="url(#hrtHi)" opacity=".9" />
        <path d="M100 172 C70 150 52 130 42 108" stroke="#fff" strokeOpacity=".12" strokeWidth="6" fill="none" strokeLinecap="round" />
      </g>
      <path d="M8 104 H62 L74 78 L92 134 L108 60 L122 112 L132 104 H192" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity=".28" />
      <path className="ew-ecg" d="M8 104 H62 L74 78 L92 134 L108 60 L122 112 L132 104 H192" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </S>
  );
}

export function Capsule3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D capsule">
      <defs>
        <linearGradient id="capA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5FB8D6" /><stop offset=".5" stopColor="#1A6F8F" /><stop offset="1" stopColor="#0F4560" /></linearGradient>
        <linearGradient id="capB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".6" stopColor="#E3EEF3" /><stop offset="1" stopColor="#B9CFDA" /></linearGradient>
      </defs>
      <Shadow rx={60} cy={178} />
      <g transform="rotate(-35 100 100)">
        <path d="M100 56 H60 a36 36 0 0 0 0 72 H100Z" fill="url(#capA)" />
        <path d="M100 56 H140 a36 36 0 0 1 0 72 H100Z" fill="url(#capB)" />
        <rect x="52" y="64" width="86" height="9" rx="4.5" fill="#fff" opacity=".55" />
        <rect x="102" y="66" width="34" height="6" rx="3" fill="#fff" opacity=".9" />
        <path d="M100 56 V128" stroke="#0A2A43" strokeOpacity=".18" strokeWidth="2" />
      </g>
    </S>
  );
}

export function MedKit3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D medical kit">
      <defs>
        <linearGradient id="kit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFC25E" /><stop offset=".55" stopColor="#F5A623" /><stop offset="1" stopColor="#D17F0C" /></linearGradient>
        <linearGradient id="kitTop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFD48A" /><stop offset="1" stopColor="#F5A623" /></linearGradient>
      </defs>
      <Shadow rx={62} cy={182} />
      <path d="M72 62 V50 a10 10 0 0 1 10-10 h36 a10 10 0 0 1 10 10 V62" fill="none" stroke="#B86F0B" strokeWidth="9" strokeLinecap="round" />
      <rect x="26" y="58" width="148" height="116" rx="24" fill="url(#kit)" />
      <path d="M26 82 a24 24 0 0 1 24-24 h100 a24 24 0 0 1 24 24 v6 H26Z" fill="url(#kitTop)" opacity=".9" />
      <rect x="32" y="64" width="136" height="5" rx="2.5" fill="#fff" opacity=".45" />
      <rect x="84" y="94" width="32" height="56" rx="8" fill="#fff" /><rect x="72" y="106" width="56" height="32" rx="8" fill="#fff" />
      <rect x="84" y="94" width="32" height="56" rx="8" fill="none" stroke="#1A6F8F" strokeOpacity=".15" />
    </S>
  );
}

export function Stethoscope3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D stethoscope">
      <defs>
        <linearGradient id="tube" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2B4A63" /><stop offset="1" stopColor="#0A2A43" /></linearGradient>
        <radialGradient id="metal" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".4" stopColor="#CFE0E8" /><stop offset="1" stopColor="#6F8FA1" /></radialGradient>
      </defs>
      <Shadow rx={50} cy={188} />
      <path d="M52 22 C40 22 38 44 42 62 C48 96 76 108 100 108 C124 108 152 96 158 62 C162 44 160 22 148 22" fill="none" stroke="url(#tube)" strokeWidth="9" strokeLinecap="round" />
      <path d="M100 108 C100 140 96 150 120 152 C150 154 160 136 154 120" fill="none" stroke="url(#tube)" strokeWidth="9" strokeLinecap="round" />
      <circle cx="52" cy="20" r="8" fill="url(#metal)" /><circle cx="148" cy="20" r="8" fill="url(#metal)" />
      <circle cx="152" cy="116" r="26" fill="url(#metal)" /><circle cx="152" cy="116" r="17" fill="#EAF2F6" /><circle cx="152" cy="116" r="11" fill="#1A6F8F" opacity=".9" />
      <ellipse cx="143" cy="104" rx="10" ry="5" fill="#fff" opacity=".75" transform="rotate(-30 143 104)" />
    </S>
  );
}

export function Shield3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D shield with check mark">
      <defs>
        <linearGradient id="shd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6CC3DF" /><stop offset=".5" stopColor="#1A6F8F" /><stop offset="1" stopColor="#0A2A43" /></linearGradient>
        <linearGradient id="shdIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".38" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <Shadow rx={46} />
      <path d="M100 14 L170 40 V94 C170 138 140 168 100 184 C60 168 30 138 30 94 V40Z" fill="url(#shd)" />
      <path d="M100 24 L160 46 V94 C160 100 160 104 158 110 C130 90 70 84 40 108 C40 104 40 100 40 94 V46Z" fill="url(#shdIn)" />
      <path d="M68 100 L92 124 L136 76" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
    </S>
  );
}

export function Syringe3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D syringe">
      <defs>
        <linearGradient id="syr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#CFE0E8" /></linearGradient>
        <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6CC3DF" /><stop offset="1" stopColor="#1A6F8F" /></linearGradient>
      </defs>
      <Shadow rx={56} cy={176} />
      <g transform="rotate(-38 100 100)">
        <rect x="52" y="82" width="92" height="36" rx="10" fill="url(#syr)" stroke="#B9CFDA" />
        <rect x="58" y="90" width="58" height="20" rx="6" fill="url(#liq)" />
        {[70, 82, 94, 106].map((x) => <rect key={x} x={x} y="82" width="2.5" height={x % 24 === 10 ? 12 : 8} fill="#0A2A43" opacity=".55" />)}
        <rect x="144" y="94" width="20" height="12" rx="3" fill="#B9CFDA" /><rect x="164" y="98" width="26" height="4" rx="2" fill="#8DA6B4" />
        <rect x="30" y="94" width="22" height="12" rx="3" fill="#0A2A43" /><rect x="20" y="82" width="9" height="36" rx="4.5" fill="#134F68" />
        <rect x="60" y="86" width="54" height="5" rx="2.5" fill="#fff" opacity=".7" />
      </g>
    </S>
  );
}

export function Flask3D({ size, className }: P) {
  return (
    <S size={size} className={className} label="3D lab flask">
      <defs>
        <linearGradient id="gls" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#DCEBF1" /><stop offset=".4" stopColor="#FFFFFF" /><stop offset="1" stopColor="#C3DAE5" /></linearGradient>
        <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7FD0E8" /><stop offset="1" stopColor="#1A6F8F" /></linearGradient>
      </defs>
      <Shadow rx={50} cy={184} />
      <path d="M78 22 H122 V30 H116 V78 L160 150 C170 168 160 182 142 182 H58 C40 182 30 168 40 150 L84 78 V30 H78Z" fill="url(#gls)" stroke="#B9CFDA" strokeWidth="2" />
      <path d="M62 128 C80 118 98 140 120 130 C132 125 142 128 150 136 L160 152 C168 168 158 178 142 178 H58 C42 178 32 168 42 152Z" fill="url(#fl)" />
      <circle cx="90" cy="150" r="5" fill="#fff" opacity=".7" /><circle cx="112" cy="162" r="3.5" fill="#fff" opacity=".6" /><circle cx="126" cy="146" r="4" fill="#fff" opacity=".55" />
      <rect x="86" y="34" width="5" height="40" rx="2.5" fill="#fff" opacity=".85" />
    </S>
  );
}

const registry = { heart: Heart3D, capsule: Capsule3D, kit: MedKit3D, steth: Stethoscope3D, shield: Shield3D, syringe: Syringe3D, flask: Flask3D } as const;
export type MedKind = keyof typeof registry;

/** A cluster of floating 3D medical objects that tilt toward the pointer. */
export function MedScene({ items, className = '', size = 300 }: { items?: { kind: MedKind; x: string; y: string; s: number; z?: number; bob?: 1 | 2; rot?: number }[]; className?: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = !!useReducedMotion();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 18 }), sy = useSpring(my, { stiffness: 120, damping: 18 });
  const rotY = useTransform(sx, [-1, 1], [-9, 9]), rotX = useTransform(sy, [-1, 1], [7, -7]);
  const layout = items ?? [
    { kind: 'heart', x: '30%', y: '34%', s: 0.62, z: 40, bob: 1 },
    { kind: 'kit', x: '70%', y: '28%', s: 0.46, z: 20, bob: 2, rot: 8 },
    { kind: 'capsule', x: '64%', y: '72%', s: 0.38, z: 60, bob: 1, rot: -10 },
    { kind: 'steth', x: '24%', y: '74%', s: 0.4, z: 10, bob: 2 },
  ];
  const move = (e: React.PointerEvent) => { if (reduce) return; const r = ref.current?.getBoundingClientRect(); if (!r) return; mx.set(((e.clientX - r.left) / r.width) * 2 - 1); my.set(((e.clientY - r.top) / r.height) * 2 - 1); };
  const leave = () => { mx.set(0); my.set(0); };
  return (
    <div ref={ref} onPointerMove={move} onPointerLeave={leave} className={`stage-3d relative aspect-square w-full ${className}`} style={{ maxWidth: size }}>
      <motion.div className="absolute inset-0" style={reduce ? undefined : { rotateX: rotX, rotateY: rotY, transformStyle: 'preserve-3d' }}>
        <span aria-hidden className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,.95),rgba(143,211,234,.55)_45%,rgba(26,111,143,.18)_75%,transparent_76%)]" />
        <span aria-hidden className="absolute inset-[8%] rounded-full ring-1 ring-white/70" />
        {layout.map((it, i) => {
          const C = registry[it.kind];
          return (
            <div key={i} className={it.bob === 2 ? 'ew-bob2' : 'ew-bob'} style={{ position: 'absolute', left: it.x, top: it.y, width: `${it.s * 100}%`, transform: `translate(-50%, -50%) translateZ(${it.z ?? 0}px) rotate(${it.rot ?? 0}deg)`, animationDelay: `${i * -1.3}s` }}>
              <C size={undefined} className="h-auto w-full" />
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

/** Single object on a soft disc: for cards, empty states and page headers. */
export function MedBadge({ kind, size = 120, className = '' }: { kind: MedKind; size?: number; className?: string }) {
  const C = registry[kind];
  return (
    <div className={`relative flex items-center justify-center ${className}`} style={{ width: size, height: size }} aria-hidden>
      <span className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_35%_28%,#fff,rgba(143,211,234,.55)_55%,rgba(26,111,143,.16))] ring-1 ring-white/80" />
      <div className="ew-bob relative w-[78%]"><C className="h-auto w-full" /></div>
    </div>
  );
}
