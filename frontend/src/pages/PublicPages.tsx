import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Ban, Check, Clock3, Cpu, Lock, Search, ExternalLink, FileCheck2, Flag, Hand, HeartPulse, Scale, ShieldCheck, Stethoscope, UserCheck, Database, Workflow, Mail } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { content } from '@/config';
import { Badge, Card, IconBox, SectionLabel } from '@/components/ui';
import { Reveal } from '@/lib/motion';
import { PageImage, PHOTOS } from '@/components/kit';
import { ImageCurtain } from '@/components/ImageCurtain';
import { Hero3D } from '@/components/Hero3D';
import { HourglassArt } from '@/components/HourglassArt';
import { Notch } from '@/components/ui';
import { PageArt, type ArtKind } from '@/components/PageArt';
import { CountScrub, Rise, ScrubBar } from '@/components/scrollkit';
import { BentoFeatures, EvidenceStage, GovernanceStage, MetroMap, ScrollStory } from '@/components/PageSections';
import { runSimulation } from '@/simulation/engine';
import { paramsFromDefaults } from '@/config/sim';

function splitTitle(title: string): [string, string] {
  const k = title.indexOf('. ');
  if (k > 0 && k < title.length - 4) return [title.slice(0, k + 1), title.slice(k + 2)];
  const words = title.split(' ');
  const cut = Math.max(2, Math.floor(words.length / 2));
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** Headline that reveals word by word. */
function Words({ text, className, base }: { text: string; className: string; base: number }) {
  const reduce = useReducedMotion();
  return <span className={className}>{text.split(' ').map((w, i) => <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.12em] align-bottom"><motion.span className="inline-block" initial={reduce ? false : { y: '110%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45, delay: 0.02 + (base + i) * 0.025, ease: EASE }}>{w}&nbsp;</motion.span></span>)}</span>;
}

/** Editorial page shell used by the five main pages: a numbered kicker, mega headline, then the page's own layout. */
type Banner = { src: string; alt: string; position?: string };
type Curtain = { statement: string; steps: string[]; kicker?: string };

function PageShell({ no, kicker, title, lead, headline, image, curtain, aside, children }: { no: string; kicker: string; title: string; lead: string; headline?: React.ReactNode; image?: Banner; curtain?: Curtain; aside?: React.ReactNode; children: React.ReactNode }) {
  const reduce = useReducedMotion(); const [light, bold] = splitTitle(title);
  const rise = (d: number) => reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay: d, ease: EASE } };
  return <div className="mx-auto max-w-[96rem] px-4 pb-14 pt-10 sm:px-6 lg:px-10 lg:pb-24 lg:pt-16">
    <motion.div {...rise(0)} className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.2em] text-muted"><span className="font-display text-lg text-night">{no}</span><span className="h-px w-12 bg-night/30" />{kicker}</motion.div>
    <div className={aside ? 'mt-5 grid items-center gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.85fr)] xl:gap-16' : 'mt-5'}>
      <div className="min-w-0">
        <h1 aria-label={title} className={`break-words font-display text-[2.3rem] leading-[0.98] tracking-[-0.05em] sm:text-7xl ${aside ? 'max-w-4xl lg:text-[4.4rem] xl:text-[5.2rem]' : 'max-w-6xl lg:text-[6rem]'}`}>
          {headline ?? <><Words text={light} className="font-light" base={0} /> <Words text={bold} className="font-extrabold" base={light.split(' ').length} /></>}
        </h1>
        <motion.p {...rise(0.2)} className="mt-6 max-w-2xl text-base leading-7 text-muted sm:text-lg sm:leading-8">{lead}</motion.p>
      </div>
      {aside}
    </div>
    {image && curtain && <ImageCurtain src={image.src} alt={image.alt} position={image.position} kicker={curtain.kicker ?? kicker} statement={curtain.statement} steps={curtain.steps} />}
    <div className="mt-12 md:mt-16">{children}</div>
  </div>;
}

