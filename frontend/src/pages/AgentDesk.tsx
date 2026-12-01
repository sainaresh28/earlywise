import { useState } from 'react';
import { Bot, Check, KeyRound, ShieldCheck } from 'lucide-react';
import { Badge, Card, Chip, EmptyState, SectionLabel, SkeletonRows } from '@/components/ui';
import { AgentActionCard } from '@/components/AgentActionCard';
import { useAgentActions, useAgentAllowed, useAgentStatus } from '@/hooks/agent';
import { useMode } from '@/lib/mode';
import { setAutonomy, useAutonomy } from '@/lib/agentMock';
import { resetClock } from '@/lib/simClock';

const GUARDRAILS = [
  'It sees a redacted fact sheet: no names, contact details or the patient\'s own words.',
  'It can only pick from six tools. None of them closes a case, changes a stage or contacts anyone by itself.',
  'It cannot message a patient without consent and a contact route.',
  'Every message is checked: no condition names, result interpretation, medication advice, links, or promises.',
  'Urgent cases that are late or unreachable always go to a clinician. A model cannot lower that.',
  'Patient-facing and clinical steps always need a person. Only internal nudges can run alone, and only if you turn that on.',
  'Every suggestion and decision is one signed audit event. Message text is never written to the audit log.',
];

/** The Agent Desk: everything the Care Loop Agent suggests across your cases, with the reason and the safety checks. */
export function AgentDesk() {
  const mode = useMode(); const allowed = useAgentAllowed(); const autonomy = useAutonomy();
  const [tab, setTab] = useState<'pending' | 'decided'>('pending');
  const status = useAgentStatus(); const list = useAgentActions(tab);
  if (!allowed) return <EmptyState title="The Agent Desk is for people who work cases">Administrators and quality leads do not see case-level suggestions. Quality leads see aggregates on the dashboard.</EmptyState>;
  const s = status.data; const real = mode === 'real'; const llm = s?.llm;
  const actions = list.data?.actions ?? [];

  return (
    <div>
      <SectionLabel>Care Loop Agent</SectionLabel>
      <h2 className="text-2xl font-semibold sm:text-3xl">Agent Desk</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">An agent watches every open case, notices what is going wrong, decides the next step and drafts it. You approve, edit or reject. It does not replace the rules engine. It sits on top and does the thinking a coordinator would otherwise do case by case.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={s?.enabled === false ? 'coral' : 'mint'}>{s?.enabled === false ? 'Agent is off on this server' : 'Agent is on'}</Badge>
            <Badge tone={llm?.configured ? 'dark' : 'blue'}>{llm?.configured ? `Model: ${llm.model}` : 'Rules only (no model key)'}</Badge>
            <Badge tone="blue">{real ? `Autonomy: ${s?.autonomy ?? '…'}` : 'Synthetic data: nothing is sent'}</Badge>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[['Waiting for you', s?.counts.pending], ['Approved', s?.counts.approved], ['Rejected', s?.counts.rejected], ['Done within policy', s?.counts.autoExecuted]].map(([k, v]) => <div key={String(k)}><dt className="text-[11px] font-semibold text-muted">{k}</dt><dd className="mt-1 text-2xl font-semibold">{v ?? '–'}</dd></div>)}
          </dl>
          {!real && (
            <div className="mt-5 rounded-xl bg-mist p-4">
              <p className="text-xs font-semibold">Autonomy (demo control)</p>
              <div className="mt-2 flex flex-wrap gap-2"><Chip active={autonomy === 'suggest'} onClick={() => setAutonomy('suggest')}>Suggest only</Chip><Chip active={autonomy === 'assisted'} onClick={() => setAutonomy('assisted')}>Assisted: may nudge staff alone</Chip></div>
              <p className="mt-2 text-[11px] leading-4 text-muted">Use the simulated clock at the bottom of the screen to move time forward and watch new suggestions appear. <button type="button" className="font-semibold text-blue hover:underline" onClick={resetClock}>Reset the clock</button></p>
            </div>
          )}
          {real && !llm?.configured && <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted"><KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />No model key is set, so wording comes from the standard templates. Set AGENT_LLM_API_KEY on the server (any OpenAI-compatible API; free tiers work) to let a model tailor the wording. Guardrails apply either way.</p>}
        </Card>

        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-blue" />What keeps it safe</h3>
          <ul className="mt-3 space-y-2">{GUARDRAILS.map((g) => <li key={g} className="flex gap-2 text-xs leading-5 text-muted"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" />{g}</li>)}</ul>
        </Card>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2" role="tablist" aria-label="Agent suggestions">
        <Chip active={tab === 'pending'} onClick={() => setTab('pending')} count={s?.counts.pending}>Waiting for you</Chip>
        <Chip active={tab === 'decided'} onClick={() => setTab('decided')}>History</Chip>
      </div>

      <div className="mt-4 space-y-4" data-testid="agent-list">
        {list.isLoading && <Card><SkeletonRows rows={3} /></Card>}
        {!list.isLoading && actions.length === 0 && (tab === 'pending'
          ? <EmptyState title="Nothing needs a decision">{real ? (s?.enabled ? 'The agent checks every minute. New suggestions appear here when a case needs attention.' : 'The agent is switched off. Set AGENT_ENABLED=true on the server.') : 'Open Case Lab, create a case, then move the simulated clock forward. Suggestions appear as cases fall behind.'}</EmptyState>
          : <EmptyState title="No decisions yet">Approved, edited and rejected suggestions are kept here.</EmptyState>)}
        {actions.map((a) => <AgentActionCard key={a.id} action={a} />)}
      </div>
      <p className="mt-6 flex items-center gap-2 text-[11px] text-muted"><Bot className="h-3.5 w-3.5" />Suggestions use workflow facts only. They are not clinical advice, and nothing here is a medical device.</p>
    </div>
  );
}
