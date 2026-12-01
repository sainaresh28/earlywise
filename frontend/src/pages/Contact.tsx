import { useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CheckCircle2, Clock, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, Card, SectionLabel } from '@/components/ui';
import { Reveal } from '@/lib/motion';
import { ApiError, request } from '@/api/http';
import { CONTACT_EMAIL, PRIVACY_EMAIL, REPLY_WITHIN } from '@/config/contact';

const ROLES = [['clinic', 'Clinic or hospital'], ['partner', 'Partner or investor'], ['reviewer', 'Reviewer or judge'], ['press', 'Press'], ['patient', 'Patient or family'], ['other', 'Other']] as const;
const TOPICS = [['pilot', 'Pilot or partnership'], ['technical', 'Technical question'], ['privacy', 'Privacy request'], ['general', 'General']] as const;
const STEPS = ['You send the form', 'We confirm by email', `A person replies within ${REPLY_WITHIN}`];

const field = 'mt-2 w-full rounded-xl border border-line bg-mist px-4 py-3.5 text-base text-ink outline-none transition focus:border-blue focus:bg-white focus:ring-2 focus:ring-blue/20 sm:text-sm';
const label = 'block text-xs font-semibold text-muted';

type Form = { role: string; topic: string; name: string; email: string; organisation: string; message: string; consent: boolean; website: string };
const empty: Form = { role: '', topic: '', name: '', email: '', organisation: '', message: '', consent: false, website: '' };

