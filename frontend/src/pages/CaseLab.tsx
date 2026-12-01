import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Download, FlaskConical, Plus, Upload } from 'lucide-react';
import { api, type NewCaseInput } from '@/api/client';
import { careRules } from '@/config/care-rules';
import { resultConfig, slaConfig, type Stage } from '@/config/domain';
import { Badge, Button, Card, SectionLabel } from '@/components/ui';
import { ProgressRing } from '@/components/ProgressRing';
import { ReminderTimeline } from '@/components/ReminderTimeline';
import { NewCaseModal } from '@/pages/AppPages';
import { useCases } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { calculateSla, formatHours, isAwaitingResult } from '@/domain/sla';
import type { LabInput } from '@/domain/labCase';
import { STAGE_LABELS } from '@/domain/types';
import { LAB_TEMPLATE_CSV, parseLabCsv } from '@/lib/labCsv';
import { simNow, useSimOffset } from '@/lib/simClock';

const NAMES = ['Priya Nair', 'Tomas Silva', 'Hana Kim', 'Omar Haddad', 'Elena Petrova', 'Kofi Mensah', 'Ingrid Larsen', 'Rafael Costa'];
const NEXT: Partial<Record<Stage, Stage>> = { RESULT_ISSUED: 'PATIENT_NOTIFIED', PATIENT_NOTIFIED: 'PATIENT_ACKNOWLEDGED', PATIENT_ACKNOWLEDGED: 'CLINICIAN_REVIEWED', CLINICIAN_REVIEWED: 'REFERRAL_MADE', CONFIRMATORY_TESTING: 'REFERRAL_MADE', REFERRAL_MADE: 'REFERRAL_ACCEPTED', REFERRAL_ACCEPTED: 'APPOINTMENT_BOOKED', APPOINTMENT_BOOKED: 'APPOINTMENT_ATTENDED', APPOINTMENT_ATTENDED: 'CARE_STARTED' };
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

