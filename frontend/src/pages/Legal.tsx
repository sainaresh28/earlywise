import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, FileText, ShieldCheck } from 'lucide-react';
import { SectionLabel } from '@/components/ui';
import { Reveal } from '@/lib/motion';
import { PHOTOS } from '@/components/kit';
import { ImageCurtain } from '@/components/ImageCurtain';
import { PRIVACY_EMAIL as CONTACT } from '@/config/contact';
import { useIsLg } from '@/components/scrollkit';

type Section = { id: string; title: string; paras?: string[]; bullets?: string[]; after?: string[] };

const UPDATED = '20 November 2026';

/* ------------------------------------------------------------------ content */

const PRIVACY: Section[] = [
  { id: 'who', title: 'Who we are', paras: ['EARLYWISE Care Reliability is built by MEDSKD Labs. It helps care programmes make sure an actionable screening result turns into follow-up care that is owned, timed and documented.', 'This policy explains what information the service handles, why, who else touches it, and the choices you have. It covers the website, the staff workspace, the patient portal and secure patient links.'] },
  { id: 'prototype', title: 'Prototype and synthetic data', paras: ['In Mock mode the app runs entirely in your browser on synthetic cases. Nothing you do there is sent to our servers, and a spreadsheet you import into the Case Lab is read locally and does not leave your device.', 'Real mode connects to a live API and database. Only use Real mode with a programme that has agreed to operate it and has the right to process the data involved.'] },
  { id: 'collect', title: 'What we handle', paras: ['Depending on your role, the live service handles:'], bullets: ['Staff and administrator accounts: name, work email, role and a salted password hash (scrypt). We never store your password in readable form.', 'Case workflow records: urgency, stage, clocks, owner, reminders, stall reasons, closure evidence and decisions.', 'Patient contact details (email address, Telegram link and preferred channel), kept in a separate collection from case records, and only with recorded consent.', 'Patient responses made through a secure link: the teach-back answer, the reason chosen for a delay, and any message sent.', 'Audit events: who did what and when, signed on the server. Message text is never written to the audit log.', 'Technical data: session tokens, rate-limit counters and delivery logs (sent, skipped, failed).'], after: ['We do not collect payment details, government ID numbers or location tracking.'] },
  { id: 'use', title: 'How we use it', bullets: ['To track follow-up, send reminders and escalate cases that are late or stuck.', 'To keep a tamper-evident record so a reviewer can see exactly what happened.', 'To show aggregates to quality leads. Groups smaller than 5 cases are suppressed.', 'To suggest next steps through rules, statistical models and, optionally, a language model. A person approves anything patient-facing or clinical.'], after: ['We do not sell personal data, use it for advertising, or use it to rank individual clinicians.'] },
  { id: 'consent', title: 'Consent and contacting patients', paras: ['A patient is contacted only if consent is on record, and consent is checked again immediately before every send. If there is no consent or no usable contact route, the system creates a documented staff phone task instead of sending anything.', 'A patient can withdraw consent at any time by telling the care team or through their portal. Withdrawal is recorded in the audit trail and stops further automated messages.'] },
  { id: 'sharing', title: 'Who else handles data', paras: ['The service uses these providers to run. Each receives only what its job needs:'], bullets: ['MongoDB Atlas (or the programme’s own MongoDB) stores the database.', 'Render hosts the API and machine-learning service, and Vercel hosts the web app.', 'Brevo sends email. Telegram delivers bot messages to patients who connected it.', 'An optional language-model provider (for example Groq or Cerebras) when a key is configured. It receives only a redacted fact sheet: urgency, stage, clock and flags, with no names, contact details or patient text.', 'Google Translate, only if you choose a language other than English. The text shown on your screen is sent to Google while translation is on. In the staff workspace you are asked to agree first, and patient names are excluded.'], after: ['Staff alerts carry the case ID and urgency only, so detail stays inside the app.'] },
  { id: 'security', title: 'How we protect it', bullets: ['Access control in the data layer: administrators see no patient data, quality leads see aggregates, clinicians see their own, urgent and clinician-owned cases.', 'Short-lived access tokens, rotating refresh tokens with reuse detection, lockout after repeated failures and rate limits.', 'A hash-chained, server-signed audit trail that can be verified from the app.', 'Secure, expiring patient links.'], after: ['No system is perfectly secure. If we learn of a breach affecting you, we will tell the programme and, where required, the people affected.'] },
  { id: 'storage', title: 'Your browser', paras: ['We keep a few small items in your browser: your sign-in session, whether you are in Mock or Real mode, your language choice, and a translation-consent flag. We do not use advertising or cross-site tracking cookies.'] },
  { id: 'retention', title: 'How long we keep data', paras: ['Retention is set by the programme operating the service. The prototype does not yet apply an automatic deletion schedule, so a programme must define one before real use. Audit events are kept for as long as the case record, because deleting them would break the chain.'] },
  { id: 'rights', title: 'Your choices and rights', paras: ['Depending on where you live, you may have the right to access, correct, delete, restrict or move your data, to object to processing, and to withdraw consent. Ask the care programme that enrolled you, or write to us and we will route the request to them.', 'Screening information in this service is not a diagnosis. If you have an urgent health concern, contact a clinician or your local emergency number.'] },
  { id: 'changes', title: 'Changes and contact', paras: [`We will update this page when the service changes and show the date above. Questions: ${CONTACT}.`] },
];

