import { useState } from 'react';
import { PresetField } from '@/components/PresetField';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/api/http';
import { useEnabled, useKey } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { realApi } from '@/api/client';
import { useWorkspaceRole } from '@/lib/role';
import { GitBranch } from 'lucide-react';
import { Badge, Button, Card, SectionLabel } from '@/components/ui';

interface Autopsy {
  id: string;
  title: string;
  whatHappened: string;
  whereStalled: string;
  whyReported: string;
  systemFactors: string[];
  suggestedFix: string;
  status: 'open' | 'review' | 'addressed';
  factor: string;
}

const mockAutopsies: Autopsy[] = [
  {
    id: 'AUT-001',
    title: 'Referral left primary care, never booked',
    whatHappened: 'A priority screening result was reviewed and a referral made. The referral left the clinic system but no appointment was booked.',
    whereStalled: 'Referral to specialist — the handoff between primary care and the specialist clinic.',
    whyReported: 'The patient said they could not find a time that worked around work.',
    systemFactors: ['No owner for several days at the receiving clinic', 'No confirmation that the referral was received', 'No clock on the appointment booking stage'],
    suggestedFix: 'Require receiving-provider acceptance and start a booking clock at referral issue.',
    status: 'addressed',
    factor: 'No owner for several days',
  },
  {
    id: 'AUT-002',
    title: 'Notification sent in a language the patient did not choose',
    whatHappened: 'A routine screening result was notified to the patient in English. The patient preferred Arabic and did not understand the message.',
    whereStalled: 'Patient notification — the message was delivered but not understood.',
    whyReported: 'The patient said they did not understand what happens next.',
    systemFactors: ['Notification language did not match patient preference', 'No teach-back confirmation', 'No stall detection on the acknowledged stage'],
    suggestedFix: 'Match notification language to patient preference and require teach-back before acknowledging.',
    status: 'review',
    factor: 'Notification in a language the patient did not choose',
  },
  {
    id: 'AUT-003',
    title: 'Receiving provider did not respond to referral',
    whatHappened: 'An urgent screening result was reviewed and referred. The receiving provider did not respond for over a week.',
    whereStalled: 'Referral acceptance — no human accepted ownership at the specialist clinic.',
    whyReported: 'The patient was never contacted by the specialist.',
    systemFactors: ['Receiving provider did not respond', 'No escalation on the referral-acceptance clock', 'No visible handoff confirmation'],
    suggestedFix: 'Escalate to a supervisor when the referral-acceptance clock breaches and create a human escalation item.',
    status: 'open',
    factor: 'Receiving provider did not respond',
  },
];

const mockFactorGroups = ['No owner for several days', 'Receiving provider did not respond', 'Notification in a language the patient did not choose'];

const HANDOFF_LABEL: Record<string, string> = { issue: 'Result issued', review: 'Result to review', referral: 'Referral', acceptance: 'Acceptance', closure: 'Care to closure' };

