import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Phone } from 'lucide-react';
import { Badge, Card, Chip, EmptyState, SectionLabel } from '@/components/ui';
import { ProgressRing } from '@/components/ProgressRing';
import { relativeTime } from '@/components/ReminderTimeline';
import { useCases } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { useWorkspaceRole } from '@/lib/role';
import { summarize } from '@/domain/engine';
import { calculateSla, formatHours, isAwaitingResult } from '@/domain/sla';
import { STAGE_LABELS, type SyntheticCase } from '@/domain/types';
import type { Stage } from '@/config/domain';
import { simNow, useSimOffset } from '@/lib/simClock';

const COLUMNS: { title: string; hint: string; stages: Stage[] }[] = [
  { title: 'Needs a referral decision', hint: 'Reviewed by a clinician, not yet referred', stages: ['CLINICIAN_REVIEWED', 'CONFIRMATORY_TESTING'] },
  { title: 'Referral sent', hint: 'Waiting for the receiving service to accept', stages: ['REFERRAL_MADE'] },
  { title: 'Referral accepted', hint: 'Waiting for the patient to book', stages: ['REFERRAL_ACCEPTED'] },
  { title: 'Appointment booked', hint: 'Waiting for the visit', stages: ['APPOINTMENT_BOOKED'] },
  { title: 'Attended', hint: 'Waiting for care to start', stages: ['APPOINTMENT_ATTENDED'] },
  { title: 'Care started', hint: 'Ready for documented closure', stages: ['CARE_STARTED'] },
  { title: 'Closed', hint: 'Past referrals: the loop was closed and signed', stages: ['CLOSED'] }
];
type Filter = 'all' | 'stuck' | 'urgent' | 'stalled' | 'rejected' | 'closed';

const isStalled = (c: SyntheticCase) => Boolean(c.stallReason) || Boolean(c.stallOpen);
const isRejected = (c: SyntheticCase) => c.stage === 'CLINICIAN_REVIEWED' && c.escalationLevel > 0;

