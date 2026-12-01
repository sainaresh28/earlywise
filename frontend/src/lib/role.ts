import { useSyncExternalStore } from 'react';
import { useMode } from '@/lib/mode';
import { useSession, type SessionUser } from '@/lib/session';

export type WorkspaceRole = 'Care Coordinator' | 'Clinician' | 'Quality Lead' | 'Patient preview' | 'Administrator' | 'Patient Navigator' | 'Nurse';
let currentRole: WorkspaceRole = 'Care Coordinator';
const listeners = new Set<() => void>();
/** Mock mode only: the role picker. In real mode the role always comes from the signed-in account. */
export function setWorkspaceRole(role: WorkspaceRole): void { currentRole = role; listeners.forEach((listener) => listener()); }

export const ROLE_LABEL: Record<SessionUser['role'], WorkspaceRole> = {
  coordinator: 'Care Coordinator', clinician: 'Clinician', quality_lead: 'Quality Lead', administrator: 'Administrator', patient_navigator: 'Patient Navigator', nurse: 'Nurse',
};

export function useWorkspaceRole(): WorkspaceRole {
  const mock = useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => currentRole, () => currentRole);
  const mode = useMode();
  const session = useSession();
  return mode === 'real' && session ? ROLE_LABEL[session.user.role] : mock;
}
