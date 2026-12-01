import { mockApi } from './client';
import { request } from './http';
import { getMode } from '@/lib/mode';
import { simNow } from '@/lib/simClock';
import { getAutonomy, mockAgentSweep, mockApprovedMessages, mockDecide, type AgentActionView } from '@/lib/agentMock';
import { toFhirBundle } from '@/domain/fhir';
import { deriveTimeline } from '@/domain/engine';
import { STAGE_LABELS } from '@/domain/types';
import { mockStore } from './mockStore';

export interface AgentStatus {
  enabled: boolean; autonomy: 'suggest' | 'assisted'; llm: { configured: boolean; model: string | null; calls: number; fallbacks: number; lastFailure: string | null };
  counts: { pending: number; approved: number; rejected: number; autoExecuted: number }; lastSweepAt: string | null;
}
export type { AgentActionView };

const mockStatus = async (): Promise<AgentStatus> => {
  const { pending, decided } = mockAgentSweep(await mockApi.listCases(), simNow(), getAutonomy());
  return {
    enabled: true, autonomy: getAutonomy(), llm: { configured: false, model: null, calls: 0, fallbacks: 0, lastFailure: null },
    counts: { pending: pending.length, approved: decided.filter((d) => d.status === 'approved' || d.status === 'edited').length, rejected: decided.filter((d) => d.status === 'rejected').length, autoExecuted: decided.filter((d) => d.status === 'auto_executed').length }, lastSweepAt: simNow().toISOString(),
  };
};

/** One place that decides where agent data comes from, like `api()` does for cases. */
export const agentApi = {
  status: async (): Promise<AgentStatus> => (getMode() === 'real' ? request<AgentStatus>('/agent/status') : mockStatus()),
  list: async (status: 'pending' | 'decided'): Promise<{ enabled: boolean; actions: AgentActionView[] }> => {
    if (getMode() === 'real') return request(`/agent/actions?status=${status}`);
    const r = mockAgentSweep(await mockApi.listCases(), simNow(), getAutonomy());
    return { enabled: true, actions: status === 'pending' ? r.pending : r.decided };
  },
  forCase: async (id: string): Promise<{ enabled: boolean; actions: AgentActionView[] }> => {
    if (getMode() === 'real') return request(`/cases/${encodeURIComponent(id)}/agent`);
    const r = mockAgentSweep(await mockApi.listCases(), simNow(), getAutonomy());
    return { enabled: true, actions: [...r.pending, ...r.decided].filter((a) => a.caseId === id) };
  },
  run: async (id: string): Promise<{ proposed: boolean; note?: string }> => {
    if (getMode() === 'real') return request(`/cases/${encodeURIComponent(id)}/agent/run`, { method: 'POST', body: {} });
    const r = mockAgentSweep(await mockApi.listCases(), simNow(), getAutonomy());
    const has = r.pending.some((a) => a.caseId === id);
    return { proposed: has, note: has ? undefined : 'Nothing new to suggest for this case right now.' };
  },
  decide: async (a: AgentActionView, decision: 'approve' | 'edit' | 'reject', text?: string): Promise<AgentActionView> => {
    if (getMode() === 'real') return (await request<{ action: AgentActionView }>(`/agent/actions/${a.id}/decide`, { method: 'POST', body: { decision, text } })).action;
    return mockDecide(a, decision, text, simNow());
  },
};

function download(name: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/fhir+json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

/** Downloads the case as a FHIR R4 bundle: from the server in Real mode (audited), built in the browser for synthetic cases. */
export async function downloadFhir(caseId: string): Promise<void> {
  if (getMode() === 'real') {
    const bundle = await request<unknown>(`/cases/${encodeURIComponent(caseId)}/fhir`);
    download(`${caseId}-fhir.json`, JSON.stringify(bundle, null, 2));
    return;
  }
  const c = mockStore.getCase(caseId); if (!c) throw new Error('Case not found.');
  const now = simNow();
  const bundle = toFhirBundle({
    id: c.id, pseudonym: `PT-${c.id.replace(/\D/g, '')}`, language: c.language, resultTypeName: c.resultTypeName, urgency: c.urgency, stage: c.stage, stageLabel: STAGE_LABELS[c.stage],
    issuedAt: c.createdAt, stageEnteredAt: c.currentStageStartedAt, owner: c.owner ? { id: c.owner.id, name: c.owner.name, role: c.owner.role } : null, pendingResult: c.pendingResult, appointmentAt: c.appointmentAt,
    closure: c.closure ? { type: c.closure.type, signedAt: c.closure.signedAt, signedBy: { name: c.closure.signedBy.name } } : null,
    reminders: deriveTimeline(c, now).filter((e) => e.fired && e.kind === 'reminder').map((e) => ({ key: e.key, rule: e.key.split(':')[1] ?? 'REMINDER', at: e.at, channel: e.channel ?? null, sent: !e.key.includes('NOCONSENT'), audience: e.audience })),
    agentMessages: mockApprovedMessages(caseId),
    stageHistory: c.stageHistory.map((h) => ({ stage: h.stage, enteredAt: h.enteredAt, exitedAt: h.exitedAt })), now: now.toISOString(),
  });
  download(`${caseId}-fhir.json`, JSON.stringify(bundle, null, 2));
}
