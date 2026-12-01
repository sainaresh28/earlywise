import { useState } from 'react';
import { AccessPanel } from '@/components/AccessPanel';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, MailPlus, MessageCircle, Plus, UserRoundPen, X, FilePlus2 } from 'lucide-react';
import { realApi, type PatientInput, type PatientRow } from '@/api/client';
import { ApiError } from '@/api/http';
import { Badge, Button, Card, EmptyState, SearchBox, SectionLabel } from '@/components/ui';
import { NewCaseModal } from '@/pages/AppPages';
import { useEnabled, useKey } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { useWorkspaceRole } from '@/lib/role';

const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong.');
const field = 'mt-2 w-full rounded-xl border border-line bg-mist p-3.5 focus:bg-white text-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/20';
const LANGS = ['English', 'Arabic', 'Spanish', 'Mandarin', 'French'];

function PatientModal({ patient, onClose, onSaved }: { patient?: PatientRow; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: patient?.name ?? '', email: patient?.email ?? '', language: patient?.language ?? 'English', channel: (patient?.preferredChannel ?? 'email') as 'email' | 'telegram', literacy: (patient?.literacy ?? 'standard') as 'standard' | 'needs_support', consent: patient?.consentContact ?? false });
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [access, setAccess] = useState<{ temporaryPassword: string; emailed: boolean } | null>(null);
  const save = async () => {
    setBusy(true); setError(null);
    const input: PatientInput = { name: f.name, email: f.email || undefined, language: f.language, preferredChannel: f.channel, literacy: f.literacy, ageBand: patient?.ageBand ?? 'unknown', consentContact: f.consent };
    try { if (patient) { await realApi.updatePatient(patient.id, input); onSaved(); } else { const r = await realApi.addPatient(input); if (r.access) setAccess(r.access); else onSaved(); } } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  if (access) return <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/50 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-lg bg-white p-6 shadow-soft"><SectionLabel>Patient added</SectionLabel><h2 className="text-2xl font-semibold">{f.name}</h2><AccessPanel access={access} email={f.email} /><div className="mt-6 flex justify-end"><Button onClick={onSaved}>Done</Button></div></div></div>;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/50 p-4 backdrop-blur-sm" onClick={onClose}><div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-white p-6 shadow-soft" onClick={(e) => e.stopPropagation()}>
    <div className="flex items-start justify-between"><div><SectionLabel>{patient ? 'Edit patient' : 'Add a patient'}</SectionLabel><h2 className="text-2xl font-semibold">{patient ? patient.name : 'New patient'}</h2></div><button onClick={onClose} aria-label="Close"><X className="h-5 w-5 text-muted" /></button></div>
    <label className="mt-5 block text-xs font-semibold text-muted">Full name<input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
    <label className="mt-4 block text-xs font-semibold text-muted">Email {f.channel === 'email' ? '(needed for email contact and for My care sign-in)' : '(optional, enables My care sign-in)'}<input type="email" className={field} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
    <div className="mt-4 grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-muted">Language<select className={field} value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></label><label className="block text-xs font-semibold text-muted">Preferred channel<select className={field} value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as 'email' | 'telegram' })}><option value="email">Email</option><option value="telegram">Telegram</option></select></label></div>
    <label className="mt-4 block text-xs font-semibold text-muted">Literacy support<select className={field} value={f.literacy} onChange={(e) => setF({ ...f, literacy: e.target.value as 'standard' | 'needs_support' })}><option value="standard">Standard</option><option value="needs_support">Needs support</option></select></label>
    <label className="mt-5 flex items-start gap-3 rounded-xl border border-line p-3 text-sm"><input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /><span>The patient agrees to be contacted about their follow-up.<span className="block text-xs text-muted">Recorded by you on their behalf. Patients can change this themselves in My care. The change is written to the audit trail.</span></span></label>
    {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    <div className="mt-6 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || f.name.trim().length < 2} onClick={() => void save()}>{busy ? 'Saving…' : patient ? 'Save changes' : 'Add patient'}</Button></div>
  </div></div>;
}

