import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, Bot, Check, ChevronDown, MessageSquare, Phone, ShieldCheck, UserPlus, X } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { TOOL_LABEL, type AgentTool } from '@/domain/agent';
import { useDecideAgent } from '@/hooks/agent';
import type { AgentActionView } from '@/api/agent';

const ICON: Record<AgentTool, typeof Bot> = { message_patient: MessageSquare, schedule_staff_call: Phone, escalate_to_clinician: AlertTriangle, nudge_owner: BellRing, request_owner_assignment: UserPlus, wait: Bot };
const RISK_TONE = { high: 'coral', medium: 'yellow', low: 'mint' } as const;
const APPROVE_LABEL: Record<AgentTool, string> = { message_patient: 'Approve and send', schedule_staff_call: 'Approve: ask owner to call', escalate_to_clinician: 'Approve escalation', nudge_owner: 'Approve nudge', request_owner_assignment: 'Approve', wait: 'OK' };
const STATUS_LABEL: Record<AgentActionView['status'], string> = { pending: 'Waiting for you', approved: 'Approved', edited: 'Edited and approved', rejected: 'Rejected', auto_executed: 'Done by the agent within policy', failed: 'Failed' };
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

/** One agent suggestion: what it wants to do, why, the safety checks it passed, and the human decision. */
export function AgentActionCard({ action, showCase = true }: { action: AgentActionView; showCase?: boolean }) {
  const { plan } = action; const Icon = ICON[plan.tool]; const decide = useDecideAgent();
  const [open, setOpen] = useState(false); const [text, setText] = useState(plan.message ?? ''); const [editing, setEditing] = useState(false); const [rejecting, setRejecting] = useState(false); const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pending = action.status === 'pending';
  const go = async (decision: 'approve' | 'edit' | 'reject', t?: string) => { setError(null); try { await decide.mutateAsync({ action, decision, text: t }); setEditing(false); setRejecting(false); } catch (e) { setError(errText(e)); } };
  const failed = plan.checks.filter((c) => !c.pass);

  return (
    <article className="rounded-md border border-line bg-white p-5 shadow-[0_14px_30px_-22px_rgba(10,42,67,0.35)]" data-testid="agent-action" aria-label={`Agent suggestion for ${action.caseId}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lavender text-deep"><Icon className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{plan.title}{showCase && <> · <Link className="text-blue hover:underline" to={`/cases/${action.caseId}`}>{action.caseId}</Link></>}</p>
            <p className="mt-1 text-xs leading-5 text-muted">{plan.summary}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={RISK_TONE[plan.risk]}>{plan.risk} risk</Badge>
          <Badge tone="blue">{TOOL_LABEL[plan.tool]}</Badge>
          <Badge tone={plan.source === 'llm' ? 'dark' : 'blue'}>{plan.source === 'llm' ? `Model-assisted` : 'Rules'}</Badge>
        </div>
      </header>

      {plan.tool === 'message_patient' && (
        <div className="mt-4 rounded-xl bg-mist p-4">
          <p className="text-[11px] font-semibold text-muted">Draft message to the patient{plan.channel ? ` (${plan.channel})` : ''}</p>
          {editing
            ? <textarea aria-label="Edit the message to the patient" value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-2 w-full rounded-lg border border-line bg-white p-3 text-sm leading-6 focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow/60" />
            : <p className="mt-2 text-sm leading-6">{action.finalText ?? plan.message}</p>}
          {plan.needsTranslation && pending && <p className="mt-2 text-[11px] leading-4 text-coral">This draft is in English. Review or translate it before you send. Machine translation is not clinically reviewed.</p>}
        </div>
      )}

      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-blue hover:underline"><ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />Why the agent suggests this</button>
      {open && <ol className="mt-2 space-y-1.5 border-s-2 border-lavender ps-4 text-xs leading-5 text-muted">{plan.reasoning.map((r, i) => <li key={i}>{r}</li>)}</ol>}

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Safety checks">
        {plan.checks.map((c) => <li key={c.key} title={c.note} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${c.pass ? 'bg-mint/60 text-ink' : 'bg-coral/10 text-coral'}`}>{c.pass ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}{c.label}</li>)}
      </ul>

      {error && <p role="alert" className="mt-3 rounded-lg bg-coral/10 p-2.5 text-xs">{error}</p>}

      {pending ? (
        <div className="mt-4">
          {rejecting
            ? <div><label className="block text-xs font-semibold text-muted">Why not? (optional, helps improve the agent)<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="mt-2 w-full rounded-lg border border-line bg-white p-2.5 text-sm focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow/60" /></label>
                <div className="mt-3 flex gap-2"><Button variant="outline" disabled={decide.isPending} onClick={() => void go('reject', note)}>Reject suggestion</Button><Button variant="quiet" onClick={() => setRejecting(false)}>Cancel</Button></div></div>
            : <div className="flex flex-wrap gap-2">
                {editing
                  ? <><Button disabled={decide.isPending || text.trim().length < 20} onClick={() => void go('edit', text)}>Send edited message</Button><Button variant="quiet" onClick={() => { setEditing(false); setText(plan.message ?? ''); }}>Cancel</Button></>
                  : <><Button disabled={decide.isPending || failed.length > 0} onClick={() => void go('approve')}>{APPROVE_LABEL[plan.tool]}</Button>
                      {plan.tool === 'message_patient' && <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>}
                      <Button variant="outline" onClick={() => setRejecting(true)}>Reject</Button></>}
              </div>}
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted"><ShieldCheck className="h-3.5 w-3.5" />Nothing happens until you decide. Your decision is recorded in the signed audit trail.</p>
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted"><b className="text-ink">{STATUS_LABEL[action.status]}</b>{action.decidedBy ? ` by ${action.decidedBy}` : ''}{action.decidedAt ? ` · ${new Date(action.decidedAt).toLocaleString()}` : ''}{action.outcome ? ` · ${action.outcome}` : ''}{action.rejectNote ? ` · “${action.rejectNote}”` : ''}</p>
      )}
    </article>
  );
}