/** Plain page layout still used by Alignment, About and Documentation. */
export function StandardPage({ title, eyebrow, intro, action, art = 'docs', image, children, hideArtOnPhone }: { title: string; eyebrow: string; intro: string; action?: React.ReactNode; art?: ArtKind; image?: Banner; children?: React.ReactNode; cta?: boolean; hideArtOnPhone?: boolean }) {
  const [light, bold] = splitTitle(title);
  const reduce = useReducedMotion();
  const rise = (d: number) => reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay: d, ease: EASE } };
  const lightCount = light.split(' ').length;
  return <div className="mx-auto max-w-[96rem] px-4 pb-10 pt-8 sm:px-6 sm:pb-14 lg:px-10 lg:pb-20 lg:pt-12">
    <div className="grid items-stretch gap-6 lg:grid-cols-[1.35fr_0.65fr]">
      <div className="flex flex-col justify-center">
        <motion.div {...rise(0)}><SectionLabel>{eyebrow}</SectionLabel></motion.div>
        <h1 aria-label={title} className="max-w-4xl break-words text-[2rem] leading-[1.06] tracking-[-0.04em] min-[400px]:text-[2.3rem] sm:text-5xl md:text-6xl lg:text-7xl">
          <Words text={light} className="font-light" base={0} />
          <Words text={bold} className="font-extrabold" base={lightCount} />
        </h1>
        <motion.p {...rise(0.18)} className="mt-6 max-w-2xl text-base leading-7 text-muted sm:text-lg sm:leading-8">{intro}</motion.p>
        {action && <motion.div {...rise(0.24)} className="mt-6">{action}</motion.div>}
      </div>
      <motion.div {...(reduce ? {} : { initial: { opacity: 0, scale: 0.94, y: 20 }, animate: { opacity: 1, scale: 1, y: 0 }, transition: { duration: 0.6, delay: 0.08, ease: EASE } })} className={`min-w-0 ${hideArtOnPhone ? 'max-md:hidden' : ''}`}><PageArt kind={art} /></motion.div>
    </div>
    {image && <div className="mt-10 md:mt-14"><PageImage src={image.src} alt={image.alt} position={image.position} /></div>}
    {children}
  </div>;
}

/** A struck-through word: the thing that was missing. */
function Strike({ children, delay }: { children: React.ReactNode; delay: number }) {
  const reduce = useReducedMotion();
  return <span className="relative inline-block">{children}<motion.span aria-hidden className="absolute inset-x-0 top-[56%] h-[0.09em] origin-left rounded-full bg-coral" initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.35, delay, ease: EASE }} /></span>;
}

