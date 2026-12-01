import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, ClipboardList, Clock, HandHeart, HeartPulse, Inbox, KeyRound, LayoutDashboard, LogOut, MessageCircle, MessageCircleQuestion, ShieldCheck, UserRound } from 'lucide-react';
import { ApiError } from '@/api/http';
import { portal, type PortalCase, type PortalMe, type PortalMessage, type ProfileInput } from '@/api/portal';
import { Badge, Button, Card, PillTabs, SectionLabel } from '@/components/ui';
import { PasswordInput } from '@/components/PasswordInput';
import { ExpandableChips, HeroCard, MetricCard, MetricRow, NotificationButton, PageImage, PHOTOS, PhotoAvatar, StickyCTA } from '@/components/kit';
import { ChipPicker, PresetField } from '@/components/PresetField';

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong.');
const LABELS: Record<string, string> = { fullName: 'Full name', dateOfBirth: 'Date of birth', sex: 'Sex', phone: 'Phone', altPhone: 'Second phone', line1: 'Address line 1', city: 'City', state: 'State or region', postalCode: 'Postal code', country: 'Country', name: 'Name', relationship: 'Relationship' };
/** The server returns one issue per invalid field. Show them by name instead of a generic message. */
export function issueText(e: unknown): string {
  if (e instanceof ApiError && Array.isArray(e.details)) {
    const lines = (e.details as { path?: (string | number)[]; message?: string }[]).slice(0, 4).map((i) => { const p = (i.path ?? []).map(String); const last = p[p.length - 1] ?? 'This field'; return `${p.includes('emergencyContact') ? 'Emergency contact ' : ''}${(LABELS[last] ?? last).toLowerCase()}: ${i.message ?? 'not valid'}`; });
    if (lines.length) return lines.join(' · ');
  }
  return errText(e);
}