const TERMS: Section[] = [
  { id: 'agree', title: 'Agreeing to these terms', paras: ['By using EARLYWISE Care Reliability you agree to these terms. If you use it for an organisation, you confirm you may bind that organisation. If you do not agree, please do not use the service.'] },
  { id: 'what', title: 'What the service is', paras: ['EARLYWISE is a workflow and reliability tool. It tracks who owns a follow-up, how long it has waited, what was sent and what evidence closed it.', 'It is a prototype built for the Future Health Digital Innovation Challenge. It uses synthetic data in Mock mode, and it is not a medical device.'] },
  { id: 'clinical', title: 'Not medical advice', paras: ['Nothing in the service is a diagnosis, treatment recommendation or clinical judgement. Suggestions from rules, models or the agent are workflow prompts for trained staff to review. If you think you or someone else is in danger, call your local emergency number.'] },
  { id: 'accounts', title: 'Accounts and access', bullets: ['Keep your credentials private and tell an administrator if you think they were exposed.', 'You are responsible for activity under your account.', 'Access follows your role. Do not try to reach data your role does not allow.', 'Patient links are personal. Do not share them.'] },
  { id: 'use', title: 'Acceptable use', paras: ['You agree not to:'], bullets: ['use the service for employment, insurance or disciplinary decisions, or to rank or score individual clinicians;', 'enter real patient data unless your organisation has authorised it and has a lawful basis;', 'probe, overload or bypass the security, consent or audit controls;', 'upload malicious files or content you have no right to share;', 'present machine-translated or model-drafted text as clinically reviewed when it is not.'] },
  { id: 'oversight', title: 'Human oversight', paras: ['Automation proposes. People decide. The agent cannot close a case, change a stage or contact a patient on its own, and patient-facing or clinical steps need approval. Only a clinician can close a case, and only with evidence. Your organisation remains responsible for the decisions its staff approve.'] },
  { id: 'data', title: 'Your data and ours', paras: ['You keep ownership of the data you put in. You allow us to process it only to run the service for you, as described in the Privacy Policy. We own the software, design, models and documentation, and you may not copy or resell them without written permission, except as the project’s licence allows.'] },
  { id: 'third', title: 'Third-party services', paras: ['The service depends on providers such as hosting, email, messaging, translation and optional language models. Their availability and terms are outside our control, and their free tiers can change without notice.'] },
  { id: 'avail', title: 'Availability and changes', paras: ['The prototype is offered as is. We may change, pause or remove features, and we do not promise uninterrupted or error-free service. We may update these terms and will show the new date above.'] },
  { id: 'liability', title: 'Disclaimers and liability', paras: ['To the fullest extent the law allows, the service is provided without warranties of any kind, and MEDSKD Labs is not liable for indirect or consequential loss, or for clinical outcomes that follow from decisions made with the help of the service. Nothing here limits liability that cannot lawfully be limited.'] },
  { id: 'law', title: 'Governing law and contact', paras: [`These terms are governed by the laws of [jurisdiction to be added]. Questions: ${CONTACT}.`] },
];

