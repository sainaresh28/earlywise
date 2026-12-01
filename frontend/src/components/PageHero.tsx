import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';

/* Shared page-opening architecture: a framed photo with scroll parallax, floating status labels and a facts bar,
   plus a "next page" card that carries the next page's photo. Colours come from the theme tokens. */

const ease = [0.22, 1, 0.36, 1] as const;

export type HeroChip = { text: string; Icon: LucideIcon; tone?: 'white' | 'yellow' | 'night'; pos: string; phone?: boolean };
export type HeroStat = { value: string; label: string };

const chipTone = { white: 'bg-white text-ink ring-1 ring-line', yellow: 'bg-yellow text-ink', night: 'bg-night text-white' } as const;

export function HeroFrame({ src, alt, position = 'center', no, chips = [], stats = [] }: { src: string; alt: string; position?: string; no: string; chips?: HeroChip[]; stats?: HeroStat[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['-8%', '8%']);
  const imgScale = useTransform(scrollYProgress, [0, 1], [1.2, 1.06]);
  return (
    <div ref={ref} className="relative min-w-0">
      <div className="relative">
        {/* offset colour block behind the photo */}
        <span aria-hidden className="absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-[1.75rem] bg-yellow sm:translate-x-4 sm:translate-y-4" />
        <motion.figure initial={{ clipPath: 'inset(100% 0% 0% 0% round 28px)' }} animate={{ clipPath: 'inset(0% 0% 0% 0% round 28px)' }} transition={{ duration: 0.95, ease }} className="relative isolate aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-night sm:aspect-[16/11] lg:aspect-[4/5]">
          <motion.img src={src} alt={alt} loading="eager" decoding="async" style={{ y: imgY, scale: imgScale, objectPosition: position }} className="absolute inset-0 h-full w-full object-cover will-change-transform" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-night/70 via-night/5 to-night/25" />
          <span aria-hidden className="absolute bottom-3 start-4 font-display text-6xl font-extrabold leading-none text-white/25 sm:bottom-4 sm:start-6 sm:text-8xl">{no}</span>
        </motion.figure>
        {chips.map((c, i) => (
          <motion.div key={c.text} aria-hidden initial={{ opacity: 0, scale: 0.5, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.7 + i * 0.18, type: 'spring', stiffness: 170, damping: 13 }} className={`pointer-events-none absolute z-20 ${c.phone === false ? 'hidden sm:block' : ''} ${c.pos}`}>
            <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 4 + i * 0.8, repeat: Infinity, ease: 'easeInOut' }} className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-[11px] font-semibold shadow-lift sm:px-3.5 sm:py-2.5 sm:text-xs ${chipTone[c.tone ?? 'white']}`}>
              <c.Icon className="h-3.5 w-3.5 shrink-0" />{c.text}
            </motion.div>
          </motion.div>
        ))}
      </div>
      {stats.length > 0 && (
        <motion.dl initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.6, ease }} className="relative z-10 mx-2 -mt-6 grid grid-cols-3 divide-x divide-line rounded-2xl bg-white p-3 shadow-lift ring-1 ring-line sm:mx-6 sm:-mt-8 sm:p-4">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0 px-2 text-center sm:px-3">
              <dt className="font-display text-xl font-extrabold leading-none tracking-[-0.03em] text-night sm:text-3xl">{s.value}</dt>
              <dd className="mt-1.5 text-[10px] font-semibold leading-tight text-muted sm:text-xs">{s.label}</dd>
            </div>
          ))}
        </motion.dl>
      )}
    </div>
  );
}

export function NextUp({ to, no, label, blurb, image, position = 'center' }: { to: string; no: string; label: string; blurb: string; image: string; position?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: false, amount: 0.3 }} transition={{ duration: 0.6, ease }} className="mt-16 md:mt-24">
      <Link to={to} className="group relative block overflow-hidden rounded-[1.75rem] bg-night text-white">
        <img src={image} alt="" loading="lazy" decoding="async" style={{ objectPosition: position }} className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-[1400ms] ease-out group-hover:scale-105" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-night via-night/75 to-night/10" />
        <div className="relative flex min-h-[13rem] items-end justify-between gap-6 p-6 sm:min-h-[17rem] sm:p-10">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow">Next · {no}</p>
            <p className="mt-2 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">{label}</p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">{blurb}</p>
          </div>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-yellow text-ink transition-transform duration-300 group-hover:rotate-45 sm:h-16 sm:w-16"><ArrowUpRight className="h-6 w-6 transition-transform duration-300 group-hover:-rotate-45" /></span>
        </div>
      </Link>
    </motion.div>
  );
}