/** Three-up cards that rise in as they scroll into view. */
function Trio({ items }: { items: { k: string; t: string; d: string; clock?: boolean }[] }) {
  return <div className="mt-16 grid gap-4 md:mt-24 md:grid-cols-3">{items.map((it, i) => (
    <Rise key={it.k} from={44}><div className="relative h-full overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8">
      {it.clock && <HourglassArt className="pointer-events-none absolute end-5 top-5 h-36 w-auto sm:end-6 sm:top-6 sm:h-40" />}
      <p className="font-display text-5xl font-bold tracking-[-0.05em] text-blue/25">0{i + 1}</p><p className={`${it.clock ? 'mt-24 sm:mt-28' : 'mt-6'} text-xs font-bold uppercase tracking-[0.2em] text-coral`}>{it.k}</p><h3 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em]">{it.t}</h3><p className="mt-3 text-sm leading-6 text-muted">{it.d}</p></div></Rise>))}</div>;
}

export function Problem() {
  const reduce = useReducedMotion();
  const fade = (d: number) => reduce ? {} : { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: d, ease: EASE } };
  return <PageShell no="01" aside={<Hero3D kind="problem" />} kicker="The problem" image={{ src: PHOTOS.problem, alt: 'A lab result slipping off the edge of a busy desk' }} curtain={{ statement: 'The result was found. Nobody knew whose job it was to act.', steps: ['Result found', 'No owner named', 'Care never starts'] }} title="The data was there. The ownership, the clock and the proof were not." lead="A synthetic patient story about what happens when an actionable result crosses a system boundary. Scroll to follow the case." headline={<>
    <motion.span {...fade(0.03)} className="block font-light">The data was there.</motion.span>
    <motion.span {...fade(0.12)} className="block font-extrabold">The <Strike delay={0.45}>ownership</Strike>, the <Strike delay={0.6}>clock</Strike> and the <Strike delay={0.75}>proof</Strike> were not.</motion.span></>}>
    <ScrollStory />
    <Trio items={[
      { k: 'Ownership', t: 'A named person for every handoff', d: 'Each stage has an owner, so a result never sits between two teams with neither responsible.' },
      { k: 'Clock', clock: true, t: 'A timer that measures the handoff', d: 'The clock starts when a result becomes actionable, so silence becomes a visible breach instead of an absence.' },
      { k: 'Proof', t: 'Closure that needs evidence', d: 'A case is only closed with attached evidence and a human sign-off, never because a record went quiet.' },
    ]} />
    <Rise className="mt-16 text-center md:mt-24"><p className="mx-auto max-w-3xl font-display text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl">Every result needs <span className="text-blue">an owner, a clock</span> and <span className="text-blue">proof.</span></p></Rise>
  </PageShell>;
}

export function HowItWorks() {
  return <PageShell no="02" aside={<Hero3D kind="how" />} kicker="How it works" image={{ src: PHOTOS.handoff, alt: 'A care folder waiting at a hospital reception desk' }} curtain={{ statement: 'Every handoff gets an owner, a clock and proof that it happened.', steps: ['Owner assigned', 'Clock started', 'Proof attached'] }} title="A journey you can inspect, stage by stage." lead="The care loop makes every handoff explicit: who owns it, what the clock measures, and what counts as done. Scroll to ride the loop from first result to closure.">
    <MetroMap />
    <Trio items={[
      { k: 'Who owns it', t: 'One accountable owner per stop', d: 'The map shows the owner at every stage, so the next human is always known.' },
      { k: 'What the clock measures', clock: true, t: 'The handoff, not the person', d: 'Clocks time the gap between stages. Learning is by handoff and system condition, never by ranking individuals.' },
      { k: 'What counts as done', t: 'Evidence plus a sign-off', d: 'Every journey ends at one of five closure types, each needing evidence and a human decision.' },
    ]} />
    <Rise className="mt-14 text-center md:mt-20"><p className="font-display text-3xl font-bold tracking-[-0.03em] text-night sm:text-5xl">Automation proposes. <span className="text-blue">Humans decide.</span></p></Rise>
  </PageShell>;
}

export function Features() {
  return <PageShell no="03" aside={<Hero3D kind="features" />} kicker="Features" image={{ src: PHOTOS.ownerHero, alt: 'A stethoscope beside a tablet showing a care dashboard' }} curtain={{ statement: 'The agent drafts the next step. A person always decides.', steps: ['Agent drafts', 'Person approves', 'Closure verified'] }} title="The operating system for the last mile of screening." lead="Three capabilities designed to turn a result into a reliable, human-governed journey. Scroll and each one plays out in front of you.">
    <BentoFeatures />
    <Rise className="mt-14 text-center md:mt-20"><p className="mx-auto max-w-3xl font-display text-3xl font-bold tracking-[-0.03em] text-night sm:text-5xl">Built so a person is always <span className="text-blue">the one who decides.</span></p></Rise>
  </PageShell>;
}

type Summary = { closureBaseline: number; closureSystem: number; medianBaseline: number; medianSystem: number; referralBaseline: number; referralSystem: number };

const METHOD = [
  { t: 'A synthetic cohort', d: 'No real patients. Every case is generated, so nothing here describes a real care setting.' },
  { t: 'A baseline loop', d: 'The same cohort runs through today’s pattern: results issued, referrals sent, little ownership or proof.' },
  { t: 'The same cohort, with the system', d: 'Identical population and seed, now with owners, clocks, stall reasons and human sign-off.' },
  { t: 'Editable assumptions', d: 'Every parameter is adjustable in the simulation, so the numbers can be challenged rather than trusted.' },
];

export function Evidence() {
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => { const r = runSimulation('earlywise-2026', paramsFromDefaults(), false); setSummary({ closureBaseline: r.baseline.loopClosureRate, closureSystem: r.system.loopClosureRate, medianBaseline: r.baseline.medianTimeToClosure, medianSystem: r.system.medianTimeToClosure, referralBaseline: r.baseline.referralCompletion, referralSystem: r.system.referralCompletion }); }, []);
  const pct = (v: number) => `${(v * 100).toFixed(0)}%`; const days = (h: number) => `${(h / 24).toFixed(1)}d`;
  const s = summary;
  const rows = [
    { metric: 'Loop closure rate', baseline: s ? pct(s.closureBaseline) : '—', system: s ? pct(s.closureSystem) : '—', b: s ? s.closureBaseline * 100 : 0, w: s ? s.closureSystem * 100 : 0, delta: s ? `${((s.closureSystem - s.closureBaseline) * 100).toFixed(0)} pts higher` : '' },
    { metric: 'Median time to closure', baseline: s ? days(s.medianBaseline) : '—', system: s ? days(s.medianSystem) : '—', b: s ? 100 : 0, w: s && s.medianBaseline ? (s.medianSystem / s.medianBaseline) * 100 : 0, delta: s && s.medianBaseline ? `${Math.round((1 - s.medianSystem / s.medianBaseline) * 100)}% faster` : '' },
    { metric: 'Referral completion', baseline: s ? pct(s.referralBaseline) : '—', system: s ? pct(s.referralSystem) : '—', b: s ? s.referralBaseline * 100 : 0, w: s ? s.referralSystem * 100 : 0, delta: s ? `${((s.referralSystem - s.referralBaseline) * 100).toFixed(0)} pts higher` : '' },
  ];
  return <PageShell no="04" aside={<Hero3D kind="evidence" chips={s ? [{ text: `Baseline ${Math.round(s.closureBaseline * 100)}% closed`, className: 'start-4 top-4' }, { text: `With system ${Math.round(s.closureSystem * 100)}% closed · simulated`, className: 'end-4 bottom-5' }] : []} />} kicker="Evidence / simulated" image={{ src: PHOTOS.evidence, alt: 'An open research notebook with a stethoscope' }} curtain={{ statement: 'Every number comes with its assumptions, so you can check it yourself.', steps: ['Simulated cases', 'Assumptions shown', 'Run it again'] }} title="Proof should show its assumptions." lead="A transparent view of what the prototype measures. Every figure here is simulated and links to editable assumptions. Scroll to watch the same 100 patients change.">
    {s && <EvidenceStage baseline={s.closureBaseline} system={s.closureSystem} />}

    <div className="mt-20 md:mt-28">
      <Rise><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">How these numbers are made</p><h2 className="mt-3 max-w-3xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">Four steps, all of them inspectable.</h2></Rise>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{METHOD.map((m, i) => (
        <Rise key={m.t} from={44}><div className="h-full rounded-3xl border border-line bg-white p-6 shadow-soft"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-night font-display text-sm font-bold text-yellow">{i + 1}</span><h3 className="mt-6 font-display text-xl font-bold tracking-[-0.02em]">{m.t}</h3><p className="mt-2 text-sm leading-6 text-muted">{m.d}</p></div></Rise>))}</div>
    </div>

    <div className="mt-20 md:mt-28">
      <Rise><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">The ledger</p><h2 className="mt-3 max-w-3xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">Three measures, baseline against system.</h2></Rise>
      <div className="mt-8 space-y-4">{rows.map((r) => (
        <Rise key={r.metric} from={44}>
          <Link to="/simulation" className="group grid items-center gap-5 rounded-3xl border border-line bg-white p-5 shadow-soft transition-colors hover:bg-mist sm:p-8 md:grid-cols-[1fr_1.6fr_auto] md:gap-10">
            <div><h3 className="font-display text-2xl font-bold tracking-[-0.02em]">{r.metric}</h3><div className="mt-2"><Badge tone="yellow">simulated</Badge></div></div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 sm:gap-4"><span className="w-20 shrink-0 text-xs text-muted sm:w-24">Baseline</span><div className="min-w-0 flex-1"><ScrubBar pct={r.b} tone="coral" /></div><span className="w-16 text-end font-display text-xl font-semibold tabular-nums text-coral"><CountScrub value={r.baseline} /></span></div>
              <div className="flex items-center gap-3 sm:gap-4"><span className="w-20 shrink-0 text-xs text-muted sm:w-24">With system</span><div className="min-w-0 flex-1"><ScrubBar pct={r.w} tone="blue" /></div><span className="w-16 text-end font-display text-xl font-semibold tabular-nums text-blue"><CountScrub value={r.system} /></span></div>
            </div>
            <div className="flex items-center gap-3 md:justify-end">{r.delta && <span className="rounded-md bg-lavender px-2.5 py-1 text-xs font-bold text-deep">{r.delta}</span>}<ArrowRight className="h-4 w-4 text-blue transition-transform group-hover:translate-x-1" /></div>
          </Link>
        </Rise>))}</div>
    </div>

    <Rise className="mt-20 md:mt-28"><div className="flex gap-4 rounded-3xl border border-dashed border-coral/60 bg-coral/5 p-6 sm:p-10"><Ban className="mt-1 h-6 w-6 shrink-0 text-coral" /><div><h2 className="font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">What this does not prove</h2><p className="mt-3 max-w-2xl text-base leading-7 text-muted">Simulation does not prove clinical effectiveness, patient outcomes, equity impact, or performance in a real care setting.</p></div></div></Rise>
  </PageShell>;
}