export function Patients() {
  const mode = useMode(); const role = useWorkspaceRole(); const enabled = useEnabled(); const qc = useQueryClient();
  const [search, setSearch] = useState(''); const [modal, setModal] = useState<{ patient?: PatientRow } | null>(null); const [caseFor, setCaseFor] = useState<PatientRow | null>(null);
  const [note, setNote] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const allowed = mode === 'real' && enabled && ['Care Coordinator', 'Clinician', 'Patient Navigator', 'Nurse'].includes(role);
  const q = useQuery({ queryKey: useKey('patients', search), enabled: allowed, queryFn: () => realApi.patients(search || undefined) });
  const refresh = () => void qc.invalidateQueries();
  const tg = useMutation({ mutationFn: (p: PatientRow) => realApi.patientTelegram(p.id), onSuccess: (r, p) => setNote(`Telegram link for ${p.name}: ${r.deepLink ?? `send /start ${r.code} to the bot`} (valid 30 minutes). Share it with the patient.`), onError: (e) => setError(errText(e)) });
  const invite = useMutation({ mutationFn: (p: PatientRow) => realApi.portalInvite(p.id), onSuccess: (r, p) => setNote(r.access.emailed ? `A new temporary password for My care was emailed to ${p.name}. They choose their own password at first sign-in.` : `${p.name} has not agreed to be contacted, so nothing was emailed. Temporary password (shown once): ${r.access.temporaryPassword}. Give it to the patient yourself.`), onError: (e) => setError(errText(e)) });

  if (mode === 'mock') return <div><SectionLabel>Patients</SectionLabel><h2 className="text-2xl font-semibold sm:text-3xl">Patients</h2><div className="mt-8"><EmptyState title="Real mode only">Adding patients and patient sign-in exist on the live system. Switch to <b>Real</b> in the top bar.</EmptyState></div></div>;
  if (!allowed) return <EmptyState title="Not available for your role">Patient records are managed by coordinators, navigators, nurses and clinicians.</EmptyState>;
  const rows = q.data ?? [];
  return <div><SectionLabel>Patients / live records</SectionLabel><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-2xl font-semibold sm:text-3xl">Patients</h2><p className="mt-2 max-w-2xl text-sm text-muted">Add patients, record consent, and give them access to <b>My care</b>: they get a temporary password by email, choose their own at first sign-in, fill in their own details, and see who is responsible, what happens next, and what was promised.</p></div><Button onClick={() => setModal({})}><Plus className="h-4 w-4" /> Add patient</Button></div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    {note && <p role="status" className="mt-5 break-words rounded-sm bg-mint p-3 text-sm">{note}</p>}
    <div className="mt-6"><SearchBox placeholder="Search by name or exact email" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
    <Card className="mt-5 overflow-x-auto">{q.isLoading ? <div className="p-6 text-sm text-muted">Loading…</div> : rows.length === 0 ? <div className="p-5"><EmptyState title="No patients yet">Use “Add patient”, or create a case with a new patient.</EmptyState></div> :
      <table className="w-full min-w-[820px] text-sm"><thead><tr className="border-b border-line bg-mist text-[11px] font-semibold text-muted"><th className="p-4 text-start">Patient</th><th className="p-4 text-start">Contact</th><th className="p-4 text-start">Consent</th><th className="p-4 text-start">Open cases</th><th className="p-4 text-end">Actions</th></tr></thead><tbody>{rows.map((p) => <tr key={p.id} className="border-b border-line last:border-0"><td className="p-4"><p className="font-semibold" translate="no"><span className="notranslate">{p.name}</span></p><p className="text-xs text-muted">{p.language}{p.literacy === 'needs_support' ? ' · needs support' : ''}</p></td><td className="p-4 text-xs text-muted"><span translate="no" className="notranslate">{p.email ?? 'no email'}</span><br />{p.telegramLinked ? 'Telegram connected' : 'Telegram not connected'}</td><td className="p-4">{p.consentContact ? <Badge tone="mint">consented</Badge> : <Badge tone="coral">no consent</Badge>}</td><td className="p-4 text-xs">{p.openCases}</td><td className="p-4"><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setCaseFor(p)}><FilePlus2 className="h-4 w-4" />New case</Button><Button variant="outline" onClick={() => setModal({ patient: p })}><UserRoundPen className="h-4 w-4" />Edit</Button><Button variant="outline" disabled={!p.email || !p.consentContact || invite.isPending} title={!p.email ? 'Add an email first' : !p.consentContact ? 'Needs contact consent' : 'Email an invitation to My care'} onClick={() => invite.mutate(p)}><MailPlus className="h-4 w-4" />Invite</Button><Button variant="outline" disabled={tg.isPending} onClick={() => tg.mutate(p)}><MessageCircle className="h-4 w-4" />Telegram</Button></div></td></tr>)}</tbody></table>}</Card>
    {modal && <PatientModal patient={modal.patient} onClose={() => setModal(null)} onSaved={() => { setModal(null); refresh(); }} />}
    {caseFor && <NewCaseModal patientId={caseFor.id} patientName={caseFor.name} onClose={() => setCaseFor(null)} />}
    <p className="mt-4 flex items-center gap-2 text-[11px] text-muted"><Copy className="h-3 w-3" />Patients sign in to My care with their email and the password they chose at first sign-in. A temporary password is issued when you register a patient or press Invite, and they replace it at first sign-in. Anyone who forgets their password can sign in with an emailed code.</p></div>;
}