/** Every open referral, by step, with how long each has been waiting against its limit. */
export function Referrals() {
  const mode = useMode(); const role = useWorkspaceRole(); useSimOffset();
  const { data: all = [], isLoading } = useCases();
  const [filter, setFilter] = useState<Filter>('all'); const now = simNow();
  const inPipeline = useMemo(() => all.filter((c) => !isAwaitingResult(c) && COLUMNS.some((col) => col.stages.includes(c.stage))), [all]);
  const isClosed = (c: SyntheticCase) => c.stage === 'CLOSED';
  const active = useMemo(() => inPipeline.filter((c) => !isClosed(c)), [inPipeline]);
  const stuck = (c: SyntheticCase) => !isClosed(c) && calculateSla(c, now).status !== 'ok';
  const matches = (c: SyntheticCase) => filter === 'all' || (filter === 'stuck' && stuck(c)) || (filter === 'urgent' && c.urgency === 'urgent') || (filter === 'stalled' && isStalled(c)) || (filter === 'rejected' && isRejected(c)) || (filter === 'closed' && isClosed(c));
  const shown = inPipeline.filter(matches);
  const longest = active.reduce((m, c) => Math.max(m, calculateSla(c, now).elapsedHours), 0);
  const redact = role === 'Quality Lead';
  const counts: Record<Filter, number> = { all: inPipeline.length, stuck: active.filter(stuck).length, urgent: active.filter((c) => c.urgency === 'urgent').length, stalled: active.filter(isStalled).length, rejected: active.filter(isRejected).length, closed: inPipeline.length - active.length };

  if (role === 'Administrator') return <div><SectionLabel>Referral Tracker</SectionLabel><EmptyState title="Not available for this role">The administrator view is limited to configuration and policy.</EmptyState></div>;
  return <div>
    <SectionLabel>Referral Tracker</SectionLabel>
    <h2 className="text-3xl leading-tight tracking-[-0.03em] sm:text-5xl"><span className="font-light">Where every </span><span className="font-extrabold">referral</span><span className="font-light"> stands</span></h2>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">One column per step from clinical review to closure, with past referrals kept in the last column. A badge shows when a referral has waited longer than its limit. Urgent referrals have shorter limits and escalate sooner. {mode === 'mock' ? 'Move the simulated clock to watch referrals become stuck.' : ''}</p>
    <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">{[['Referrals in progress', active.length], ['Stuck past their limit', counts.stuck], ['Urgent', counts.urgent], ['Longest wait', formatHours(longest)]].map(([label, value]) => <Card key={String(label)} className="p-4"><p className="text-[11px] font-semibold text-muted">{label}</p><p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p></Card>)}</div>
    <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter referrals">{([['all', 'All'], ['stuck', 'Stuck'], ['urgent', 'Urgent'], ['stalled', 'Stalled'], ['rejected', 'Rejected'], ['closed', 'Closed']] as [Filter, string][]).map(([key, label]) => <Chip key={key} active={filter === key} onClick={() => setFilter(key)} count={counts[key]}>{label}</Chip>)}</div>
    {isLoading ? <Card className="mt-6 p-6 text-sm text-muted">Loading referrals…</Card> : inPipeline.length === 0 ? <div className="mt-6"><EmptyState title="No referrals yet">Cases appear here once a clinician has reviewed them, and stay here after they close. Create some in the Case Lab.</EmptyState></div> :
      <div className="rail-scroll -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">{COLUMNS.map((col) => { const items = shown.filter((c) => col.stages.includes(c.stage)).sort((a, b) => col.stages.includes('CLOSED') ? Date.parse(b.closure?.signedAt ?? b.currentStageStartedAt) - Date.parse(a.closure?.signedAt ?? a.currentStageStartedAt) : calculateSla(b, now).percent - calculateSla(a, now).percent);
        return <section key={col.title} aria-label={col.title} className="min-w-[17rem] flex-1 snap-start rounded-2xl bg-mist p-3"><div className="flex items-start justify-between gap-2 px-1"><div><h3 className="text-sm font-semibold">{col.title}</h3><p className="text-[11px] text-muted">{col.hint}</p></div><span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold tabular-nums">{items.length}</span></div>
          <ul className="mt-3 space-y-2">{items.length === 0 && <li className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">Nothing here</li>}{items.slice(0, 12).map((c) => { const sla = calculateSla(c, now); const next = summarize(c, now).next; return <li key={c.id}><Link to={`/cases/${c.id}`} className="block rounded-xl border border-line bg-white p-3 transition-shadow hover:shadow-lift focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500">
            <div className="flex items-center gap-3"><ProgressRing sla={sla} /><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-blue">{c.id}</span><Badge tone={c.urgency === 'urgent' ? 'coral' : c.urgency === 'priority' ? 'yellow' : 'mint'}>{c.urgency}</Badge></div><p className="truncate text-xs text-muted">{redact ? 'Patient detail restricted' : <span translate="no" className="notranslate">{c.patientName}</span>} · {STAGE_LABELS[c.stage]}</p></div></div>
            {c.stage === 'CLOSED' ? <p className="mt-2 text-[11px] text-muted">Closed {new Date(c.closure?.signedAt ?? c.currentStageStartedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{c.closure?.signedBy ? ` by ${c.closure.signedBy.name}` : ''}</p> : <p className="mt-2 text-[11px] text-muted">Waiting {formatHours(sla.elapsedHours)} of {formatHours(sla.limitHours)}{sla.status === 'breached' && <span className="ms-1 font-semibold text-coral">over limit</span>}{sla.status === 'warning' && <span className="ms-1 font-semibold text-amber-700">nearly due</span>}</p>}
            {c.appointmentAt && c.stage === 'APPOINTMENT_BOOKED' && <p className="mt-1 flex items-center gap-1 text-[11px]"><CalendarClock className="h-3 w-3" aria-hidden="true" />Appointment {new Date(c.appointmentAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
            {isStalled(c) && <p className="mt-1 text-[11px] font-semibold text-coral">Stalled: the patient has been asked why</p>}
            {isRejected(c) && <p className="mt-1 text-[11px] font-semibold text-coral">Referral rejected: reason recorded</p>}
            {next && <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">{next.channel === 'call' && <Phone className="h-3 w-3" aria-hidden="true" />}Next: {next.title} ({relativeTime(next.at, now)})</p>}
          </Link></li>; })}{items.length > 12 && <li className="px-1 text-center text-[11px] text-muted">+{items.length - 12} more. Use a filter to narrow the list.</li>}</ul></section>; })}</div>}
    <p className="mt-4 text-[11px] leading-5 text-muted">{mode === 'mock' ? 'Synthetic records. ' : ''}Clocks use the program&rsquo;s limits for each step. Cases awaiting a result are tracked in the Delayed queue until the result arrives.</p>
  </div>;
}