const principles: { title: string; text: string; Icon: typeof ShieldCheck }[] = [
  { title: 'Consent', text: 'Patients should understand what information is asked, why, and how it supports follow-up.', Icon: UserCheck },
  { title: 'Data minimization', text: 'Collect only what the care loop needs to move safely.', Icon: Database },
  { title: 'Human oversight', text: 'Automation proposes. Humans decide, sign, and can override.', Icon: Hand },
  { title: 'Blameless analytics', text: 'Learn by handoff and system condition, never by ranking individuals.', Icon: Scale },
  { title: 'Prohibited uses', text: 'Never use this system for employment, insurance, disciplinary decisions, or ranking individual clinicians.', Icon: Ban },
  { title: 'Clinical safety boundary', text: 'Screening information, not a diagnosis.', Icon: Stethoscope },
];

export function Governance() {
  return <PageShell no="05" aside={<Hero3D kind="governance" />} kicker="Governance" image={{ src: PHOTOS.governance, alt: 'A padlock resting on a closed medical folder' }} curtain={{ statement: 'Automation proposes. People decide, sign and can always override.', steps: ['Consent checked', 'A person decides', 'Audit kept'] }} title="A care reliability system with clear boundaries." lead="EARLYWISE is designed to support accountable work, not replace clinical judgment or turn people into scores. Scroll and watch seven requests get tested against six boundaries.">
    <GovernanceStage items={principles} />
    <Rise className="mt-16 text-center md:mt-24"><p className="mx-auto max-w-3xl font-display text-3xl font-bold tracking-[-0.03em] text-night sm:text-5xl">Screening information, <span className="text-blue">never a diagnosis.</span></p></Rise>
  </PageShell>;
}
/** Phone layout for Alignment: a vertical timeline whose yellow line draws as you scroll. */
function AlignTimeline() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 70%', 'end 60%'] });
  const grow = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const total = content.challengeRequirements.length;
  return (
    <div className="md:hidden">
      <div className="mb-5 flex items-center justify-between rounded-2xl bg-night px-4 py-3 text-white">
        <p className="text-sm font-semibold">{total} requirements, each mapped</p>
        <span className="flex items-center gap-1.5 rounded-full bg-yellow px-2.5 py-1 text-[11px] font-bold text-ink"><Check className="h-3 w-3" strokeWidth={3} />{total}/{total}</span>
      </div>
      <ol ref={ref} className="relative ms-4 space-y-4 border-s-2 border-line">
        <motion.span aria-hidden style={{ scaleY: grow, originY: 0 }} className="absolute -start-[2px] bottom-0 top-0 w-[2px] bg-yellow" />
        {content.challengeRequirements.map((req, index) => (
          <motion.li key={req} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: false, amount: 0.25 }} transition={{ duration: 0.45, ease: EASE }} className="relative ps-6">
            <span className="absolute -start-[17px] top-3 grid h-8 w-8 place-items-center rounded-full bg-night font-display text-[11px] font-bold text-yellow ring-4 ring-white">0{index + 1}</span>
            <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
              <p className="text-[15px] font-semibold leading-6">{req}</p>
              <p className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-lg bg-lavender px-2.5 py-1.5 text-xs font-semibold text-deep"><Cpu className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 break-words">{content.capabilities[index % 3].title}</span></p>
              <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-muted"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" strokeWidth={3} />Visible in the care loop and simulation.</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

export function Alignment() { return <StandardPage hideArtOnPhone art="alignment" eyebrow="Challenge 05" title="Closing the Screening-to-Care Loop." intro="How the prototype maps to the six Future Health Challenge requirements."><div className="mt-10 md:mt-14"><AlignTimeline /><div className="hidden overflow-x-auto border-y border-line md:block"><table className="w-full text-start text-sm"><thead><tr className="border-b border-line text-xs uppercase tracking-[0.12em] text-muted"><th className="p-4 text-start">Requirement</th><th className="p-4 text-start">EARLYWISE capability</th><th className="p-4 text-start">Evidence in prototype</th></tr></thead><tbody>{content.challengeRequirements.map((req,index)=><tr key={req} className="border-b border-line last:border-0"><td className="p-4 font-semibold"><span className="me-4 text-blue">0{index+1}</span>{req}</td><td className="p-4 text-muted">{content.capabilities[index%3].title}</td><td className="p-4 text-muted">Visible in the care loop and simulation.</td></tr>)}</tbody></table></div></div></StandardPage>; }
export function About() { const people = [{ Icon: HeartPulse, tone: 'coral' as const, name: 'Sai Naresh', role: 'Full-Stack Developer & System Architect', text: 'Built the full website and services. Designed the system architecture, backend integrations and deployment, and developed the core algorithm.' }, { Icon: Workflow, tone: 'blue' as const, name: 'Manish', role: 'ML & Clinical Features Lead', text: 'Built the clinical machine-learning features and integrated them with the platform.' }]; return <StandardPage art="about" image={{ src: PHOTOS.about, alt: 'A bright research lab bench with a laptop and microscope' }} eyebrow="About MEDSKD Labs" title="MEDSKD Labs is exploring smarter prevention." intro="EARLYWISE Care Reliability is a product of MEDSKD Labs. Mission statement placeholder: a small team building tools that help health systems make reliable follow-up visible. This product is a synthetic prototype."><div className="mt-10 md:mt-14 grid gap-4 md:grid-cols-3">{people.map(({ Icon, tone, name, role, text }, index) => <Reveal key={name} delay={index * .08}><Card className="group relative h-full overflow-hidden p-5 transition-shadow hover:shadow-lift sm:p-7"><div aria-hidden="true" className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-lg bg-lavender opacity-80 transition-transform duration-500 group-hover:scale-125" /><div className="relative"><IconBox tone={tone}><Icon className="h-5 w-5" /></IconBox><h2 className="mt-8 text-xl font-semibold">{name}</h2><p className="mt-2 text-sm font-medium text-deep">{role}</p><div className="my-4 h-px w-10 bg-line" /><p className="text-sm leading-6 text-muted">{text}</p></div></Card></Reveal>)}<Reveal delay={.16}><Card className="relative h-full overflow-hidden !border-deep !bg-deep p-5 text-white sm:p-7"><div aria-hidden="true" className="pointer-events-none absolute -bottom-14 -end-14 h-48 w-48 rounded-lg bg-blue opacity-60" /><div aria-hidden="true" className="pointer-events-none absolute -bottom-5 -end-5 h-28 w-28 rounded-lg border border-white opacity-30" /><div aria-hidden="true" className="pointer-events-none absolute end-6 top-6 grid grid-cols-3 gap-1.5 opacity-40">{Array.from({ length: 9 }).map((_, i) => <span key={i} className="h-1 w-1 rounded-[2px] bg-white" />)}</div><div className="relative flex h-full flex-col"><span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white text-deep"><ShieldCheck className="h-5 w-5" /></span><h2 className="mt-8 text-xl font-semibold">MEDSKD Labs</h2><p className="mt-2 text-sm font-medium opacity-80">Smarter decisions. Earlier prevention.</p><p className="mt-4 text-sm leading-6 opacity-80">Building tools that help health systems make reliable follow-up visible.</p><a href="https://www.medskdlabs.life/" target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex w-fit items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-deep transition-colors hover:bg-lavender">medskdlabs.life<ExternalLink className="h-3.5 w-3.5" /></a></div></Card></Reveal></div><Reveal delay={.2}><Card className="mt-4 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7"><div className="flex items-start gap-4"><IconBox><Mail className="h-5 w-5" /></IconBox><div><h2 className="text-xl font-semibold">Get in touch</h2><p className="mt-1 text-sm leading-6 text-muted">Questions about EARLYWISE, pilots, partnerships or privacy? We reply within 2 working days.</p></div></div><Link to="/contact" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-deep px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue">Contact us<ArrowRight className="h-4 w-4" /></Link></Card></Reveal></StandardPage>; }
export function Documentation() { return <StandardPage art="docs" eyebrow="Documentation" title="Understand the mechanism before you trust the output." intro="Two placeholder entry points for the product and technical documentation."><div className="mt-10 md:mt-14 grid gap-4 md:grid-cols-2"><Card className="p-8"><FileCheck2 className="h-5 w-5 text-blue" /><h2 className="mt-12 text-2xl font-semibold">Product Documentation</h2><p className="mt-3 text-sm leading-6 text-muted">[Link placeholder]</p></Card><Card className="p-8"><Flag className="h-5 w-5 text-coral" /><h2 className="mt-12 text-2xl font-semibold">Technical Documentation</h2><p className="mt-3 text-sm leading-6 text-muted">[Link placeholder]</p></Card></div></StandardPage>; }