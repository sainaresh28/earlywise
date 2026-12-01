import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/api/http';
import { api, mockQueueFilter, realApi, type QueueName } from '@/api/client';
import { useMode } from '@/lib/mode';
import { useSimOffset } from '@/lib/simClock';
import { useSession } from '@/lib/session';
import { useWorkspaceRole, type WorkspaceRole } from '@/lib/role';
import type { SyntheticCase } from '@/domain/types';

/** Query keys always include the mode, so switching Real/Mock never shows one source's data as the other's. */
export function useKey(...parts: unknown[]) { const mode = useMode(); const s = useSession(); const offset = useSimOffset(); /* the simulated clock is part of the key so screens recompute when time moves */ return [mode, mode === 'real' ? s?.user.id : 'mock', mode === 'mock' ? offset : 0, ...parts]; }
export function useEnabled() { const mode = useMode(); const s = useSession(); return mode === 'mock' || Boolean(s); }

function mockRoleFilter(all: SyntheticCase[], role: WorkspaceRole): SyntheticCase[] {
  if (role === 'Clinician') return all.filter((item) => item.owner?.role === 'clinician' || item.urgency === 'urgent');
  if (role === 'Quality Lead') return all.filter((item) => item.stage !== 'CLOSED');
  if (role === 'Administrator') return [];
  return all;
}

export function useCases() {
  const role = useWorkspaceRole(); const mode = useMode();
  return useQuery({ queryKey: useKey('cases', role), placeholderData: keepPreviousData, enabled: useEnabled() && role !== 'Administrator', refetchInterval: mode === 'real' ? 30_000 : false, queryFn: async () => { const all = await api().listCases(); return mode === 'mock' ? mockRoleFilter(all, role) : all; } });
}
export function useCase(id: string) {
  const mode = useMode();
  return useQuery({ queryKey: useKey('case', id), placeholderData: keepPreviousData, enabled: useEnabled(), refetchInterval: mode === 'real' ? 30_000 : false, queryFn: () => api().getCase(id) });
}
export function useQueue(name: QueueName) {
  const role = useWorkspaceRole(); const mode = useMode();
  return useQuery({ queryKey: useKey('queue', name, role), placeholderData: keepPreviousData, enabled: useEnabled() && role !== 'Administrator', refetchInterval: mode === 'real' ? 30_000 : false, queryFn: async () => { if (name === 'delayed' || name === 'urgent') { const all = await api().listCases(); return (mode === 'mock' ? mockRoleFilter(all, role) : all).filter(mockQueueFilter(name)); } return mode === 'real' ? realApi.queue(name) : mockRoleFilter(await api().listCases(), role).filter(mockQueueFilter(name)); } });
}
export function useAssignable() { return useQuery({ queryKey: useKey('assignable'), enabled: useEnabled(), queryFn: () => api().assignable() }); }

export function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export interface ClosureMetrics { loopClosureRate: number | null; medianTimeToClosureHours: number | null; totals: { issued: number; open: number; closed: number; immature: number }; breached: number; unassigned: number; reasonCaptureRate: number | null; teachBackPassRate: number | null; referralCompletionRate: number | null; unresolvedAt30d: number; unresolvedAt90d: number; equity: { gap: number | null }; suppression: { minCell: number } }
/** Real mode only. In mock mode the screens keep their labelled simulated figures. */
export function useClosureMetrics() { const mode = useMode(); const enabled = useEnabled(); return useQuery({ queryKey: useKey('metrics-closure'), enabled: mode === 'real' && enabled, refetchInterval: 60_000, queryFn: () => request<ClosureMetrics>('/metrics/closure') }); }
