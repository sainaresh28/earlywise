import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { realApi, type ConsultRow } from '@/api/client';
import { ApiError } from '@/api/http';
import { Badge, Button, Card, EmptyState, SectionLabel } from '@/components/ui';
import { useEnabled, useKey } from '@/hooks/data';
import { PresetField } from '@/components/PresetField';
import { useMode } from '@/lib/mode';
import { useWorkspaceRole } from '@/lib/role';

const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Something went wrong.');
const left = (iso: string) => { const h = (Date.parse(iso) - Date.now()) / 3_600_000; return h < 0 ? `${Math.abs(Math.round(h))} h overdue` : h < 48 ? `${Math.round(h)} h left` : `${Math.round(h / 24)} d left`; };

export function Consults() {
  const mode = useMode(); const role = useWorkspaceRole(); const enabled = useEnabled(); const qc = useQueryClient();
  const [params] = useSearchParams(); const focusCase = params.get('case'); const [tab, setTab] = useState<'open' | 'answered'>(params.get('tab') === 'answered' ? 'answered' : 'open'); const [answering, setAnswering] = useState<string | null>(null); const [text, setText] = useState(''); const [error, setError] = useState<string | null>(null);
  const allowed = mode === 'real' && enabled && ['Care Coordinator', 'Clinician', 'Patient Navigator', 'Nurse'].includes(role);
  const q = useQuery({ queryKey: useKey('consults', tab), enabled: allowed, refetchInterval: 30_000, queryFn: () => realApi.consults(tab) });
  const answer = useMutation({ mutationFn: (v: { id: string; text: string }) => realApi.answerConsult(v.id, v.text), onSuccess: () => { setAnswering(null); setText(''); void qc.invalidateQueries(); }, onError: (e) => setError(errText(e)) });
  const rows0 = q.data;
  useEffect(() => { if (!focusCase || !rows0) return; const t = window.setTimeout(() => document.getElementById(`consult-${focusCase}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150); return () => window.clearTimeout(t); }, [focusCase, rows0]);
  if (mode === 'mock') return <div><SectionLabel>Consultations</SectionLabel><h2 className="text-2xl font-semibold sm:text-3xl">Consultations</h2><div className="mt-8"><EmptyState title="Real mode only">Consultation requests and their clocks run on the live system.</EmptyState></div></div>;
  if (!allowed) return <EmptyState title="Not available for your role">Consultations are handled by care team members.</EmptyState>;
  const rows: ConsultRow[] = q.data ?? [];
  return <div><SectionLabel>Cross-provider consultation</SectionLabel><h2 className="text-2xl font-semibold sm:text-3xl">Consultations</h2><p className="mt-2 max-w-3xl text-sm text-muted">{role === 'Clinician' ? 'Questions from patients and colleagues that need a clinician. Each has a response clock based on case urgency, and a missed clock escalates to a supervisor.' : 'Questions you asked a clinician. Ask from a case page.'}</p>
    <div className="mt-6 flex gap-1 border-b border-line">{(['open', 'answered'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-4 py-3 text-sm ${tab === t ? 'border-blue font-semibold text-blue' : 'border-transparent text-muted'}`}>{t === 'open' ? 'Waiting for an answer' : 'Answered'}</button>)}</div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    <div className="mt-5 space-y-4">{q.isLoading ? <Card className="p-6 text-sm text-muted">Loading…</Card> : rows.length === 0 ? <EmptyState title="Nothing here">No {tab === 'open' ? 'open requests' : 'answered consultations'}.</EmptyState> : rows.map((k) => <Card key={k.id} className={`p-5 ${focusCase && k.caseId === focusCase ? 'ring-2 ring-yellow' : ''}`}><span id={`consult-${k.caseId}`} /><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><Link to={`/cases/${k.caseId}`} className="text-sm font-semibold text-blue">{k.caseId}</Link><Badge tone={k.urgency === 'urgent' ? 'coral' : k.urgency === 'priority' ? 'yellow' : 'mint'}>{k.urgency}</Badge><Badge>{k.kind === 'patient_to_clinician' ? 'from the patient' : k.kind === 'clinician_to_clinician' ? 'clinician to clinician' : 'from the care team'}</Badge></div>{k.status === 'open' && <Badge tone={k.overdue ? 'coral' : 'blue'}>{left(k.dueAt)}</Badge>}</div>
      <p className="mt-3 text-sm leading-6">{k.question}</p><p className="mt-1 text-xs text-muted">Asked by {k.askedBy.name} · {new Date(k.createdAt).toLocaleString()}</p>
      {k.status === 'answered' ? <div className="mt-3 border-s-2 border-blue ps-3 text-sm"><p className="text-xs text-muted">Answered by {k.answeredBy}{k.answeredAt ? ` · ${new Date(k.answeredAt).toLocaleString()}` : ''}</p><p>{k.answer}</p></div>
        : role === 'Clinician' && (answering === k.id ? <div className="mt-4"><PresetField multiline rows={3} label="Your answer" presets="consultAnswer" value={text} onChange={setText} placeholder="Your answer" /><div className="mt-2 flex gap-2"><Button disabled={answer.isPending || text.trim().length < 5} onClick={() => answer.mutate({ id: k.id, text })}>Send answer</Button><Button variant="outline" onClick={() => setAnswering(null)}>Cancel</Button></div></div> : <Button className="mt-4" variant="outline" onClick={() => { setAnswering(k.id); setText(''); }}>Answer</Button>)}</Card>)}</div></div>;
}