const SCENARIOS: { title: string; story: string; tryIt: string; input: LabInput }[] = [
  { title: 'Silent urgent patient', story: 'An urgent lung result. The patient has been told but has not responded.', tryIt: 'Move the clock +6h, +6h, then +3h: a reminder at 9h, then at 12h a second reminder on another channel, a stall check-in and an urgent escalation, and at 15h a care team call.', input: { name: '', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', channel: 'telegram' } },
  { title: 'Result that never arrives', story: 'A breast screening test was ordered and the laboratory result is late.', tryIt: 'Move the clock +1d, then +2d: the result is flagged as delayed, the patient is told, and a supervisor is alerted.', input: { name: '', resultTypeKey: 'BREAST_SCREENING_FOLLOWUP', awaitingResult: true, resultExpectedInHours: 24, orderedHoursAgo: 40 } },
  { title: 'Missed appointment', story: 'A colorectal referral is booked for tomorrow evening and the patient does not come.', tryIt: 'Move the clock +6h, +1d, +2d: a day-before reminder, a same-day reminder, then the missed appointment and a rebooking message.', input: { name: '', resultTypeKey: 'COLORECTAL_SCREENING_FOLLOWUP', stage: 'APPOINTMENT_BOOKED', appointmentInHours: 30 } },
  { title: 'No consent to message', story: 'An urgent result where the patient has not agreed to be contacted by message.', tryIt: 'Move the clock +6h, +6h: the engine switches to documented staff phone calls instead of sending messages.', input: { name: '', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', consent: false } }
];

const toInput = (l: LabInput): NewCaseInput => ({ resultTypeKey: l.resultTypeKey, urgency: l.urgency, awaitingResult: l.awaitingResult, resultExpectedInHours: l.resultExpectedInHours, orderedHoursAgo: l.orderedHoursAgo, stage: l.stage, stageHoursAgo: l.stageHoursAgo, appointmentInHours: l.appointmentInHours, patient: { name: l.name, language: l.language ?? 'English', preferredChannel: l.channel ?? 'email', literacy: l.literacy ?? 'standard', ageBand: 'unknown', consentContact: l.consent ?? true } });

export function CaseLab() {
  const mode = useMode(); const qc = useQueryClient(); useSimOffset();
  const { data: all = [] } = useCases();
  const labCases = useMemo(() => all.filter((c) => c.lab), [all]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = labCases.find((c) => c.id === selectedId) ?? labCases[0];
  const [error, setError] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);
  const [modal, setModal] = useState(false); const [csv, setCsv] = useState(''); const [n, setN] = useState(0);
  const parsed = useMemo(() => (csv.trim() ? parseLabCsv(csv) : null), [csv]);

  const create = useMutation({ mutationFn: async (inputs: NewCaseInput[]) => { const out = []; for (const i of inputs) out.push(await api().createCase(i)); return out; }, onSuccess: (made) => { setError(null); setSelectedId(made[made.length - 1]?.id ?? null); setInfo(made.length === 1 ? `Created ${made[0].id}. Move the simulated clock at the bottom of the screen to watch the engine react.` : `Imported ${made.length} cases. The last one is selected below.`); void qc.invalidateQueries(); }, onError: (e) => setError(errText(e)) });
  const act = useMutation({ mutationFn: async (fn: () => Promise<unknown>) => fn(), onSuccess: () => { setError(null); void qc.invalidateQueries(); }, onError: (e) => setError(errText(e)) });

  if (mode === 'real') return <div><SectionLabel>Case Lab</SectionLabel><h2 className="text-3xl font-semibold sm:text-4xl">Bring your own case</h2><Card className="mt-6 p-6"><p className="text-sm leading-6">The Case Lab uses the simulated clock, which only exists in Mock mode so that real records are never moved in time. Switch to <b>Mock</b> in the top bar to experiment. In Real mode you can create a real case with <b>New case</b> on the dashboard, and the same rules run on the server clock.</p></Card></div>;

  const next = selected ? NEXT[selected.stage] : undefined;
  const sla = selected ? calculateSla(selected, simNow()) : null;
  const onFile = async (file: File | undefined) => { if (file) setCsv(await file.text()); };
  const download = () => { const url = URL.createObjectURL(new Blob([LAB_TEMPLATE_CSV], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = 'earlywise-case-lab-template.csv'; a.click(); URL.revokeObjectURL(url); };
  const runScenario = (input: LabInput) => { const name = NAMES[n % NAMES.length]; setN(n + 1); setInfo(null); create.mutate([toInput({ ...input, name })]); };
  const field = 'mt-2 w-full rounded-xl border border-line bg-mist p-3 text-sm outline-none focus:border-blue focus:bg-white';

  return <div>
    <SectionLabel>Case Lab</SectionLabel>
    <h2 className="text-3xl leading-tight tracking-[-0.03em] sm:text-5xl"><span className="font-light">Bring your own </span><span className="font-extrabold">case</span></h2>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Add a case, or import a spreadsheet of them, then move the simulated clock and watch the tracking engine respond: clocks warn, patients are reminded, delayed results and urgent cases escalate, and every case still needs a documented closure. Everything stays in your browser.</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    {info && <p role="status" className="mt-4 rounded-xl bg-mint p-3 text-sm">{info}</p>}

    <h3 className="mt-8 font-semibold">1. Start from a story</h3>
    <div className="mt-3 grid gap-3 md:grid-cols-2">{SCENARIOS.map((sc) => <Card key={sc.title} className="flex flex-col p-5"><div className="flex items-start justify-between gap-3"><h4 className="font-semibold">{sc.title}</h4><FlaskConical className="h-4 w-4 shrink-0 text-blue" aria-hidden="true" /></div><p className="mt-2 text-sm leading-6">{sc.story}</p><p className="mt-2 text-xs leading-5 text-muted"><b>Try it:</b> {sc.tryIt}</p><Button className="mt-4 self-start" variant="outline" disabled={create.isPending} onClick={() => runScenario(sc.input)}>Create this case</Button></Card>)}</div>

    <h3 className="mt-8 font-semibold">2. Or add your own</h3>
    <div className="mt-3 grid gap-4 lg:grid-cols-2">
      <Card className="p-5"><h4 className="font-semibold">One case</h4><p className="mt-2 text-xs leading-5 text-muted">Choose the patient, result type, urgency, whether the result is still pending, the stage and the timing. Open &ldquo;Test the engine&rdquo; in the form for the advanced options.</p><Button className="mt-4" onClick={() => setModal(true)}><Plus className="h-4 w-4" /> Add a case</Button></Card>
      <Card className="p-5"><h4 className="font-semibold">Many cases from a spreadsheet</h4><p className="mt-2 text-xs leading-5 text-muted">Paste CSV rows or choose a file. Columns: patient_name, result_type, urgency, stage, stage_hours_ago, awaiting_result, ordered_hours_ago, result_expected_in_hours, appointment_in_hours, channel, consent.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2"><Button variant="quiet" onClick={download}><Download className="h-4 w-4" /> Template</Button><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2 text-xs font-semibold hover:border-blue"><Upload className="h-4 w-4" aria-hidden="true" />Choose file<input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} /></label><Button variant="quiet" onClick={() => setCsv(LAB_TEMPLATE_CSV)}>Use sample rows</Button></div>
        <label className="mt-3 block text-xs font-semibold text-muted">CSV text<textarea rows={4} className={`${field} font-mono text-xs`} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="patient_name,result_type,..." /></label>
        {parsed && <div className="mt-3 text-xs"><p className="font-semibold">{parsed.rows.length} valid {parsed.rows.length === 1 ? 'case' : 'cases'}{parsed.errors.length ? `, ${parsed.errors.length} ${parsed.errors.length === 1 ? 'problem' : 'problems'}` : ''}</p>{parsed.errors.length > 0 && <ul className="mt-1 list-disc space-y-0.5 ps-4 text-coral">{parsed.errors.slice(0, 6).map((e) => <li key={e}>{e}</li>)}</ul>}</div>}
        <Button className="mt-3" disabled={!parsed || parsed.rows.length === 0 || create.isPending} onClick={() => parsed && create.mutate(parsed.rows.map(toInput))}>{create.isPending ? 'Importing…' : `Import ${parsed?.rows.length ?? 0} cases`}</Button></Card>
    </div>

    <h3 className="mt-8 font-semibold">3. Watch the engine</h3>
    {!selected ? <Card className="mt-3 p-6 text-sm text-muted">No sandbox cases yet. Create one above, then move the simulated clock using the bar at the bottom of the screen.</Card> : <div className="mt-3 grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
      <Card className="p-5">
        <label className="block text-xs font-semibold text-muted">Sandbox case<select className={field} value={selected.id} onChange={(e) => setSelectedId(e.target.value)}>{labCases.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.patientName} · {STAGE_LABELS[c.stage]}</option>)}</select></label>
        <div className="mt-4 flex items-center gap-4">{sla && <ProgressRing sla={sla} />}<div className="min-w-0"><p className="text-sm font-semibold"><span translate="no" className="notranslate">{selected.patientName}</span></p><p className="text-xs text-muted">{selected.resultTypeName}</p><div className="mt-1 flex flex-wrap gap-1.5"><Badge tone={selected.urgency === 'urgent' ? 'coral' : selected.urgency === 'priority' ? 'yellow' : 'mint'}>{selected.urgency}</Badge><Badge tone="blue">{isAwaitingResult(selected) ? 'Awaiting result' : STAGE_LABELS[selected.stage]}</Badge></div></div></div>
        {sla && <p className="mt-3 text-xs text-muted">Clock: {formatHours(sla.elapsedHours)} of {formatHours(sla.limitHours)} ({sla.status})</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {isAwaitingResult(selected) && <Button variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => api().resultReceived(selected.id))}>Result arrived</Button>}
          {!isAwaitingResult(selected) && next && <Button variant="outline" disabled={act.isPending} onClick={() => act.mutate(() => api().transition(selected.id, { to: next, reason: selected.stage === 'CLINICIAN_REVIEWED' ? 'Confirmatory testing not needed' : undefined }))}>Move to {STAGE_LABELS[next].toLowerCase()}</Button>}
          <Link to={`/cases/${selected.id}`}><Button variant="quiet">Open full case</Button></Link>
        </div>
        {selected.stage === 'CARE_STARTED' && <p className="mt-3 text-xs leading-5 text-muted">Care has started. Open the full case to close it: a clinician must attach the required evidence before the system accepts the closure.</p>}
        {selected.stage === 'CLOSED' && <p className="mt-3 rounded-xl bg-mint p-3 text-xs">Closed with documented evidence. The loop is complete.</p>}
      </Card>
      <ReminderTimeline record={selected} />
    </div>}

    <h3 className="mt-8 font-semibold">The rules the engine applies</h3>
    <Card className="mt-3 p-5"><div className="grid gap-6 md:grid-cols-2">
      <div><h4 className="text-sm font-semibold">Expected result turnaround</h4><dl className="mt-2 space-y-1 text-xs">{resultConfig.map((r) => <div key={r.result_type_key} className="flex justify-between gap-3"><dt className="text-muted">{r.name}</dt><dd className="font-semibold">{careRules.result_turnaround_hours[r.result_type_key] ?? careRules.result_turnaround_hours.default}h</dd></div>)}</dl>
        <h4 className="mt-4 text-sm font-semibold">Stage clocks (hours)</h4><p className="mt-1 text-xs text-muted">Urgent / priority / routine limits per stage come from the program's rules file.</p><dl className="mt-2 space-y-1 text-xs">{['PATIENT_NOTIFIED', 'CLINICIAN_REVIEWED', 'REFERRAL_ACCEPTED', 'APPOINTMENT_ATTENDED'].map((st) => <div key={st} className="flex justify-between gap-3"><dt className="text-muted">{STAGE_LABELS[st as Stage]}</dt><dd className="font-semibold tabular-nums">{(['urgent', 'priority', 'routine'] as const).map((u) => slaConfig.find((r) => r.urgency === u && r.target_stage === st)?.limit_hours ?? '–').join(' / ')}</dd></div>)}</dl></div>
      <div><h4 className="text-sm font-semibold">When the engine acts</h4><ul className="mt-2 list-disc space-y-1.5 ps-4 text-xs leading-5"><li><b>75% of a clock:</b> the owner is warned and the patient gets reminder 1.</li><li><b>100%:</b> supervisor alerted, stall check-in opened, patient reminder 2 on the other channel, urgent cases go to a clinician.</li><li><b>125% (urgent):</b> the care team phones the patient.</li><li><b>200%:</b> a documented closure review for an unreachable patient, or a leak review.</li><li><b>Result pending:</b> due-soon at 75%, delayed at 100%, supervisor at 150%.</li><li><b>Appointments:</b> reminders 24h and 2h before, and a rebooking message if missed.</li><li><b>No consent:</b> messages become a documented staff phone call.</li></ul></div>
    </div><p className="mt-4 text-[11px] leading-5 text-muted">{careRules.note}</p></Card>
    {modal && <NewCaseModal onClose={() => setModal(false)} />}
  </div>;
}
