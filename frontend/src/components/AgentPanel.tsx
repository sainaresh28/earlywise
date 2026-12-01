import { useState } from 'react';
import { Bot, Download, Sparkles } from 'lucide-react';
import { Button, Card, SectionLabel } from '@/components/ui';
import { AgentActionCard } from '@/components/AgentActionCard';
import { downloadFhir } from '@/api/agent';
import { useAgentAllowed, useCaseAgent, useRunAgent } from '@/hooks/agent';

/** On a case: what the Care Loop Agent suggests right now, a way to ask it again, and the FHIR export. */
export function AgentPanel({ caseId, onError }: { caseId: string; onError: (m: string | null) => void }) {
  const allowed = useAgentAllowed(); const q = useCaseAgent(caseId); const run = useRunAgent(caseId); const [note, setNote] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  if (!allowed) return null;
  const pending = (q.data?.actions ?? []).filter((a) => a.status === 'pending'); const past = (q.data?.actions ?? []).filter((a) => a.status !== 'pending').slice(0, 3);
  const ask = async () => { setNote(null); try { const r = await run.mutateAsync(); setNote(r.proposed ? 'The agent has a new suggestion.' : (r.note ?? 'Nothing new to suggest right now.')); } catch (e) { onError(e instanceof Error ? e.message : 'Could not ask the agent.'); } };
  const fhir = async () => { setBusy(true); try { await downloadFhir(caseId); } catch (e) { onError(e instanceof Error ? e.message : 'Could not export.'); } finally { setBusy(false); } };
  return (
    <Card className="p-6" data-testid="agent-panel">
      <div className="flex items-start justify-between gap-3">
        <div><SectionLabel>Care Loop Agent</SectionLabel><h3 className="text-xl font-semibold">{pending.length ? `${pending.length} suggestion${pending.length === 1 ? '' : 's'} for this case` : 'No suggestion right now'}</h3></div>
        <Bot className="h-5 w-5 text-blue" />
      </div>
      <p className="mt-2 text-xs leading-5 text-muted">The agent watches the clock, the patient's answers and consent, then proposes the next step. A person always decides.</p>
      <div className="mt-4 space-y-4">{pending.map((a) => <AgentActionCard key={a.id} action={a} showCase={false} />)}{past.map((a) => <AgentActionCard key={a.id} action={a} showCase={false} />)}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="quiet" size="sm" disabled={run.isPending} onClick={() => void ask()}><Sparkles className="h-3.5 w-3.5" />Ask the agent now</Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void fhir()}><Download className="h-3.5 w-3.5" />FHIR bundle</Button>
        {note && <span role="status" className="text-xs text-muted">{note}</span>}
      </div>
      <p className="mt-3 text-[10px] leading-4 text-muted">The FHIR export is pseudonymous and holds workflow only: no name, contact details or result content.</p>
    </Card>
  );
}
