import { motion, useReducedMotion } from 'framer-motion';
import { Check, Clock3, UserRound } from 'lucide-react';

export function CareLoopGraphic() {
  const reduce = useReducedMotion();
  const transition = reduce ? { duration: 0 } : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' as const };
  return <div className="relative mx-auto aspect-square max-w-[520px] overflow-hidden rounded-lg bg-deep p-5 text-white shadow-soft md:p-7">
    <div className="absolute -end-20 -top-20 h-64 w-64 rounded-lg border border-white/10" />
    <div className="absolute -bottom-28 -start-20 h-80 w-80 rounded-lg border border-white/10" />
    <div className="absolute inset-5 rounded-md border border-white/10 md:inset-7" />
    <div className="absolute start-7 top-7 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60 md:start-10 md:top-10"><span className="h-1.5 w-1.5 rounded-[2px] bg-mint" /> Care loop / live prototype</div>
    <svg viewBox="0 0 400 400" className="relative h-full w-full" aria-label="Animated care loop showing results moving through accountable stages">
      <motion.circle cx="200" cy="200" r="134" fill="none" stroke="currentColor" className="text-white/10" strokeWidth="1" strokeDasharray="2 10" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 32, repeat: Infinity, ease: 'linear' }} style={{ transformOrigin: '200px 200px' }} />
      <circle cx="200" cy="200" r="94" fill="none" stroke="currentColor" className="text-white/20" strokeWidth="1" />
      <motion.path d="M200 106 A94 94 0 1 1 122 244" fill="none" stroke="currentColor" className="text-yellow" strokeWidth="5" strokeLinecap="round" strokeDasharray="420" animate={reduce ? undefined : { strokeDashoffset: [220, 0, 220] }} transition={transition} />
      <motion.path d="M122 244 l-4 -22 M122 244 l22 -1" fill="none" stroke="currentColor" className="text-yellow" strokeWidth="5" strokeLinecap="round" animate={reduce ? undefined : { opacity: [1, .4, 1] }} transition={transition} />
      {[[200,106,'coral'],[294,200,'yellow'],[200,294,'mint'],[106,200,'lilac']].map(([cx,cy,tone], index) => <motion.circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="9" fill="currentColor" className={`text-${tone}`} animate={reduce ? undefined : { scale: [1, 1.35, 1], opacity: [1, .68, 1] }} transition={{ ...transition, delay: index * .4 }} style={{ transformOrigin: `${cx}px ${cy}px` }} />)}
      <circle cx="200" cy="200" r="48" fill="currentColor" className="text-blue" />
      <motion.path d="m181 200 13 13 27-30" fill="none" stroke="currentColor" className="text-white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay: .35 }} />
      <text x="200" y="356" textAnchor="middle" fill="currentColor" className="text-white/70" fontSize="11" letterSpacing="2">VERIFIED ENDING</text>
    </svg>
    <div className="absolute bottom-7 start-7 end-7 grid grid-cols-3 gap-2 md:bottom-10 md:start-10 md:end-10"><div className="rounded-sm border border-white/10 bg-white/5 p-2"><UserRound className="h-3.5 w-3.5 text-lilac" /><p className="mt-2 text-[9px] text-white/60">Owner</p><p className="text-[10px] font-semibold">Assigned</p></div><div className="rounded-sm border border-white/10 bg-white/5 p-2"><Clock3 className="h-3.5 w-3.5 text-yellow" /><p className="mt-2 text-[9px] text-white/60">Clock</p><p className="text-[10px] font-semibold">Running</p></div><div className="rounded-sm border border-white/10 bg-white/5 p-2"><Check className="h-3.5 w-3.5 text-mint" /><p className="mt-2 text-[9px] text-white/60">Proof</p><p className="text-[10px] font-semibold">Required</p></div></div>
  </div>;
}
