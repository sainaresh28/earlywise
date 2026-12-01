import { Bell, CheckCircle2, Clock3, Phone, ShieldAlert } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { deriveTimeline, summarize } from '@/domain/engine';
import { simNow, useSimOffset } from '@/lib/simClock';
import { useMode } from '@/lib/mode';
import type { EngineEvent, SyntheticCase } from '@/domain/types';

const ICON = { reminder: Bell, escalation: ShieldAlert, stall: ShieldAlert, delay: Clock3, closure: CheckCircle2, clock: Clock3 } as const;
const AUDIENCE: Record<EngineEvent['audience'], string> = { patient: 'Patient', staff: 'Owner', supervisor: 'Supervisor', clinician: 'Clinician' };

export function relativeTime(iso: string, now: Date): string {
  const diff = (new Date(iso).getTime() - now.getTime()) / 3600000; const abs = Math.abs(diff);
  const text = abs < 1 ? `${Math.max(1, Math.round(abs * 60))} min` : abs < 48 ? `${Math.round(abs)} h` : `${Math.round(abs / 24)} d`;
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

/** What the tracking engine has done for this case, and what it will do next. */
export function ReminderTimeline({ record, className = '' }: { record: SyntheticCase; className?: string }) {
  useSimOffset(); const mode = useMode(); const now = simNow();
  const events = deriveTimeline(record, now); const sum = summarize(record, now);
  const next = sum.next;
  if (events.length === 0) return null;
  return <Card className={`p-5 ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Tracking engine and reminders</h3><p className="mt-0.5 text-xs text-muted">Rules, not memory: every step below is triggered by a clock.</p></div>
      <div className="flex gap-2"><Badge tone="blue">{sum.reminders} patient reminders</Badge>{sum.delayed && <Badge tone="coral">result delayed</Badge>}{sum.escalated && <Badge tone="coral">escalated</Badge>}</div></div>
    {next && <p className="mt-3 rounded-xl bg-lavender p-3 text-xs"><span className="font-semibold">Next:</span> {next.title} <span className="text-muted">({relativeTime(next.at, now)})</span></p>}
    <ol className="mt-4 space-y-3">{events.map((e) => { const Icon = e.channel === 'call' ? Phone : ICON[e.kind]; return <li key={e.key + e.at} className={`flex gap-3 ${e.fired ? '' : 'opacity-60'}`}>
      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${e.fired ? (e.kind === 'escalation' || e.kind === 'delay' || e.kind === 'stall' ? 'bg-coral text-white' : 'bg-night text-white') : 'border border-dashed border-line text-muted'}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><p className="text-sm font-semibold">{e.title}</p><span className="text-[11px] text-muted">{AUDIENCE[e.audience]}{e.channel && e.channel !== 'dashboard' ? ` · ${e.channel}` : ''} · {e.fired ? relativeTime(e.at, now) : `scheduled ${relativeTime(e.at, now)}`}</span></div><p className="mt-0.5 text-xs leading-5 text-muted">{e.detail}</p></div></li>; })}</ol>
    {mode === 'real' && (record.reminders?.length ?? 0) > 0 && <div className="mt-4 border-t border-line pt-4"><h4 className="text-sm font-semibold">Delivery log</h4><ul className="mt-2 space-y-1.5">{[...(record.reminders ?? [])].reverse().slice(0, 12).map((r) => <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 text-xs"><span>{r.title}</span><span className="text-muted">{new Date(r.at).toLocaleString()} · {r.sent ? (r.channel ?? 'sent') : `not sent (${(r.reason ?? 'unknown').replace(/_/g, ' ')}), staff call`}</span></li>)}</ul></div>}
    <p className="mt-4 text-[11px] leading-5 text-muted">{mode === 'mock' ? 'Sandbox: nothing is sent. Move the simulated clock to see each step fire.' : 'These rules run on the server and send through email or Telegram. Each delivery is written to the case audit trail.'}</p>
  </Card>;
}
