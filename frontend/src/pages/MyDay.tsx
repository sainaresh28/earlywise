import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarClock, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, ClipboardList, Gauge, Hash, ShieldAlert, UsersRound } from 'lucide-react';
import { api, realApi } from '@/api/client';
import { Card, EmptyState, SectionLabel } from '@/components/ui';
import { DateStrip, MetricCard, MetricRow } from '@/components/kit';
import { useCases, useEnabled, useKey } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { useWorkspaceRole } from '@/lib/role';
import { useSession } from '@/lib/session';
import { calculateSla, formatHours, isAwaitingResult } from '@/domain/sla';
import { STAGES, STAGE_LABELS, type SyntheticCase } from '@/domain/types';
import type { Stage } from '@/config/domain';
import { simNow, useSimOffset } from '@/lib/simClock';

export const CARE_ROLES = ['Care Coordinator', 'Clinician', 'Patient Navigator', 'Nurse'];
const ROLE_KEY: Record<string, string> = { 'Care Coordinator': 'coordinator', Clinician: 'clinician', 'Patient Navigator': 'patient_navigator', Nurse: 'nurse' };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y!, m! - 1, d!); };
const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const hhmm = (d: Date | number) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
const ago = (iso: string | number, now: number) => { const m = Math.max(0, Math.round((now - (typeof iso === 'number' ? iso : Date.parse(iso))) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };

/** What the person doing the work does next, for each stage a case can be waiting in. */
const NEXT_ACTION: Partial<Record<Stage, string>> = {
  RESULT_ISSUED: 'Tell the patient about the result:', PATIENT_NOTIFIED: 'Confirm the patient got the message:', PATIENT_ACKNOWLEDGED: 'Review the result for',
  CLINICIAN_REVIEWED: 'Decide or send the referral for', CONFIRMATORY_TESTING: 'Follow up the confirmatory test for', REFERRAL_MADE: 'Chase the referral acceptance for',
  REFERRAL_ACCEPTED: 'Help the patient book an appointment:', APPOINTMENT_BOOKED: 'Confirm the patient will attend:', APPOINTMENT_ATTENDED: 'Confirm care has started for', CARE_STARTED: 'Document the closure for',
};
const GROUPS: { label: string; stages: Stage[]; cls: string; dot: string }[] = [
  { label: 'Result stage', stages: ['RESULT_ISSUED', 'PATIENT_NOTIFIED', 'PATIENT_ACKNOWLEDGED'], cls: 'stroke-lavender', dot: 'bg-lavender' },
  { label: 'With a clinician', stages: ['CLINICIAN_REVIEWED', 'CONFIRMATORY_TESTING'], cls: 'stroke-yellow', dot: 'bg-yellow' },
  { label: 'In referral', stages: ['REFERRAL_MADE', 'REFERRAL_ACCEPTED', 'APPOINTMENT_BOOKED'], cls: 'stroke-blue', dot: 'bg-blue' },
  { label: 'In care', stages: ['APPOINTMENT_ATTENDED', 'CARE_STARTED'], cls: 'stroke-night', dot: 'bg-night' },
  { label: 'Closed (past)', stages: ['CLOSED'], cls: 'stroke-mint', dot: 'bg-mint' },
];

/** The stage a case was in at a moment in time, replayed from its history. null = it did not exist yet. */
const stageAt = (c: SyntheticCase, t: number): Stage | null => { let s: Stage | null = null; for (const e of c.stageHistory) if (Date.parse(e.enteredAt) <= t) s = e.stage; return s; };

function Panel({ icon, title, action, children, className = '' }: { icon: ReactNode; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <Card className={`p-5 ${className}`}><div className="flex items-center justify-between border-b border-line pb-3"><h3 className="flex items-center gap-2.5 text-[15px] font-semibold text-night"><span className="text-blue">{icon}</span>{title}</h3>{action}</div>{children}</Card>;
}
function NumberBox({ to, label, value }: { to: string; label: string; value: number | string }) {
  const zero = value === 0 || value === '–';
  return <Link to={to} className={`block overflow-hidden rounded-md border-2 text-center transition-transform active:scale-[0.97] ${zero ? 'border-line' : 'border-night'}`}><span className={`flex h-12 items-center justify-center px-1 text-[11px] font-semibold leading-tight ${zero ? 'bg-slate text-muted' : 'bg-night text-white'}`}>{label}</span><span className={`block py-3 text-3xl font-semibold ${zero ? 'text-muted' : 'text-night'}`}>{value}</span></Link>;
}
const Tag = ({ children }: { children: ReactNode }) => <span className="rounded bg-lavender px-1.5 py-0.5 font-medium text-blue">{children}</span>;

/** A one-page day view in three columns: to-dos and patients, the day's numbers and appointments, updates and what needs attention. The date can be changed. */
export function MyDay() {
  const mode = useMode(); const role = useWorkspaceRole(); const enabled = useEnabled(); const session = useSession(); const qc = useQueryClient(); useSimOffset();
  const care = CARE_ROLES.includes(role); const clinician = role === 'Clinician';
  const nowDate = simNow(); const nowMs = nowDate.getTime(); const today = ymd(nowDate);
  const [day, setDay] = useState(today); const [tab, setTab] = useState<'pending' | 'completed'>('pending'); const [shut, setShut] = useState<Record<string, boolean>>({});
  const { data: all = [], isLoading } = useCases();
  const consults = useQuery({ queryKey: useKey('consults', 'open', 'myday'), enabled: mode === 'real' && enabled && care, refetchInterval: 30_000, queryFn: () => realApi.consults('open') });
  const notes = useQuery({ queryKey: useKey('notifications', 'myday'), enabled: enabled && care, refetchInterval: 30_000, queryFn: () => api().notifications() });

  const d0 = parseDay(day).getTime(); const d1 = parseDay(addDays(day, 1)).getTime();
  const isToday = day === today; const isPast = d1 <= nowMs; const inDay = (t: number) => t >= d0 && t < d1;
  const mine = (c: SyntheticCase) => Boolean(c.owner) && (mode === 'real' ? c.owner!.id === session?.user.id : c.owner!.role === ROLE_KEY[role]);

  const v = useMemo(() => {
    const sla = (c: SyntheticCase) => calculateSla(c, nowDate);
    const openNow = all.filter((c) => c.stage !== 'CLOSED' && !isAwaitingResult(c));
    const due = (c: SyntheticCase) => Date.parse(c.currentStageStartedAt) + sla(c).limitHours * 3_600_000;
    const dueInDay = openNow.filter((c) => inDay(due(c)));
    const pending = openNow.filter((c) => inDay(due(c)) || (isToday && due(c) < d0)).sort((a, b) => due(a) - due(b));
    const missed = isToday ? openNow.filter((c) => sla(c).status === 'breached').length : isPast ? dueInDay.length : 0;
    const events = all.flatMap((c) => c.stageHistory.map((e) => ({ c, e, t: Date.parse(e.enteredAt) }))).filter((x) => inDay(x.t));
    const existed = all.filter((c) => Date.parse(c.createdAt) < d1);
    const atDay = existed.filter((c) => stageAt(c, d1 - 1) !== null);
    const counts = GROUPS.map((g) => atDay.filter((c) => g.stages.includes(stageAt(c, d1 - 1)!)).length);
    const closed = existed.filter((c) => stageAt(c, d1 - 1) === 'CLOSED').length;
    const visits = all.filter((c) => c.appointmentAt && inDay(Date.parse(c.appointmentAt))).sort((a, b) => Date.parse(a.appointmentAt!) - Date.parse(b.appointmentAt!));
    const attention = openNow.filter((c) => c.urgency === 'urgent' || sla(c).status !== 'ok' || c.stallOpen || !c.owner).sort((a, b) => sla(b).percent - sla(a).percent).slice(0, 6);
    return { sla, due, pending, dueCount: dueInDay.length, missed, events, counts, total: atDay.length, closed, existed: existed.length, visits, attention,
      issued: all.filter((c) => inDay(Date.parse(c.createdAt))).length, referrals: events.filter((x) => x.e.stage === 'REFERRAL_MADE').length, reviews: events.filter((x) => x.e.stage === 'CLINICIAN_REVIEWED').length };
  }, [all, day, nowMs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!care) return <EmptyState title="Not available for your role">My day is for coordinators, navigators, nurses and clinicians. Quality leads and administrators use the Case Registry and Administration.</EmptyState>;

  const myTodos = v.pending.filter(mine); const otherTodos = v.pending.filter((c) => !mine(c));
  const feed = (notes.data?.notifications ?? []).filter((n) => inDay(Date.parse(n.createdAt)) || (isToday && !n.read));
  const closurePct = v.existed ? Math.round((v.closed / v.existed) * 100) : 0;
  const circ = 2 * Math.PI * 52; let acc = 0;
  const waiting = mode === 'real' ? (consults.data?.length ?? 0) : '–';
  const dismissAll = () => void realApi.markRead().then(() => qc.invalidateQueries());

  const todoRow = (c: SyntheticCase) => { const dueAt = v.due(c); const late = dueAt < nowMs; return <li key={c.id}><Link to={`/cases/${c.id}`} className="flex items-start gap-3 rounded px-1 py-2 text-[13px] hover:bg-mist"><CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted" /><span className="min-w-0 flex-1">{NEXT_ACTION[c.stage] ?? 'Follow up'} <Tag>@{c.patientName}</Tag></span><span className={`flex shrink-0 items-center gap-1 text-[11px] ${late ? 'font-semibold text-coral' : 'text-muted'}`}><Bell className="h-3 w-3" />{inDay(dueAt) ? hhmm(dueAt) : new Date(dueAt).toLocaleDateString([], { day: '2-digit', month: 'short' })}</span></Link></li>; };
  const group = (key: string, title: string, rows: SyntheticCase[]) => <div key={key} className="mt-3"><button type="button" onClick={() => setShut((s) => ({ ...s, [key]: !s[key] }))} aria-expanded={!shut[key]} className="flex w-full items-center gap-2 rounded bg-mist px-3 py-2 text-[13px] font-semibold text-blue"><ChevronDown className={`h-4 w-4 transition-transform ${shut[key] ? '-rotate-90' : ''}`} />{title}<span className="ms-auto text-xs text-muted">{rows.length}</span></button>{!shut[key] && (rows.length ? <ul className="mt-1">{rows.map(todoRow)}</ul> : <p className="px-3 py-3 text-xs text-muted">Nothing here.</p>)}</div>;
  const tiles = clinician
    ? [['/consults', 'Consults waiting', waiting], ['/ledger', 'Reviews done', v.reviews], ['/ledger/queues', 'Due this day', v.dueCount], ['/ledger/queues', isToday ? 'Overdue' : 'Missed', v.missed]] as const
    : [['/ledger', 'Results issued', v.issued], ['/referrals', 'Referrals sent', v.referrals], ['/ledger/queues', 'Due this day', v.dueCount], ['/ledger/queues', isToday ? 'Overdue' : 'Missed', v.missed]] as const;

  const stripIdx = Array.from({ length: 7 }, (_, i) => addDays(today, i - 2)).indexOf(day);
  return <div>
    <div className="space-y-4 lg:hidden">
      <div className="flex items-center gap-3"><div className="min-w-0 flex-1"><p className="text-xs text-muted">{parseDay(day).toLocaleDateString([], { dateStyle: 'medium' })}</p><p className="truncate text-xl font-semibold tracking-[-0.02em] text-night">{day === today ? 'My day' : parseDay(day).toLocaleDateString([], { weekday: 'long' })}</p></div></div>
      <DateStrip start={parseDay(addDays(today, -2))} value={stripIdx} onChange={(i) => setDay(addDays(today, i - 2))} />
      <MetricRow title="My numbers" right={<span className="text-[11px] text-muted">{isToday ? 'Today' : 'Selected day'}</span>}>{tiles.slice(0, 3).map(([, label, value]) => <MetricCard key={label} label={label} value={value} />)}</MetricRow>
    </div>
    <div className="hidden lg:block"><SectionLabel>My day</SectionLabel></div>
    <div className="hidden flex-wrap items-end justify-between gap-4 lg:flex"><div><h2 className="text-2xl font-semibold sm:text-3xl">{day === today ? 'Today' : parseDay(day).toLocaleDateString([], { weekday: 'long' })}</h2><p className="mt-1 text-sm text-muted">{parseDay(day).toLocaleDateString([], { dateStyle: 'full' })}{!isToday && ' · you are looking at another day'}</p></div>
      <div className="flex items-center gap-2" role="group" aria-label="Choose a date"><button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className="rounded-lg border border-line bg-white p-2 hover:border-blue"><ChevronLeft className="h-4 w-4" /></button><label className="sr-only" htmlFor="myday-date">Date</label><input id="myday-date" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-blue" /><button type="button" aria-label="Next day" onClick={() => setDay(addDays(day, 1))} className="rounded-lg border border-line bg-white p-2 hover:border-blue"><ChevronRight className="h-4 w-4" /></button>{!isToday && <button type="button" onClick={() => setDay(today)} className="rounded-lg bg-yellow px-3 py-2 text-xs font-semibold text-ink">Today</button>}</div></div>
    {isLoading && <p className="mt-6 text-sm text-muted">Loading…</p>}
    <div className="mt-6 grid gap-5 lg:grid-cols-3 lg:items-start">
      {/* left: to-dos, patients */}
      <div className="space-y-5">
        <Panel icon={<ClipboardList className="h-5 w-5" />} title="To do">
          <div className="mt-4 flex gap-2" role="tablist">{(['pending', 'completed'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-xs font-semibold ${tab === t ? 'border border-yellow bg-yellow/30 text-ink' : 'text-night/70'}`}>{t === 'pending' ? 'Pending' : 'Completed'}</button>)}</div>
          {tab === 'pending' ? <div className="max-h-[440px] overflow-y-auto">{group('mine', 'My to-dos', myTodos)}{group('others', 'Assigned to others or no owner yet', otherTodos)}</div>
            : <ul className="mt-3 max-h-[440px] divide-y divide-line overflow-y-auto">{v.events.length === 0 ? <li className="py-4 text-sm text-muted">Nothing was completed on this day. Use the arrows to see earlier days.</li> : [...v.events].sort((a, b) => b.t - a.t).slice(0, 40).map((x, i) => <li key={`${x.c.id}-${i}`}><Link to={`/cases/${x.c.id}`} className="flex items-start gap-3 py-2 text-[13px] hover:bg-mist"><Check className="mt-0.5 h-4 w-4 shrink-0 text-blue" /><span className="flex-1">{STAGE_LABELS[x.e.stage]} <Tag>@{x.c.patientName}</Tag></span><span className="text-[11px] text-muted">{hhmm(x.t)}</span></Link></li>)}</ul>}
        </Panel>
        <Panel icon={<UsersRound className="h-5 w-5" />} title="My patients">
          <div className="mt-5 flex flex-wrap items-center gap-6"><div className="relative h-36 w-36 shrink-0"><svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={`${v.total} patients`}><circle cx="60" cy="60" r="52" fill="none" strokeWidth="14" className="stroke-slate" />{GROUPS.map((g, i) => { const len = v.total ? (v.counts[i]! / v.total) * circ : 0; const el = <circle key={g.label} cx="60" cy="60" r="52" fill="none" strokeWidth="14" className={g.cls} strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-acc} />; acc += len; return el; })}</svg><div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-3xl font-semibold text-night">{v.total}</span><span className="text-[11px] text-muted">Patients</span></div></div>
            <ul className="min-w-[150px] flex-1 space-y-2.5">{GROUPS.map((g, i) => <li key={g.label} className="flex items-center gap-3 text-xs text-muted"><span className={`w-9 rounded px-1.5 py-0.5 text-center text-sm font-semibold ${g.dot} ${g.dot === 'bg-night' || g.dot === 'bg-blue' ? 'text-white' : 'text-night'}`}>{v.counts[i]}</span>{g.label}</li>)}</ul></div>
        </Panel>
      </div>
      {/* middle: numbers, appointments, closure */}
      <div className="space-y-5">
        <Panel icon={<Hash className="h-5 w-5" />} title="My numbers / day"><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{tiles.map(([to, label, value]) => <NumberBox key={label} to={to} label={label} value={value} />)}</div></Panel>
        <Panel icon={<CalendarDays className="h-5 w-5" />} title="Appointments">
          {v.visits.length === 0 ? <p className="py-6 text-sm text-muted">No appointments on this day.</p> : <ul className="mt-2 divide-y divide-line">{v.visits.map((c) => { const t = Date.parse(c.appointmentAt!); const attended = STAGES.indexOf(c.stage) >= STAGES.indexOf('APPOINTMENT_ATTENDED'); const late = !attended && t < nowMs; return <li key={c.id}><Link to={`/cases/${c.id}`} className="block py-3 hover:bg-mist"><div className="flex items-center justify-between text-xs"><span className="font-semibold text-night">{hhmm(t)} <span className="font-normal text-muted">| {attended ? 'Attended' : late ? 'Not attended yet' : 'Booked'}</span></span>{late && <span className="rounded bg-coral px-2 py-0.5 text-[10px] font-semibold text-white">Follow up</span>}</div><div className="mt-2 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-lavender text-xs font-semibold text-night">{initials(c.patientName)}</span><span className="text-sm"><span className="block font-medium">{c.patientName}</span><span className="block text-xs text-muted">{c.resultTypeName}{c.owner ? ` · ${c.owner.name}` : ''}</span></span></div></Link></li>; })}</ul>}
        </Panel>
        <Panel icon={<Gauge className="h-5 w-5" />} title="Loop closure" action={<Link to="/ledger" className="text-xs font-semibold text-blue">Open registry</Link>}>
          <p className="mt-4 text-xs text-muted">{v.closed} closed of {v.existed} issued, up to {parseDay(day).toLocaleDateString([], { dateStyle: 'medium' })}</p><div className="mt-2 flex items-end justify-between gap-4"><div className="h-2 flex-1 overflow-hidden rounded-[2px] bg-slate"><div className="h-full rounded-lg bg-blue" style={{ width: `${closurePct}%` }} /></div><span className="text-3xl font-semibold text-night">{closurePct}%</span></div>
        </Panel>
      </div>
      {/* right: updates, attention */}
      <div className="space-y-5">
        <Panel icon={<Bell className="h-5 w-5" />} title="Updates" action={mode === 'real' && feed.some((n) => !n.read) ? <button onClick={dismissAll} className="text-xs font-semibold text-blue">Dismiss all</button> : undefined}>
          {feed.length === 0 ? <p className="py-6 text-sm text-muted">No updates on this day.</p> : <ul className="mt-1 max-h-[420px] divide-y divide-line overflow-y-auto">{feed.map((n) => <li key={n.id} className="py-3"><p className={`text-sm ${n.read ? '' : 'font-semibold'}`}>{n.title}</p><div className="mt-2 flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-lavender text-night"><Bell className="h-4 w-4" /></span><p className="line-clamp-2 flex-1 text-xs text-muted">{n.text}</p></div><div className="mt-2 flex items-center justify-between text-[11px]"><Link className="font-semibold text-blue" to={!n.caseId ? '/ledger' : n.kind === 'consult' ? `/consults?tab=open&case=${encodeURIComponent(n.caseId)}` : n.kind === 'consult_answer' ? `/consults?tab=answered&case=${encodeURIComponent(n.caseId)}` : `/cases/${n.caseId}`}>See details ›</Link><span className="text-muted">{ago(n.createdAt, nowMs)}</span></div></li>)}</ul>}
        </Panel>
        <Panel icon={<ShieldAlert className="h-5 w-5" />} title="Needs attention now">
          {v.attention.length === 0 ? <p className="py-6 text-sm text-muted">Nothing needs urgent action.</p> : <ul className="mt-1 divide-y divide-line">{v.attention.map((c) => { const s = v.sla(c); return <li key={c.id} className="py-3"><div className="flex items-start gap-2"><span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[2px] ${s.status === 'breached' ? 'bg-coral' : s.status === 'warning' || c.urgency === 'urgent' ? 'bg-yellow' : 'bg-blue'}`} /><div className="min-w-0"><p className="text-sm font-semibold">{c.patientName} · {c.resultTypeName}</p><p className="mt-0.5 text-xs text-muted">{STAGE_LABELS[c.stage]} for {formatHours(s.elapsedHours)} of {formatHours(s.limitHours)}{c.owner ? '' : ' · no owner yet'}{c.urgency === 'urgent' ? ' · urgent' : ''}</p></div></div><div className="mt-1 flex justify-between ps-4 text-[11px]"><Link to={`/cases/${c.id}`} className="font-semibold text-blue">See details ›</Link><span className="text-muted">{ago(c.currentStageStartedAt, nowMs)}</span></div></li>; })}</ul>}
        </Panel>
      </div>
    </div>
    <p className="mt-6 flex items-center gap-2 text-[11px] text-muted"><CalendarClock className="h-3.5 w-3.5" />Pending shows what is due on the chosen day (and, for today, anything already overdue). Completed shows steps that happened that day. Patients, closure and numbers are replayed from each case’s history. Updates and Needs attention reflect now.</p>
  </div>;
}