/** Single-choice pills: quicker to scan and tap than a dropdown. */
function Choice({ legend, options, value, onChange }: { legend: string; options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-muted">{legend}</legend>
      <div role="radiogroup" aria-label={legend} className="mt-2.5 flex flex-wrap gap-2">
        {options.map(([v, l]) => {
          const on = value === v;
          return (
            <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange(v)}
              className={`rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue/40 sm:px-4 sm:py-2 sm:text-sm ${on ? 'border-night bg-night text-white shadow-soft' : 'border-line bg-white text-ink hover:border-blue hover:text-deep'}`}>
              {l}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function StepHead({ n, title }: { n: string; title: string }) {
  return <div className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-lavender text-xs font-bold text-deep">{n}</span><h2 className="text-base font-semibold tracking-tight">{title}</h2></div>;
}

export function Contact() {
  const [f, setF] = useState<Form>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ name: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const needsOrg = ['clinic', 'partner', 'press'].includes(f.role);
  const ready = f.role && f.topic && f.name.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(f.email.trim()) && f.message.trim().length >= 10 && f.consent;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setError('');
    try {
      await request('/public/contact', { method: 'POST', auth: false, body: { role: f.role, topic: f.topic, name: f.name.trim(), email: f.email.trim(), ...(needsOrg && f.organisation.trim() ? { organisation: f.organisation.trim() } : {}), message: f.message.trim(), consent: true, website: f.website } });
      setSent({ name: f.name.trim() }); setF(empty);
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 422 || err.status === 400 ? 'Please check the form: a field is missing or not valid.' : err.message) : 'Something went wrong. Please try again, or email us directly.');
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-[96rem] px-4 pb-32 pt-6 sm:px-6 sm:pb-20 sm:pt-8 lg:px-10 lg:pb-24 lg:pt-14">
      <div ref={top} className="grid scroll-mt-28 items-start gap-5 sm:gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-6">

        {/* Headline (first on phones, left column on desktop) */}
        <div className="lg:col-start-1 lg:row-start-1">
          <SectionLabel>Contact</SectionLabel>
          <h1 aria-label="Talk to the EARLYWISE team." className="text-[2rem] leading-[1.06] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
            <span className="font-light">Talk to the </span><span className="font-extrabold">EARLYWISE team.</span>
          </h1>
          <p className="mt-3 max-w-md text-[15px] leading-6 text-muted sm:mt-5 sm:text-base sm:leading-7">Questions about pilots, partnerships, the platform or privacy. Tell us a little about you and we will point you to the right person.</p>
        </div>

        {/* Form moves up on phones: it is the main task */}
        <Reveal className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Card className="p-4 sm:p-8 lg:p-10">
            {sent ? (
              <div role="status" className="py-10 text-center sm:py-16">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-mint"><CheckCircle2 className="h-8 w-8 text-deep" /></span>
                <h2 className="mt-6 text-2xl font-semibold tracking-tight">Thank you, {sent.name.split(' ')[0]}.</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">We received your message and sent a confirmation to your email. We reply within {REPLY_WITHIN}.</p>
                <Button variant="outline" className="mt-8" onClick={() => setSent(null)}>Send another message</Button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Send us a message</h2>
                <p className="mt-1 text-sm text-muted">Takes about a minute. Everything is required unless marked optional.</p>

                <div className="mt-6 space-y-4 sm:mt-8">
                  <StepHead n="1" title="What is this about?" />
                  <Choice legend="I am a" options={ROLES} value={f.role} onChange={(v) => set('role', v)} />
                  {f.role === 'patient' && (
                    <p role="note" className="flex items-start gap-3 rounded-xl bg-yellow/30 p-4 text-sm leading-6"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /><span>EARLYWISE is used by your care team. For questions about your own care or results, please contact your clinic directly. You can still write to us about the website or privacy.</span></p>
                  )}
                  <div className="pt-2"><Choice legend="Topic" options={TOPICS} value={f.topic} onChange={(v) => set('topic', v)} /></div>
                </div>

                <div className="my-6 h-px bg-line sm:my-8" />

                <div className="space-y-4">
                  <StepHead n="2" title="Who should we reply to?" />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={label}>Your name<input className={field} value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" maxLength={100} placeholder="Full name" required /></label>
                    <label className={label}>Email<input type="email" inputMode="email" className={field} value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" maxLength={200} placeholder="you@example.com" required /></label>
                  </div>
                  {needsOrg && <label className={`${label} block`}>Organisation (optional)<input className={field} value={f.organisation} onChange={(e) => set('organisation', e.target.value)} autoComplete="organization" maxLength={150} /></label>}
                </div>

                <div className="my-6 h-px bg-line sm:my-8" />

                <div className="space-y-4">
                  <StepHead n="3" title="Your message" />
                  <label className={label}>
                    <span className="sr-only">Message</span>
                    <textarea className={`${field} !mt-0 min-h-[10rem] resize-y leading-6`} value={f.message} onChange={(e) => set('message', e.target.value)} maxLength={2000} placeholder="How can we help?" required />
                    <span className="mt-1.5 flex justify-between text-[11px] font-normal"><span>At least 10 characters.</span><span>{f.message.length}/2000</span></span>
                  </label>
                  <p className="flex items-start gap-2.5 rounded-xl bg-coral/10 p-3.5 text-xs leading-5 text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-coral" /><span><b className="text-ink">Please do not include patient names, results or other health details.</b> This form is not for medical emergencies or care questions.</span></p>
                </div>

                {/* honeypot: hidden from people and screen readers, filled in by bots */}
                <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set('website', e.target.value)} /></label></div>

                <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3.5 text-sm transition hover:border-blue"><input type="checkbox" className="mt-1 h-4 w-4 accent-[#1A6F8F]" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} /><span>I agree to be contacted about this message.</span></label>

                {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3.5 text-sm text-coral">{error}</p>}
                <Button type="submit" size="lg" className="mt-5 w-full sm:mt-6" disabled={!ready || busy}>{busy ? 'Sending…' : 'Send message'}</Button>
              </form>
            )}
          </Card>
        </Reveal>

        {/* Direct contact and what happens next */}
       <div className="lg:sticky lg:top-28 lg:col-start-1 lg:row-start-2 lg:self-start">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Card className="flex items-center gap-4 p-4 sm:block sm:p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-night text-white"><Mail className="h-5 w-5" /></span>
              <div className="min-w-0"><h2 className="text-sm font-semibold sm:mt-4">Prefer email?</h2>
              <a href={`mailto:${CONTACT_EMAIL}`} className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-sm font-semibold text-blue hover:underline" translate="no">{CONTACT_EMAIL}<ArrowUpRight className="h-3.5 w-3.5 shrink-0" /></a>
              {PRIVACY_EMAIL !== CONTACT_EMAIL && <p className="mt-2 text-xs text-muted">Privacy requests: <a href={`mailto:${PRIVACY_EMAIL}`} className="font-semibold text-blue hover:underline" translate="no">{PRIVACY_EMAIL}</a></p>}</div>
            </Card>
            <Card className="flex items-center gap-4 p-4 sm:block sm:p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-yellow text-ink"><Clock className="h-5 w-5" /></span>
              <div><h2 className="text-sm font-semibold sm:mt-4">Response time</h2>
              <p className="mt-0.5 text-sm leading-6 text-muted sm:mt-1">Within {REPLY_WITHIN}, Monday to Friday.</p></div>
            </Card>
          </div>

          <Card className="mt-3 !border-night !bg-night p-5 text-white sm:p-6">
            <h2 className="text-sm font-semibold">What happens next</h2>
            <ol className="mt-4 space-y-4">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-sm">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold">{i + 1}</span>
                  <span className="opacity-90">{s}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

      </div>
    </div>
  );
}