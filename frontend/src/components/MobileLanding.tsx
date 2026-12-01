import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { HourglassArt } from '@/components/HourglassArt';
import { AuditArt, PhoneArt, ShieldArt } from '@/components/BentoArt';
import { ArrowRight, ArrowUpRight, BellRing, Check, ClipboardCheck, Timer } from 'lucide-react';
import { FilledButton, HeroCard, OutlinedButton, PHOTOS } from '@/components/kit';

const rise = { initial: { opacity: 0, y: 18 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: false, margin: '-8%' }, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as const } };

const pop = (i: number) => ({ initial: { opacity: 0, y: 26, scale: 0.94 }, whileInView: { opacity: 1, y: 0, scale: 1 }, viewport: { once: false, amount: 0.25 }, transition: { duration: 0.6, delay: i * 0.09, ease: [0.16, 1, 0.3, 1] as const }, whileTap: { scale: 0.97 } });

/** "Why teams trust it": a bento of four tiles (one big photo, one small photo, one dark, one yellow). Every tile opens a public page. */
function TrustSection() {
  return (
    <section>
      <motion.div {...rise}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue">Why teams trust it</p>
        <h2 className="mt-2 text-[1.7rem] font-semibold leading-[1.1] tracking-[-0.035em] text-night sm:text-4xl lg:text-5xl">Built so no result <span className="rounded-lg bg-yellow px-1.5 font-bold text-ink">slips away.</span></h2>
      </motion.div>
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 lg:mt-8 lg:auto-rows-[15rem] lg:grid-cols-4">
        {/* big photo tile */}
        <motion.div {...pop(0)} className="col-span-2 lg:row-span-2">
          <Link to="/how-it-works" className="group relative isolate block aspect-[16/11] overflow-hidden rounded-[28px] lg:aspect-auto lg:h-full shadow-[0_22px_40px_-24px_rgba(10,42,67,0.7)]">
            <span className="absolute inset-0 bg-gradient-to-br from-white via-[#F4F9FD] to-[#D9E8F4]" />
            <span aria-hidden="true" className="absolute inset-y-5 end-5 flex items-center justify-center lg:end-10 lg:inset-y-8"><HourglassArt className="h-full w-auto transition-transform duration-[1600ms] ease-out group-hover:scale-[1.03] group-active:scale-105" /></span>
            <span className="absolute start-4 top-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-yellow text-ink shadow-[0_10px_20px_-8px_rgba(0,0,0,0.5)]"><span className="absolute inset-0 animate-pulseRing rounded-2xl bg-yellow/60" /><Timer className="relative h-5 w-5" /></span>
            <span className="absolute end-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-night/10 text-night backdrop-blur"><ArrowUpRight className="h-4 w-4" /></span>
            <span className="absolute inset-x-4 bottom-4 max-w-[55%] text-night lg:bottom-8 lg:start-8 lg:max-w-[42%]"><span className="block text-xl font-semibold leading-tight lg:text-4xl">Clocks on every stage</span><span className="mt-1 block text-[13px] leading-5 text-night/70 lg:text-base lg:leading-6">Delays surface while there is still time to act.</span></span>
          </Link>
        </motion.div>
        {/* small photo tile */}
        <motion.div {...pop(1)} className="h-full">
          <Link to="/features" className="group relative isolate block aspect-square overflow-hidden rounded-[26px] lg:aspect-auto lg:h-full">
            <span className="absolute inset-0 bg-gradient-to-br from-white via-[#F3F8FD] to-[#D6E6F4]" />
            <span aria-hidden="true" className="absolute inset-x-0 bottom-10 top-2 flex justify-center"><PhoneArt className="h-full w-auto transition-transform duration-[1600ms] ease-out group-hover:scale-[1.04] group-active:scale-105" /></span>
            <span className="absolute start-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-night shadow-[0_8px_16px_-8px_rgba(10,42,67,0.5)]"><BellRing className="h-4 w-4" /></span>
            <span className="absolute inset-x-3 bottom-3 text-[13px] font-semibold leading-snug text-night">Patients are never left guessing</span>
          </Link>
        </motion.div>
        {/* dark tile: a signed audit trail that writes itself, row by row, then stamps "Signed" */}
        <motion.div {...pop(2)} className="h-full">
          <Link to="/evidence" className="bg-violet-night relative isolate flex h-full min-h-[11.5rem] flex-col justify-between overflow-hidden rounded-[26px] p-3.5 text-white">
            <span aria-hidden className="ew-float pointer-events-none absolute -end-6 -top-6 h-24 w-24 rounded-full bg-yellow/30 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-yellow text-ink"><ClipboardCheck className="h-4 w-4" /></span>
              <motion.span aria-hidden animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.7, 0.7, 1.08, 1, 1] }} transition={{ duration: 4.4, times: [0, 0.5, 0.62, 0.72, 1], repeat: Infinity, ease: 'easeOut' }}
                className="inline-flex items-center gap-1 rounded-full bg-yellow px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink"><Check className="h-3 w-3" strokeWidth={3.5} />Signed</motion.span>
            </div>
            <div aria-hidden className="relative my-1 flex min-h-0 flex-1 items-center justify-center"><AuditArt className="h-auto w-full max-w-[14rem]" /></div>
            <span className="relative"><span className="block text-[13px] font-semibold leading-snug">Closure you can prove</span><span className="mt-0.5 block text-[11px] leading-4 text-white/70">A signed audit trail shows what happened.</span></span>
          </Link>
        </motion.div>
        {/* yellow wide tile */}
        <motion.div {...pop(3)} className="col-span-2 h-full">
          <Link to="/governance" className="relative isolate flex h-full items-center gap-3 overflow-hidden rounded-[26px] bg-[radial-gradient(120%_150%_at_88%_0%,#E6F4FB_0%,#A9D7EC_46%,#8CC8E3_100%)] p-4 pe-3 text-ink lg:gap-6 lg:p-6 lg:ps-9">
            <span aria-hidden className="ew-float pointer-events-none absolute -end-8 -top-10 h-28 w-28 rounded-full bg-white/60 blur-2xl" />
            <span className="relative min-w-0 flex-1"><span className="block text-[15px] font-bold leading-snug lg:text-2xl">Safe by design</span><span className="mt-1 block text-[13px] leading-5 text-night/75 lg:text-base lg:leading-6">Screening information, not a diagnosis, with a person in the loop.</span></span>
            <span aria-hidden="true" className="relative -my-2 flex h-[6.75rem] shrink-0 items-center lg:-my-3 lg:h-44"><ShieldArt className="h-full w-auto" /></span>
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full bg-night text-white lg:self-center"><ArrowUpRight className="h-4 w-4" /></span>
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