export const field = 'mt-2 w-full rounded-xl border border-line bg-mist p-3.5 focus:bg-white text-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/20';
const STEPS = ['Result received', 'You were told', 'Clinician review', 'Referral and appointment', 'Care started'];
const CONF = ['Not at all', 'A little', 'Somewhat', 'Fairly', 'Very'];
const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function Stepper({ step, closed }: { step: number; closed: boolean }) {
  return <ol className="mt-4 grid grid-cols-5 gap-1" aria-label="Progress">{STEPS.map((s, i) => { const done = closed || i < step; const now = !closed && i === step; return <li key={s} className="text-center"><div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold ${done ? 'bg-blue text-white' : now ? 'bg-yellow text-ink' : 'bg-slate text-muted'}`}>{done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}</div><p className={`mt-2 text-[10px] leading-3 ${now ? 'font-semibold text-ink' : 'text-muted'}`}>{s}</p></li>; })}</ol>;
}

function CaseCard({ c, onChanged }: { c: PortalCase; onChanged: () => void }) {
  const [q, setQ] = useState(''); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setMsg(null); try { await fn(); setMsg(ok); onChanged(); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); } };
  const p = c.promise;
  return <Card className="p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold sm:text-xl">{c.resultTypeName}</h3><p className="mt-1 text-xs text-muted">Updated {when(c.updatedAt)}</p></div><Badge tone={c.closed ? 'mint' : 'blue'}>{c.closed ? 'Complete' : c.stageLabel}</Badge></div>
    <Stepper step={c.step} closed={c.closed} />
    <div className="mt-6 rounded-xl bg-mist p-4"><p className="text-xs font-semibold text-muted">What happens next</p><p className="mt-1 text-sm leading-6">{c.nextStep}</p></div>
    <div className="mt-4 flex items-center gap-3 text-sm"><UserRound className="h-4 w-4 shrink-0 text-blue" />{c.owner ? <span><b>{c.owner.name}</b> <span className="text-muted">({c.owner.role.replace('_', ' ')}) is responsible for your next step.</span></span> : <span className="text-muted">Your care team is assigning someone to look after your next step.</span>}</div>
    {p && <div className={`mt-4 flex items-start gap-3 rounded-sm border p-4 text-sm ${p.status === 'missed' ? 'border-coral bg-coral/10' : p.status === 'kept' ? 'border-blue bg-lavender' : 'border-line'}`}><Clock className="mt-0.5 h-4 w-4 shrink-0" /><div><p className="font-semibold">{p.status === 'kept' ? 'Promise kept' : p.status === 'missed' ? 'We missed our promise' : 'Our promise to you'}</p><p>{p.text}</p><p className="mt-1 text-xs text-muted">{p.status === 'open' ? `By ${when(p.dueAt)}` : p.status === 'missed' ? 'A person will contact you personally.' : `Made ${new Date(p.madeAt).toLocaleDateString()}`}</p></div></div>}
    {!c.closed && <div className="mt-6 border-t border-line pt-5"><p className="text-sm font-semibold">How confident do you feel about your next step?</p><div className="mt-3 grid grid-cols-5 gap-2">{CONF.map((l, i) => <button key={l} disabled={busy} onClick={() => void run(() => portal.confidence(c.id, i + 1), 'Thank you. Your answer helps your care team.')} aria-pressed={c.confidence === i + 1} className={`rounded-sm border p-2 text-[11px] leading-4 ${c.confidence === i + 1 ? 'border-blue bg-lavender font-semibold' : 'border-line hover:border-blue'}`}><span className="block text-base font-bold">{i + 1}</span>{l}</button>)}</div></div>}
    {c.consults.length > 0 && <div className="mt-6 space-y-3 border-t border-line pt-5"><p className="text-sm font-semibold">Your questions</p>{c.consults.map((k) => <div key={k.id} className="rounded-xl bg-mist p-3 text-sm"><p className="text-xs text-muted">You asked · {new Date(k.createdAt).toLocaleDateString()}</p><p>{k.question}</p>{k.status === 'answered' ? <div className="mt-2 border-s-2 border-blue ps-3"><p className="text-xs text-muted">Your care team replied</p><p>{k.answer}</p></div> : <p className="mt-2 text-xs text-muted">A clinician will answer by {when(k.dueAt)}.</p>}</div>)}</div>}
    {!c.closed && <div className="mt-6 border-t border-line pt-5"><p className="text-xs font-semibold text-muted">Ask your care team a question</p><PresetField multiline className="mt-2" label="Your question" presets="patientQuestion" value={q} onChange={setQ} placeholder="Pick a suggested question or write your own" maxLength={1000} /><div className="mt-3 flex flex-wrap gap-2"><Button disabled={busy || q.trim().length < 5} onClick={() => void run(async () => { await portal.ask(c.id, q); setQ(''); }, 'Your question was sent to a clinician.')}>Send question</Button><Button variant="outline" disabled={busy} onClick={() => void run(() => portal.talk(c.id), 'A care team member will contact you.')}><HandHeart className="h-4 w-4" />Talk to a person</Button></div></div>}
    {msg && <p role="status" className="mt-4 rounded-sm bg-lavender p-3 text-sm">{msg}</p>}
  </Card>;
}

// ---------------------------------------------------------------- first sign-in: choose your own password
export function FirstPassword({ needCurrent, knownCurrent, onDone, onSignOut, reset = false, onSkip }: { needCurrent: boolean; knownCurrent?: string; onDone: () => void; onSignOut: () => void; reset?: boolean; onSkip?: () => void }) {
  const [current, setCurrent] = useState(''); const [next, setNext] = useState(''); const [again, setAgain] = useState(''); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const rules = [['At least 12 characters', next.length >= 12], ['An upper case letter', /[A-Z]/.test(next)], ['A lower case letter', /[a-z]/.test(next)], ['A number', /\d/.test(next)]] as const;
  const ok = rules.every(([, v]) => v) && next === again && (!needCurrent || current.length > 0);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { await portal.changePassword(next, knownCurrent ?? (needCurrent ? current : undefined)); onDone(); } catch (er) { setError(errText(er)); } finally { setBusy(false); } };
  return <div className="mx-auto max-w-md px-4 py-10 sm:px-5 sm:py-16"><Card className="p-6 sm:p-8"><SectionLabel>{reset ? 'Reset password' : 'Welcome'}</SectionLabel><h1 className="text-2xl font-bold tracking-[-0.03em] sm:text-3xl">{reset ? 'Choose a new password' : 'Choose your own password'}</h1><p className="mt-3 text-sm leading-6 text-muted">{reset ? 'You signed in with an emailed code, so you can set a new password now. Next time you can sign in with it.' : 'The password in your email was only for your first sign-in. Choose a new one that only you know. Next, you will fill in your personal details.'}</p>
    <form onSubmit={(e) => void submit(e)} className="mt-6">
      {needCurrent && <label className="block text-xs font-semibold text-muted">Temporary password from your email<PasswordInput className={field} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>}
      <label className="mt-4 block text-xs font-semibold text-muted">New password<PasswordInput className={field} autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} /></label>
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">{rules.map(([t, v]) => <li key={t} className={v ? 'font-semibold text-blue' : 'text-muted'}>{v ? '✓' : '○'} {t}</li>)}</ul>
      <label className="mt-4 block text-xs font-semibold text-muted">Type the new password again<PasswordInput className={field} autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></label>
      {again && next !== again && <p className="mt-2 text-xs text-coral">The two passwords are not the same.</p>}
      <Button type="submit" className="mt-6 w-full" disabled={busy || !ok}>{busy ? 'Saving…' : 'Save and continue'}</Button>
    </form>
    {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    {onSkip && <button type="button" onClick={onSkip} className="mt-5 w-full text-xs font-semibold text-blue">Skip for now</button>}<button type="button" onClick={onSignOut} className="mt-3 w-full text-xs font-semibold text-blue">Sign out</button></Card></div>;
}

// ---------------------------------------------------------------- profile (registration) form
const today = () => new Date().toISOString().slice(0, 10);
const ageOf = (dob: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null; const d = new Date(dob); const n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a -= 1; return a >= 0 && a <= 120 ? a : null; };
const PHONE = /^[+\d][\d\s()-]{5,}$/;

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <Card className="p-5 sm:p-6"><h2 className="font-semibold">{title}</h2>{hint && <p className="mt-1 text-xs leading-5 text-muted">{hint}</p>}<div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div></Card>;
}
const L = ({ label, children, wide = false, required = false }: { label: string; children: ReactNode; wide?: boolean; required?: boolean }) => <label className={`block text-xs font-semibold text-muted ${wide ? 'sm:col-span-2' : ''}`}>{label}{required && <span className="text-coral"> *</span>}{children}</label>;

export function ProfileForm({ me, firstTime, onSaved }: { me: PortalMe; firstTime: boolean; onSaved: () => void }) {
  const pt = me.patients.find((p) => p.id === me.account.patientId) ?? me.patients[0];
  const p = me.profile;
  const [f, setF] = useState({
    fullName: p?.fullName ?? pt?.name ?? '', dateOfBirth: p?.dateOfBirth ?? '', sex: p?.sex ?? '', phone: p?.phone ?? '', altPhone: p?.altPhone ?? '',
    line1: p?.address?.line1 ?? '', line2: p?.address?.line2 ?? '', city: p?.address?.city ?? '', state: p?.address?.state ?? '', postalCode: p?.address?.postalCode ?? '', country: p?.address?.country ?? '',
    ecName: p?.emergencyContact?.name ?? '', ecRelationship: p?.emergencyContact?.relationship ?? '', ecPhone: p?.emergencyContact?.phone ?? '',
    bloodGroup: p?.bloodGroup ?? '', allergies: p?.allergies ?? [], conditions: p?.conditions ?? [], medications: p?.medications ?? [],
    language: pt?.language ?? 'English', channel: pt?.preferredChannel ?? 'email', contactTime: p?.preferredContactTime ?? '', access: p?.accessibilityNeeds ?? '', needsSupport: false,
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false);
  const age = ageOf(f.dateOfBirth);
  const missing = useMemo(() => {
    const m: string[] = [];
    if (f.fullName.trim().length < 2) m.push('full name'); if (age === null) m.push('date of birth'); if (!f.sex) m.push('sex');
    if (f.phone.trim() && !PHONE.test(f.phone.trim())) m.push('mobile phone (digits only)'); if (f.altPhone.trim() && !PHONE.test(f.altPhone.trim())) m.push('second phone (digits only)'); if (f.ecPhone.trim() && !PHONE.test(f.ecPhone.trim())) m.push('emergency contact phone (digits only)');
    return m;
  }, [f, age]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null); setSaved(false);
    if (missing.length) { setError(`Please complete: ${missing.join(', ')}.`); return; }
    const body: ProfileInput = {
      fullName: f.fullName.trim(), dateOfBirth: f.dateOfBirth, sex: f.sex as ProfileInput['sex'], ...(f.altPhone.trim() ? { altPhone: f.altPhone.trim() } : {}),
      ...(f.phone.trim() ? { phone: f.phone.trim() } : {}),
      address: { line1: f.line1.trim(), line2: f.line2.trim(), city: f.city.trim(), state: f.state.trim(), postalCode: f.postalCode.trim(), country: f.country.trim() },
      emergencyContact: { name: f.ecName.trim(), relationship: f.ecRelationship.trim(), phone: f.ecPhone.trim() },
      ...(f.bloodGroup ? { bloodGroup: f.bloodGroup } : {}), allergies: f.allergies, conditions: f.conditions, medications: f.medications,
      ...(f.contactTime.trim() ? { preferredContactTime: f.contactTime.trim() } : {}), ...(f.access.trim() ? { accessibilityNeeds: f.access.trim() } : {}),
      language: f.language, preferredChannel: f.channel, needsSupport: f.needsSupport,
    };
    setBusy(true);
    try { await portal.saveProfile(body); setSaved(true); onSaved(); } catch (er) { setError(issueText(er)); } finally { setBusy(false); }
  };
  return <form onSubmit={(e) => void submit(e)} className="space-y-5">
    {firstTime && <Card className="overflow-hidden bg-lavender p-5 sm:p-6"><PageImage src={PHOTOS.appointment} alt="A desk calendar with one date circled" position="50% 40%" className="mb-4 !shadow-none" /><div className="flex items-start gap-3"><ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-blue" /><div><h2 className="font-semibold">Tell us about yourself</h2><p className="mt-1 text-sm leading-6 text-muted">This takes a few minutes. Your care team uses it to reach you, to book the right care and to contact someone if they cannot reach you. Only your name, date of birth and sex are needed. You can change everything later in Profile.</p></div></div></Card>}
    <Group title="About you">
      <L label="Full name" required wide><input className={field} autoComplete="name" value={f.fullName} onChange={(e) => set('fullName', e.target.value)} /></L>
      <L label="Email (you sign in with this)"><input className={`${field} cursor-not-allowed text-muted`} value={me.email} readOnly aria-readonly /><span className="mt-1 block text-[11px] font-normal">To change it, ask your care team.</span></L>
      <L label="Date of birth" required><input type="date" className={field} max={today()} autoComplete="bday" value={f.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} />{age !== null && <span className="mt-1 block text-[11px] font-normal">Age: {age}</span>}</L>
      <L label="Sex" required><select className={field} value={f.sex} onChange={(e) => set('sex', e.target.value as typeof f.sex)}><option value="">Choose…</option><option value="female">Female</option><option value="male">Male</option><option value="intersex">Intersex</option><option value="prefer_not_to_say">Prefer not to say</option></select></L>
    </Group>
    <Group title="How to reach you (optional)" hint="Your phone number and address are optional. They are only used by your care team about your follow-up.">
      <L label="Mobile phone (optional)"><input className={field} inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" /></L>
      <L label="Second phone (optional)"><input className={field} inputMode="tel" value={f.altPhone} onChange={(e) => set('altPhone', e.target.value)} /></L>
      <L label="Address line 1 (optional)" wide><input className={field} autoComplete="address-line1" value={f.line1} onChange={(e) => set('line1', e.target.value)} /></L>
      <L label="Address line 2 (optional)" wide><input className={field} autoComplete="address-line2" value={f.line2} onChange={(e) => set('line2', e.target.value)} /></L>
      <L label="City"><input className={field} autoComplete="address-level2" value={f.city} onChange={(e) => set('city', e.target.value)} /></L>
      <L label="State or region"><input className={field} autoComplete="address-level1" value={f.state} onChange={(e) => set('state', e.target.value)} /></L>
      <L label="Postal code"><input className={field} autoComplete="postal-code" value={f.postalCode} onChange={(e) => set('postalCode', e.target.value)} /></L>
      <div className="block text-xs font-semibold text-muted">Country<PresetField className="mt-2" label="Country" presets="country" value={f.country} onChange={(v) => set('country', v)} ownLabel="Type my own country" /></div>
    </Group>
    <Group title="Emergency contact (optional)" hint="Someone your care team can call if they cannot reach you.">
      <L label="Name"><input className={field} value={f.ecName} onChange={(e) => set('ecName', e.target.value)} /></L>
      <L label="Phone"><input className={field} inputMode="tel" value={f.ecPhone} onChange={(e) => set('ecPhone', e.target.value)} /></L>
      <div className="block text-xs font-semibold text-muted sm:col-span-2">Relationship to you<PresetField className="mt-2" label="Relationship" presets="relationship" value={f.ecRelationship} onChange={(v) => set('ecRelationship', v)} ownLabel="Type my own relationship" /></div>
    </Group>
    <Group title="Health information (optional)" hint="Only add what you are comfortable sharing. It helps your clinician. Tap suggestions, or add your own.">
      <L label="Blood group"><select className={field} value={f.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}><option value="">Prefer not to say</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'].map((b) => <option key={b}>{b}</option>)}</select></L>
      <div className="sm:col-span-2"><ChipPicker label="Allergies" presets="allergies" value={f.allergies} onChange={(v) => set('allergies', v)} /></div>
      <div className="sm:col-span-2"><ChipPicker label="Medical conditions" presets="conditions" value={f.conditions} onChange={(v) => set('conditions', v)} /></div>
      <div className="sm:col-span-2"><ChipPicker label="Medicines you take" presets="medications" value={f.medications} onChange={(v) => set('medications', v)} /></div>
    </Group>
    <Group title="Your preferences">
      <L label="Language"><select className={field} value={f.language} onChange={(e) => set('language', e.target.value)}>{['English', 'Arabic', 'Spanish', 'Mandarin', 'French'].map((l) => <option key={l}>{l}</option>)}</select></L>
      <L label="Preferred way to be contacted"><select className={field} value={f.channel} onChange={(e) => set('channel', e.target.value as 'email' | 'telegram')}><option value="email">Email</option><option value="telegram" disabled={!pt?.telegramLinked}>Telegram{pt?.telegramLinked ? '' : ' (connect it in Settings first)'}</option></select></L>
      <div className="block text-xs font-semibold text-muted sm:col-span-2">Best time to contact you<PresetField className="mt-2" label="Best time to contact you" presets="contactTime" value={f.contactTime} onChange={(v) => set('contactTime', v)} /></div>
      <div className="block text-xs font-semibold text-muted sm:col-span-2">Anything that would help us support you<PresetField multiline className="mt-2" label="Support needs" presets="accessibility" value={f.access} onChange={(v) => set('access', v)} maxLength={300} /></div>
      <label className="flex items-start gap-3 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f.needsSupport} onChange={(e) => set('needsSupport', e.target.checked)} /><span>I would like extra help understanding my messages.<span className="block text-xs text-muted">Your care team will use simpler words and may call you.</span></span></label>
    </Group>
    {error && <p role="alert" className="rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    {saved && !firstTime && <p role="status" className="rounded-xl bg-mint p-3 text-sm">Your details were saved.</p>}
    <div className="sticky bottom-3 z-10"><Button type="submit" className="w-full shadow-soft sm:w-auto" disabled={busy}>{busy ? 'Saving…' : firstTime ? 'Save and open my dashboard' : 'Save changes'}</Button></div>
  </form>;
}

// ---------------------------------------------------------------- dashboard
type Tab = 'overview' | 'care' | 'questions' | 'messages' | 'profile' | 'settings';

export function PatientDashboard({ me, reload, onSignOut }: { me: PortalMe; reload: () => void; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [error, setError] = useState<string | null>(null);
  const first = me.patients.find((p) => p.id === me.account.patientId)?.firstName ?? me.patients[0]?.firstName ?? '';
  const open = me.cases.filter((c) => !c.closed);
  const allQ = me.cases.flatMap((c) => c.consults.map((k) => ({ ...k, caseName: c.resultTypeName, caseId: c.id })));
  const waiting = allQ.filter((k) => k.status === 'open');
  const tabs: { value: Tab; label: ReactNode }[] = [
    { value: 'overview', label: <span className="inline-flex items-center gap-1.5"><LayoutDashboard className="h-3.5 w-3.5" />Overview</span> },
    { value: 'care', label: <span className="inline-flex items-center gap-1.5"><HeartPulse className="h-3.5 w-3.5" />My care{open.length > 0 && <span className="rounded-lg bg-yellow px-1.5 text-[10px] text-ink">{open.length}</span>}</span> },
    { value: 'questions', label: <span className="inline-flex items-center gap-1.5"><MessageCircleQuestion className="h-3.5 w-3.5" />Questions{waiting.length > 0 && <span className="rounded-lg bg-yellow px-1.5 text-[10px] text-ink">{waiting.length}</span>}</span> },
    { value: 'messages', label: <span className="inline-flex items-center gap-1.5"><Inbox className="h-3.5 w-3.5" />Messages</span> },
    { value: 'profile', label: <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" />Profile</span> },
    { value: 'settings', label: <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" />Settings</span> },
  ];
  const tabNames: Record<Tab, string> = { overview: 'Overview', care: 'My care', questions: 'Questions', messages: 'Messages', profile: 'Profile', settings: 'Settings' };
  const tabIcons = { Overview: LayoutDashboard, 'My care': HeartPulse, Questions: MessageCircleQuestion, Messages: Inbox, Profile: UserRound, Settings: ShieldCheck };
  const nextCase = open[0];
  return <div className="app-main mx-auto max-w-4xl px-2.5 py-4 sm:px-5 sm:py-10">
    <div className="space-y-4 md:hidden">
      <div className="flex items-center gap-3"><PhotoAvatar size={48} name={first || 'You'} /><div className="min-w-0 flex-1"><p className="text-xs text-muted">Welcome back</p><p className="truncate text-xl font-semibold tracking-[-0.02em] text-night">{first || 'My care'}</p></div><NotificationButton count={waiting.length} onClick={() => setTab('questions')} /><button type="button" onClick={onSignOut} aria-label="Sign out" className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/60 text-night backdrop-blur-xl"><LogOut className="h-[18px] w-[18px]" /></button></div>
      <HeroCard title={nextCase ? nextCase.resultTypeName : 'You are all caught up'} subtitle={nextCase ? nextCase.nextStep : 'Your care team will contact you if something new comes up.'} photo={PHOTOS.notified}>
        {nextCase && <button type="button" onClick={() => setTab('care')} className="rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-night">See details</button>}
      </HeroCard>
      <MetricRow title="Your care"><MetricCard label="Open follow-ups" value={open.length} /><MetricCard label="Questions" value={waiting.length} /><MetricCard label="Details" value={me.account.profileComplete ? 'Done' : 'To do'} /></MetricRow>
      <ExpandableChips items={Object.values(tabNames)} value={tabNames[tab]} onChange={(n) => setTab((Object.keys(tabNames) as Tab[]).find((k) => tabNames[k] === n)!)} icons={tabIcons} />
    </div>
    <div className="hidden flex-wrap items-end justify-between gap-3 md:flex"><div><SectionLabel>My care</SectionLabel><h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Hello{first ? `, ${first}` : ''}</h1><p className="mt-1 text-xs text-muted">{me.email}</p></div><Button variant="outline" onClick={onSignOut}><LogOut className="h-4 w-4" />Sign out</Button></div>
    <div className="-mx-4 mt-6 hidden overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 md:block"><PillTabs tone="light" value={tab} onChange={setTab} tabs={tabs} className="w-max" /></div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    <div className="mt-6">
      {tab === 'overview' && <Overview me={me} open={open} waiting={waiting.length} go={setTab} />}
      {tab === 'care' && <div className="space-y-5">{me.cases.length === 0 ? <Card className="p-6 text-sm text-muted">You have no follow-ups right now.</Card> : me.cases.map((c) => <CaseCard key={c.id} c={c} onChanged={reload} />)}</div>}
      {tab === 'questions' && <Questions me={me} all={allQ} reload={reload} />}
      {tab === 'messages' && <Messages />}
      {tab === 'profile' && <ProfileForm me={me} firstTime={false} onSaved={reload} />}
      {tab === 'settings' && <Settings me={me} reload={reload} setError={setError} />}
    </div>
    {tab === 'overview' && nextCase && <div className="md:hidden"><StickyCTA onClick={() => setTab('care')} subtitle={nextCase.resultTypeName}>See my next step</StickyCTA></div>}
    <p className="mt-8 text-center text-[11px] text-muted">Screening information, not a diagnosis. If you feel unwell or this is urgent, contact your clinician or local emergency services.</p>
  </div>;
}

function Tile({ icon, label, value, tone = 'mist', onClick }: { icon: ReactNode; label: string; value: string; tone?: 'mist' | 'yellow' | 'night'; onClick?: () => void }) {
  const t = { mist: 'bg-lavender text-night', yellow: 'bg-yellow text-ink', night: 'bg-night text-white' }[tone];
  return <button type="button" onClick={onClick} className={`flex items-center gap-2.5 rounded-xl p-2.5 text-start transition-transform active:scale-[0.98] sm:block sm:rounded-2xl sm:p-4 ${t}`}><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/70 text-night">{icon}</span><span className="min-w-0"><span className="block truncate text-lg font-bold sm:mt-3 sm:text-2xl">{value}</span><span className="block truncate text-[11px] opacity-80 sm:text-xs">{label}</span></span></button>;
}

function Overview({ me, open, waiting, go }: { me: PortalMe; open: PortalCase[]; waiting: number; go: (t: Tab) => void }) {
  const next = open[0];
  const promises = open.filter((c) => c.promise?.status === 'open');
  return <div className="space-y-5">
    {!me.account.profileComplete && <Card className="border-yellow bg-yellow/20 p-5 text-sm">Your personal details are not filled in yet. <button className="font-semibold text-blue" onClick={() => go('profile')}>Complete my profile</button></Card>}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tile icon={<HeartPulse className="h-4 w-4" />} label="Open follow-ups" value={String(open.length)} tone="night" onClick={() => go('care')} />
      <Tile icon={<MessageCircleQuestion className="h-4 w-4" />} label="Questions waiting" value={String(waiting)} tone="yellow" onClick={() => go('questions')} />
      <Tile icon={<Clock className="h-4 w-4" />} label="Promises to you" value={String(promises.length)} onClick={() => go('care')} />
      <Tile icon={<UserRound className="h-4 w-4" />} label="My details" value={me.account.profileComplete ? 'Complete' : 'To do'} onClick={() => go('profile')} />
    </div>
    {next ? <Card className="p-5 sm:p-6"><p className="text-xs font-semibold text-muted">Your next step</p><h2 className="mt-1 text-lg font-semibold">{next.resultTypeName}</h2><p className="mt-2 text-sm leading-6">{next.nextStep}</p><Stepper step={next.step} closed={false} /><div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => go('care')}>See details</Button><Button variant="outline" onClick={() => go('questions')}><MessageCircleQuestion className="h-4 w-4" />Ask a question</Button></div></Card>
      : <Card className="p-6 text-sm text-muted">You have no open follow-ups. Your care team will contact you if something new comes up.</Card>}
    {promises.length > 0 && <Card className="p-5 sm:p-6"><p className="text-sm font-semibold">What your care team promised</p><ul className="mt-3 space-y-2 text-sm">{promises.map((c) => <li key={c.id} className="flex items-start gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue" /><span>{c.promise!.text} <span className="text-xs text-muted">by {when(c.promise!.dueAt)}</span></span></li>)}</ul></Card>}
  </div>;
}

function Questions({ me, all, reload }: { me: PortalMe; all: { id: string; question: string; status: 'open' | 'answered'; answer?: string; dueAt: string; createdAt: string; caseName: string; caseId: string }[]; reload: () => void }) {
  const openCases = me.cases.filter((c) => !c.closed);
  const [caseId, setCaseId] = useState(openCases[0]?.id ?? ''); const [q, setQ] = useState(''); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const send = async () => { setBusy(true); setMsg(null); try { await portal.ask(caseId, q); setQ(''); setMsg('Your question was sent to a clinician.'); reload(); } catch (e) { setMsg(errText(e)); } finally { setBusy(false); } };
  return <div className="space-y-5">
    <Card className="p-5 sm:p-6"><h2 className="font-semibold">Ask your care team</h2>
      {openCases.length === 0 ? <p className="mt-2 text-sm text-muted">You can ask a question while you have an open follow-up.</p> : <>
        {openCases.length > 1 && <label className="mt-4 block text-xs font-semibold text-muted">About<select className={field} value={caseId} onChange={(e) => setCaseId(e.target.value)}>{openCases.map((c) => <option key={c.id} value={c.id}>{c.resultTypeName}</option>)}</select></label>}
        <PresetField multiline className="mt-4" label="Your question" presets="patientQuestion" value={q} onChange={setQ} placeholder="Pick a suggested question or write your own" maxLength={1000} />
        <Button className="mt-3" disabled={busy || !caseId || q.trim().length < 5} onClick={() => void send()}>Send question</Button></>}
      {msg && <p role="status" className="mt-3 rounded-sm bg-lavender p-3 text-sm">{msg}</p>}</Card>
    {all.length === 0 ? <Card className="p-6 text-sm text-muted">You have not asked anything yet.</Card> : all.map((k) => <Card key={k.id} className="p-5 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted">{k.caseName} · {new Date(k.createdAt).toLocaleDateString()}</p><Badge tone={k.status === 'answered' ? 'mint' : 'blue'}>{k.status === 'answered' ? 'Answered' : 'Waiting'}</Badge></div><p className="mt-2">{k.question}</p>{k.status === 'answered' ? <div className="mt-3 border-s-2 border-blue ps-3"><p className="text-xs text-muted">Your care team replied</p><p>{k.answer}</p></div> : <p className="mt-2 text-xs text-muted">A clinician will answer by {when(k.dueAt)}.</p>}</Card>)}
  </div>;
}

function Messages() {
  const [rows, setRows] = useState<PortalMessage[] | null>(null); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { void portal.messages().then((r) => setRows(r.messages)).catch((e) => setErr(errText(e))); }, []);
  if (err) return <p role="alert" className="rounded-xl bg-coral/10 p-3 text-sm">{err}</p>;
  if (!rows) return <Card className="p-6 text-sm text-muted">Loading…</Card>;
  if (rows.length === 0) return <Card className="p-6 text-sm text-muted">Nothing has been sent to you yet.</Card>;
  return <div className="space-y-3">{rows.map((m) => <Card key={m.id} className="p-4 text-sm"><div className="flex items-center justify-between gap-2"><p className="font-semibold">{m.subject ?? 'Message from your care team'}</p><Badge>{m.channel === 'telegram' ? 'Telegram' : 'Email'}</Badge></div><p className="mt-1 line-clamp-4 whitespace-pre-line text-muted">{m.text}</p><p className="mt-2 text-[11px] text-muted">{when(m.sentAt)}</p></Card>)}</div>;
}

function Settings({ me, reload, setError }: { me: PortalMe; reload: () => void; setError: (e: string | null) => void }) {
  const [tg, setTg] = useState<string | null>(null); const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [pmsg, setPmsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const change = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setPmsg(null); try { await portal.changePassword(next, me.account.signedInByCode ? undefined : cur); setCur(''); setNext(''); setPmsg('Your password was changed.'); reload(); } catch (er) { setPmsg(errText(er)); } finally { setBusy(false); } };
  return <div className="space-y-5">
    <Card className="p-5 sm:p-6"><div className="mb-4 grid grid-cols-2 gap-2.5">{[{ src: PHOTOS.reminder, alt: 'A phone showing a reminder on a bedside table' }, { src: PHOTOS.telegram, alt: 'Two phones showing care messages' }].map((i) => <img key={i.src} src={i.src} alt={i.alt} loading="lazy" decoding="async" className="aspect-[16/10] w-full rounded-2xl object-cover" />)}</div><h2 className="font-semibold">Your messages and privacy</h2>{me.patients.map((p) => <div key={p.id} className="mt-4 border-t border-line pt-4 text-sm"><label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={p.consentContact} onChange={(e) => { void portal.consent(p.id, e.target.checked).then(reload).catch((er) => setError(errText(er))); }} /><span>Your care team may contact you about this follow-up{me.patients.length > 1 ? ` (${p.firstName})` : ''}.<span className="block text-xs text-muted">You can change this at any time. It takes effect straight away.</span></span></label>
      {me.telegramAvailable && <div className="mt-3 flex flex-wrap items-center gap-3">{p.telegramLinked ? <Badge tone="mint">Telegram connected</Badge> : <Button variant="outline" onClick={() => void portal.telegramLink(p.id).then((r) => setTg(r.deepLink ?? `Send /start ${r.code} to the EARLYWISE bot on Telegram`)).catch((er) => setError(errText(er)))}><MessageCircle className="h-4 w-4" />Get messages on Telegram</Button>}</div>}</div>)}
      {tg && <p className="mt-4 break-all rounded-xl bg-mist p-3 text-sm">{tg.startsWith('http') ? <a className="font-semibold text-blue" href={tg} target="_blank" rel="noreferrer">Open Telegram and press Start</a> : tg}</p>}</Card>
    <Card className="p-5 sm:p-6"><h2 className="flex items-center gap-2 font-semibold"><KeyRound className="h-4 w-4 text-blue" />Change password</h2>
      <form onSubmit={(e) => void change(e)} className="mt-3 max-w-sm">
        {!me.account.signedInByCode && <label className="block text-xs font-semibold text-muted">Current password<PasswordInput className={field} autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} /></label>}
        <label className="mt-3 block text-xs font-semibold text-muted">New password (12+ characters, upper and lower case, a number)<PasswordInput className={field} autoComplete="new-password" required minLength={12} value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <Button type="submit" className="mt-4" disabled={busy || next.length < 12 || (!me.account.signedInByCode && !cur)}>Change password</Button></form>
      {pmsg && <p role="status" className="mt-3 rounded-sm bg-lavender p-3 text-sm">{pmsg}</p>}</Card>
  </div>;
}
