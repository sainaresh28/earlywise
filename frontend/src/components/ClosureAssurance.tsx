import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { isAging } from '@/domain/engine';
import { isDocumentedClosure } from '@/domain/closure';
import { isAwaitingResult, isResultDelayed } from '@/domain/sla';
import { simNow, useSimOffset } from '@/lib/simClock';
import type { SyntheticCase } from '@/domain/types';

/** Shows that no case leaves the loop without a documented ending. */
export function ClosureAssurance({ records }: { records: SyntheticCase[] }) {
  useSimOffset(); const now = simNow();
  const closed = records.filter((c) => c.stage === 'CLOSED');
  const documented = closed.filter(isDocumentedClosure).length;
  const undocumented = closed.length - documented;
  const open = records.filter((c) => c.stage !== 'CLOSED');
  const owned = open.filter((c) => c.owner).length;
  const aging = open.filter((c) => isAging(c, now));
  const delayed = open.filter((c) => isResultDelayed(c, now)).length;
  const awaiting = open.filter(isAwaitingResult).length;
  const rows: { label: string; value: number; note: string; bad?: boolean }[] = [
    { label: 'Closed with documented evidence', value: documented, note: 'signed by a clinician, evidence attached' },
    { label: 'Closed without documentation', value: undocumented, note: 'the system refuses these, so this stays at zero', bad: undocumented > 0 },
    { label: 'Open with an accountable owner', value: owned, note: `of ${open.length} open cases` },
    { label: 'Open with no owner', value: open.length - owned, note: 'appears in the Unassigned queue', bad: open.length - owned > 0 },
    { label: 'Aging past twice their limit', value: aging.length, note: 'a leak review and a closure review are due', bad: aging.length > 0 },
    { label: 'Results delayed', value: delayed, note: `${awaiting} cases are still waiting for a result`, bad: delayed > 0 }
  ];
  return <Card className="p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-lg font-bold">Documented closure assurance</h3><p className="mt-0.5 text-xs text-muted">Every case ends in one of five signed closure types. Nothing is dropped silently.</p></div>
      {undocumented === 0 ? <Badge tone="mint"><CheckCircle2 className="me-1 inline h-3 w-3" aria-hidden="true" />0 closed without evidence</Badge> : <Badge tone="coral"><ShieldAlert className="me-1 inline h-3 w-3" aria-hidden="true" />{undocumented} need documentation</Badge>}</div>
    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map((r) => <div key={r.label} className={`rounded-xl border p-3 ${r.bad ? 'border-coral/40 bg-coral/5' : 'border-line bg-mist'}`}><dt className="text-[11px] font-semibold text-muted">{r.label}</dt><dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{r.value}</dd><dd className="mt-0.5 text-[11px] text-muted">{r.note}</dd></div>)}</dl>
    {aging.length > 0 && <div className="mt-4 text-xs"><p className="font-semibold text-muted">Oldest cases to review</p><ul className="mt-2 flex flex-wrap gap-2">{aging.slice(0, 6).map((c) => <li key={c.id}><Link to={`/cases/${c.id}`} className="rounded-md border border-line px-2.5 py-1 font-semibold text-blue hover:bg-mist">{c.id}</Link></li>)}</ul></div>}
  </Card>;
}