/** Turn an autopsy into a recorded process change. The fix-it loop then shows the leak rate before and after. */
function RecordFix({ a, onDone }: { a: Autopsy & { handoffKey?: string }; onDone: () => void }) {
  const [title, setTitle] = useState(''); const [description, setDescription] = useState(a.suggestedFix ?? ''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  if (!a.handoffKey) return null;
  const save = async () => { setBusy(true); setError(null); try { await realApi.addFix({ handoffKey: a.handoffKey!, autopsyId: a.id, title, description, effectiveFrom: new Date(`${date}T00:00:00Z`).toISOString() }); onDone(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.'); } finally { setBusy(false); } };
  return <div className="mt-6 rounded-xl border border-line p-4"><p className="text-sm font-semibold">Record the fix you are making</p><p className="mt-1 text-xs leading-5 text-muted">From the date you choose, the leak rate at <b>{HANDOFF_LABEL[a.handoffKey] ?? a.handoffKey}</b> is compared with the period before.</p>
    <PresetField className="mt-3" label="Short name of the fix" presets="fixTitle" value={title} onChange={setTitle} placeholder="Short name, e.g. Auto-assign owner at issue" />
    <PresetField multiline className="mt-2" label="What changes" presets="fixDescription" value={description} onChange={setDescription} placeholder="What exactly changes, and who does it" />
    <label className="mt-2 block text-xs font-semibold text-muted">Takes effect on<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="ms-2 rounded-sm border border-line p-2 text-sm" /></label>
    {error && <p role="alert" className="mt-2 text-xs text-coral">{error}</p>}
    <Button className="mt-3" disabled={busy || title.trim().length < 5 || description.trim().length < 10} onClick={() => void save()}>Record fix</Button></div>;
}

function FixLoop() {
  const enabled = useEnabled();
  const fixes = useQuery({ queryKey: useKey('fixes'), enabled, refetchInterval: 60_000, queryFn: () => realApi.fixes() }).data ?? [];
  const cell = (c: { n: number; pct: number | null }) => (c.pct === null ? <span className="text-xs font-normal text-muted">insufficient data ({c.n})</span> : <span>{c.pct}% <span className="text-xs font-normal text-muted">of {c.n}</span></span>);
  return <section className="mt-10"><SectionLabel>Fix-it loop</SectionLabel><h3 className="text-xl font-semibold">Did the fix work?</h3><p className="mt-1 text-sm text-muted">Leak rate at the handoff before and after each recorded change. Groups under 5 cases are hidden.</p>
    {fixes.length === 0 ? <Card className="mt-4 p-5 text-sm text-muted">No fixes recorded yet. Open a loop review and record the process change you make.</Card> : <div className="mt-4 grid gap-4 md:grid-cols-2">{fixes.map((f) => <Card key={f.id} className="p-5"><p className="font-semibold">{f.title}</p><p className="mt-1 text-xs text-muted">{f.handoff} · from {new Date(f.effectiveFrom).toLocaleDateString()}</p><p className="mt-2 text-sm text-muted">{f.description}</p><div className="mt-4 grid grid-cols-2 gap-3 text-lg font-semibold"><div><p className="text-[10px] font-normal uppercase tracking-[0.12em] text-muted">Before</p>{cell(f.before)}</div><div><p className="text-[10px] font-normal uppercase tracking-[0.12em] text-muted">After</p>{cell(f.after)}</div></div>{f.before.pct !== null && f.after.pct !== null && <Badge tone={f.after.pct < f.before.pct ? 'mint' : f.after.pct > f.before.pct ? 'coral' : 'yellow'}>{f.after.pct < f.before.pct ? `down ${f.before.pct - f.after.pct} points` : f.after.pct > f.before.pct ? `up ${f.after.pct - f.before.pct} points` : 'no change'}</Badge>}</Card>)}</div>}</section>;
}

export function Autopsies() {
  const mode = useMode(); const enabled = useEnabled(); const role = useWorkspaceRole(); const qc = useQueryClient();
  const live = useQuery({ queryKey: useKey('autopsies'), enabled: mode === 'real' && enabled, refetchInterval: 60_000, queryFn: async () => (await request<{ autopsies: Autopsy[] }>('/autopsies')).autopsies }).data;
  const autopsies = mode === 'real' ? (live ?? []) : mockAutopsies;
  const factorGroups = mode === 'real' ? [...new Set(autopsies.map((a) => a.factor))] : mockFactorGroups;
  const setStatus = async (a: Autopsy, status: Autopsy['status']) => { await request(`/autopsies/${a.id}`, { method: 'PATCH', body: { status } }); setSelected({ ...a, status }); void qc.invalidateQueries(); };
  const [selected, setSelected] = useState<Autopsy | null>(null);
  const [filter, setFilter] = useState<string>('all');

  const filtered = filter === 'all' ? autopsies : autopsies.filter((a) => a.factor === filter);

  return (
    <div>
      <SectionLabel>Loop Reviews / blameless</SectionLabel>
      <h2 className="text-2xl font-semibold sm:text-3xl">Blameless loop reviews</h2>
      <p className="mt-2 text-sm text-muted">Learning from where loops lose patients. Refer to roles and handoffs only, never to named staff. {mode === 'real' ? 'Generated from live handoffs; no names, no case IDs.' : 'All cases are synthetic.'}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button onClick={() => setFilter('all')} className={`rounded-sm px-3 py-2 text-xs font-semibold ${filter === 'all' ? 'bg-blue text-white' : 'border border-line text-muted'}`}>All ({autopsies.length})</button>
        {factorGroups.map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-sm px-3 py-2 text-xs font-semibold ${filter === f ? 'bg-blue text-white' : 'border border-line text-muted'}`}>{f}</button>)}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {filtered.map((a) => (
          <Card key={a.id} className="cursor-pointer p-5 hover:shadow-lift" onClick={() => setSelected(a)}>
            <div className="flex items-center justify-between">
              <Badge tone={a.status === 'addressed' ? 'mint' : a.status === 'review' ? 'yellow' : 'coral'}>{a.status}</Badge>
              <span className="text-xs text-muted">{a.id}</span>
            </div>
            <h3 className="mt-4 text-base font-semibold leading-snug">{a.title}</h3>
            <p className="mt-3 text-xs leading-5 text-muted">{a.whatHappened}</p>
            <div className="mt-4 border-t border-line pt-3">
              <p className="bg-mist text-[11px] font-semibold text-muted">Recurring factor</p>
              <p className="mt-1 text-xs font-semibold text-blue">{a.factor}</p>
            </div>
          </Card>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/50 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="w-full max-w-2xl overflow-y-auto rounded-md bg-white p-6 shadow-soft max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div><SectionLabel>{selected.id}</SectionLabel><h2 className="text-2xl font-semibold">{selected.title}</h2></div>
              <Badge tone={selected.status === 'addressed' ? 'mint' : selected.status === 'review' ? 'yellow' : 'coral'}>{selected.status}</Badge>
            </div>
            <div className="mt-6 space-y-5">
              <div><p className="bg-mist text-[11px] font-semibold text-muted">What happened</p><p className="mt-1 text-sm leading-6 text-muted">{selected.whatHappened}</p></div>
              <div><p className="bg-mist text-[11px] font-semibold text-muted">Where it stalled</p><p className="mt-1 text-sm leading-6 text-muted">{selected.whereStalled}</p></div>
              <div><p className="bg-mist text-[11px] font-semibold text-muted">Why (as reported by the patient)</p><p className="mt-1 text-sm leading-6 text-muted">{selected.whyReported}</p></div>
              <div><p className="bg-mist text-[11px] font-semibold text-muted">System factors</p><div className="mt-2 space-y-1">{selected.systemFactors.map((f, i) => <div key={i} className="flex items-center gap-2 text-sm text-muted"><GitBranch className="h-3.5 w-3.5 text-blue" />{f}</div>)}</div></div>
              <div><p className="bg-mist text-[11px] font-semibold text-muted">Suggested process fix</p><p className="mt-1 text-sm leading-6 text-muted">{selected.suggestedFix}</p></div>
            </div>
            {mode === 'real' && (role === 'Quality Lead' || role === 'Administrator') && <RecordFix a={selected as Autopsy & { handoffKey?: string }} onDone={() => { setSelected(null); void qc.invalidateQueries(); }} />}
            <div className="mt-6 flex flex-wrap gap-2">{mode === 'real' && (role === 'Quality Lead' || role === 'Administrator') && ((['open', 'review', 'addressed'] as const).map((st) => <Button key={st} variant={selected.status === st ? 'primary' : 'quiet'} onClick={() => void setStatus(selected, st)}>Mark {st}</Button>))}<Button variant="outline" onClick={() => setSelected(null)}>Close</Button></div>
          </div>
        </div>
      )}
      {mode === 'real' && <FixLoop />}
    </div>
  );
}
