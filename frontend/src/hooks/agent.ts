import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentApi, type AgentActionView } from '@/api/agent';
import { useMode } from '@/lib/mode';
import { useAutonomy } from '@/lib/agentMock';
import { useEnabled, useKey } from '@/hooks/data';
import { useWorkspaceRole } from '@/lib/role';

/** Agent suggestions are for people who work cases; administrators and quality leads never see them. */
export function useAgentAllowed() { const role = useWorkspaceRole(); return role !== 'Administrator' && role !== 'Quality Lead'; }

export function useAgentStatus() {
  const mode = useMode(); const a = useAutonomy(); const allowed = useAgentAllowed();
  return useQuery({ queryKey: useKey('agent-status', a), enabled: useEnabled() && allowed, refetchInterval: mode === 'real' ? 30_000 : false, placeholderData: keepPreviousData, queryFn: () => agentApi.status() });
}
export function useAgentActions(status: 'pending' | 'decided') {
  const mode = useMode(); const a = useAutonomy(); const allowed = useAgentAllowed();
  return useQuery({ queryKey: useKey('agent-actions', status, a), enabled: useEnabled() && allowed, refetchInterval: mode === 'real' ? 20_000 : false, placeholderData: keepPreviousData, queryFn: () => agentApi.list(status) });
}
export function useCaseAgent(caseId: string) {
  const mode = useMode(); const a = useAutonomy(); const allowed = useAgentAllowed();
  return useQuery({ queryKey: useKey('agent-case', caseId, a), enabled: useEnabled() && allowed, refetchInterval: mode === 'real' ? 20_000 : false, placeholderData: keepPreviousData, queryFn: () => agentApi.forCase(caseId) });
}
export function useDecideAgent() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (v: { action: AgentActionView; decision: 'approve' | 'edit' | 'reject'; text?: string }) => agentApi.decide(v.action, v.decision, v.text), onSuccess: () => { void qc.invalidateQueries(); } });
}
export function useRunAgent(caseId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => agentApi.run(caseId), onSuccess: () => { void qc.invalidateQueries(); } });
}