/** Landing sections (Problem, Why teams trust it, MEDSKD Labs) that follow the hero. Story and trust, not dashboard widgets; every link goes to a public page. */
export function MobileLanding() {
  return (
    <div className="bg-white px-4 pb-10 pt-10 sm:px-6 lg:px-10 lg:pb-16 lg:pt-16"><div className="mx-auto max-w-[96rem] space-y-12 lg:space-y-20">
      <motion.section {...rise} className="lg:grid lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-14">
        <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue">The problem</p>
        <h2 className="mt-2 text-[1.7rem] font-semibold leading-[1.1] tracking-[-0.035em] text-night sm:text-4xl lg:text-5xl">A screening result is only the start of care.</h2>
        <p className="mt-3 text-[15px] leading-7 text-muted lg:mt-5 lg:text-lg lg:leading-8">Too many results stall between the lab, the clinic and the patient. EARLYWISE gives every one an owner, a clock and a guaranteed next step.</p>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4 lg:mt-0">
          {[{ img: PHOTOS.lab, t: 'Result', to: '/problem' }, { img: PHOTOS.mri, t: 'Review', to: '/how-it-works' }, { img: PHOTOS.care, t: 'Care', to: '/features' }].map((c, i) => (
            <Link key={c.t} to={c.to} className="group relative isolate aspect-[3/4] overflow-hidden rounded-[22px] sm:rounded-[28px] lg:aspect-[4/5]">
              <img src={c.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-night/80 via-night/10 to-transparent" />
              <span className="absolute inset-x-3 bottom-3 text-white"><span className="block text-[11px] text-white/70">Step {i + 1}</span><span className="block text-sm font-semibold">{c.t}</span></span>
            </Link>
          ))}
        </div>
      </motion.section>

      <motion.section {...rise} className="md:hidden">
        <HeroCard title={<>A named owner for every result</>} subtitle="Clinician-reviewed, patient-confirmed." photo={PHOTOS.ownerHero} photoPosition="78% 50%">
          <Link to="/how-it-works" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-night">See how it works<ArrowRight className="h-4 w-4" /></Link>
        </HeroCard>
      </motion.section>

      <TrustSection />

      <motion.section {...rise} className="relative overflow-hidden rounded-[32px] bg-gradient-to-b from-[#1A6F8F] to-[#0A2A43] p-6 text-white sm:p-8 lg:p-12">
        <img src={PHOTOS.infusion} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="relative">
          <h2 className="max-w-3xl text-[1.6rem] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-4xl lg:text-5xl">Every case matters. Every outcome deserves closure.</h2>
          <div className="mt-5 flex flex-wrap gap-2.5 lg:mt-7"><Link to="/features"><FilledButton className="!bg-white !text-night">Explore features</FilledButton></Link><Link to="/about"><OutlinedButton className="!bg-white/10 !text-white !border-white/40">About us</OutlinedButton></Link></div>
          <Link to="/about" aria-label="About MEDSKD Labs" className="mt-6 inline-flex max-w-full items-center gap-3 rounded-2xl bg-white py-2 pe-4 ps-2.5 text-night shadow-[0_12px_26px_-14px_rgba(0,0,0,0.6)] transition-transform active:scale-[0.98]">
            <img src="/medskd-logo.png" alt="MEDSKD Labs" width={720} height={510} loading="lazy" decoding="async" draggable={false} className="h-9 w-auto shrink-0 select-none" />
            <span className="min-w-0 text-[11px] leading-4 text-night/70 sm:text-xs">Built by MEDSKD Labs, a healthcare technology research initiative.</span>
          </Link>
        </div>
      </motion.section>
    </div></div>
  );
}