/* ------------------------------------------------------------------ page shell */

function LegalPage({ eyebrow, title, intro, sections, other, image, curtain }: { eyebrow: string; title: [string, string]; intro: string; sections: Section[]; other: { to: string; label: string }; image?: { src: string; alt: string }; curtain?: { statement: string; steps: string[] } }) {
  const [active, setActive] = useState(sections[0].id);
  const lg = useIsLg();
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const pad = (n: number) => String(n).padStart(2, '0');
  const toggle = (id: string) => setOpenIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOpen = openIds.size === sections.length;
  // arriving on /privacy#rights (or a deep link) opens and scrolls to that section
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (!h || !sections.some((x) => x.id === h)) return;
    setOpenIds(new Set([h]));
    const t = window.setTimeout(() => document.getElementById(h)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350);
    return () => window.clearTimeout(t);
  }, [sections]);
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((entries) => { const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (hit) setActive(hit.target.id); }, { rootMargin: '-20% 0px -65% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sections]);
  return (
    <div className="mx-auto max-w-[96rem] px-4 pb-10 pt-8 sm:px-6 sm:pb-16 lg:px-10 lg:pt-12">
      <SectionLabel>{eyebrow}</SectionLabel>
      <h1 className="max-w-4xl break-words text-[2rem] leading-[1.06] tracking-[-0.04em] min-[400px]:text-[2.3rem] sm:text-5xl md:text-6xl lg:text-7xl"><span className="font-light">{title[0]} </span><span className="font-extrabold">{title[1]}</span></h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-7 text-muted sm:mt-6 sm:text-lg sm:leading-8">{intro}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-sm"><span className="rounded-md bg-lavender px-3.5 py-1.5 font-semibold text-deep">Last updated {UPDATED}</span><Link to={other.to} className="group inline-flex items-center gap-1.5 font-semibold text-blue">{other.label}<ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link></div>
      <div className="mt-5 flex items-start gap-3 rounded-2xl bg-yellow/30 p-3.5 text-[13px] leading-5 sm:mt-6 sm:p-5 sm:text-sm sm:leading-6"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-night" /><p><b>Draft for a prototype.</b> This page describes how the project is built to behave. It is not legal advice, and a programme should have it reviewed by counsel and fill the bracketed items before any real deployment.</p></div>

      {image && curtain && <ImageCurtain src={image.src} alt={image.alt} kicker={eyebrow} statement={curtain.statement} steps={curtain.steps} />}
      <div className="mt-6 grid gap-5 sm:mt-10 lg:mt-14 lg:grid-cols-[17rem_1fr] lg:gap-14">
        <nav aria-label="On this page" className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted"><FileText className="h-3.5 w-3.5" />On this page</p>
          <ol className="rail-scroll flex gap-1.5 overflow-x-auto pb-2 lg:block lg:space-y-1 lg:overflow-visible lg:border-s lg:border-line lg:pb-0">
            {sections.map((s, i) => { const on = active === s.id; return (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className={`relative flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors lg:-ms-px lg:rounded-none lg:rounded-e-lg lg:border-s-2 lg:px-4 ${on ? 'bg-night text-white lg:border-yellow lg:bg-lavender lg:text-night' : 'bg-lavender/60 text-muted hover:text-ink lg:border-transparent lg:bg-transparent'}`}>
                  <span className="text-xs tabular-nums opacity-60">{String(i + 1).padStart(2, '0')}</span>{s.title}
                </a>
              </li>); })}
          </ol>
        </nav>
        <div>
          <div className="mb-3 flex items-center justify-between lg:hidden">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{sections.length} sections</p>
            <button type="button" onClick={() => setOpenIds(allOpen ? new Set() : new Set(sections.map((x) => x.id)))} className="rounded-lg bg-night px-3.5 py-2 text-xs font-semibold text-white transition-transform active:scale-[0.97]">{allOpen ? 'Collapse all' : 'Expand all'}</button>
          </div>
          <div className="space-y-2.5 lg:space-y-4">
            {sections.map((sec, i) => {
              const isOpen = lg || openIds.has(sec.id);
              return (
                <section key={sec.id} id={sec.id} className={`scroll-mt-24 overflow-hidden rounded-2xl border bg-white shadow-[0_14px_30px_-22px_rgba(10,42,67,0.35)] transition-colors duration-300 lg:scroll-mt-28 ${isOpen && !lg ? 'border-night/40' : 'border-line'}`}>
                  <button type="button" aria-expanded={isOpen} aria-controls={`${sec.id}-panel`} onClick={() => { if (!lg) toggle(sec.id); }} className="flex min-h-[3.75rem] w-full items-center gap-3 px-4 py-3 text-start sm:px-5 lg:min-h-0 lg:cursor-default lg:items-baseline lg:gap-4 lg:px-8 lg:pb-0 lg:pt-8">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg font-display text-xs font-extrabold tabular-nums transition-colors duration-300 lg:h-auto lg:w-auto lg:bg-transparent lg:text-3xl lg:text-lilac ${isOpen && !lg ? 'bg-night text-yellow' : 'bg-mist text-night'}`}>{pad(i + 1)}</span>
                    <h2 className="min-w-0 flex-1 text-[15px] font-bold leading-snug sm:text-base lg:text-3xl">{sec.title}</h2>
                    <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-muted transition-transform duration-300 lg:hidden ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div id={`${sec.id}-panel`} className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                    <div className="overflow-hidden">
                      <div className="space-y-3 break-words border-t border-line/70 px-4 pb-5 pt-4 text-[14.5px] leading-7 text-muted sm:px-5 lg:max-w-3xl lg:border-0 lg:px-8 lg:pb-8 lg:pt-4 lg:text-[15px]">
                        {sec.paras?.map((t) => <p key={t}>{t}</p>)}
                        {sec.bullets && <ul className="space-y-2.5">{sec.bullets.map((bl) => <li key={bl} className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-[2px] bg-yellow ring-2 ring-night" /><span className="text-ink/80">{bl}</span></li>)}</ul>}
                        {sec.after?.map((t) => <p key={t}>{t}</p>)}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Privacy() { return <LegalPage curtain={{ statement: 'Consent is checked again immediately before every message is sent.', steps: ['Consent on record', 'Message sent', 'Every step logged'] }} image={{ src: PHOTOS.governance, alt: 'A padlock resting on a closed medical folder' }} eyebrow="Legal" title={['Privacy that is built in.', 'Not bolted on.']} intro="What EARLYWISE handles, why, who else touches it, and the choices you have, in plain language." sections={PRIVACY} other={{ to: '/terms', label: 'Read the Terms & Conditions' }} />; }
export function Terms() { return <LegalPage curtain={{ statement: 'A workflow tool for trained staff, never a diagnosis or a medical device.', steps: ['A prototype', 'Human oversight', 'Evidence to close'] }} image={{ src: PHOTOS.closureLoop, alt: 'A glass ring with a teal check mark beside lab vials' }} eyebrow="Legal" title={['Clear terms for a', 'careful tool.']} intro="The ground rules for using EARLYWISE: what it is, what it is not, and what we ask of the people who use it." sections={TERMS} other={{ to: '/privacy', label: 'Read the Privacy Policy' }} />; }