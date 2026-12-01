import { mockStore } from './mockStore';
import { request } from './http';
import { verifyAuditChain } from '@/domain/audit';
import { calculateSla, isResultDelayed } from '@/domain/sla';
import { archiveFired } from '@/domain/engine';
import { buildLabCase } from '@/domain/labCase';
import { simNow } from '@/lib/simClock';
import { transitionCase } from '@/domain/stateMachine';
import { owners as mockOwners } from '@/domain/seed';
import type { ClosureType, Stage } from '@/config/domain';
import { getMode } from '@/lib/mode';
import type { Evidence, SyntheticCase, VerifyResult } from '@/domain/types';

export type QueueName = 'overdue' | 'rejected' | 'unassigned' | 'stalled' | 'escalation' | 'delayed' | 'urgent';
export interface AuditRow { key: string; action: string; actor: string; at?: string; hash: string }
export interface Assignable { id: string; name: string; role: string }
export interface ClosureCheck { type: string; required: string[]; satisfied: string[]; allowed: boolean; missing: string[]; reasons: string[] }
export interface NewCaseInput { resultTypeKey: string; urgency?: string; ownerId?: string; patientId?: string; awaitingResult?: boolean; resultExpectedInHours?: number; orderedHoursAgo?: number; stage?: string; stageHoursAgo?: number; appointmentInHours?: number; patient?: { name: string; email?: string; language: string; preferredChannel: 'email' | 'telegram'; literacy: 'standard' | 'needs_support'; ageBand: string; consentContact: boolean } }
export interface CloseInput { type: ClosureType; evidence: { key: string; note?: string }[]; note?: string; attachedKeys?: string[] }
export interface SendResult { sent: boolean; channel?: string; link?: string; reason?: string }
export interface PatientMessage { sent: boolean; channel?: string; reason?: string }
export interface NotificationItem { id: string; kind: string; title: string; text: string; caseId?: string; createdAt: string; read: boolean }

/** Deterministic client-side queue rules, used for mock data. The real server applies the same rules itself. */
export function mockQueueFilter(name: QueueName) {
  return (item: SyntheticCase): boolean => {
    const sla = calculateSla(item);
    if (name === 'delayed') return isResultDelayed(item);
    if (name === 'urgent') return item.urgency === 'urgent' && item.stage !== 'CLOSED';
    if (name === 'overdue') return sla.status === 'breached';
    if (name === 'unassigned') return !item.owner;
    if (name === 'stalled') return Boolean(item.stallReason);
    if (name === 'escalation') return item.urgency === 'urgent' || item.stallReason === 'OTHER';
    return item.stage === 'CLINICIAN_REVIEWED' && item.escalationLevel > 0;
  };
}

export interface PatientAccess { temporaryPassword: string; emailed: boolean }
export interface PatientRow { id: string; name: string; email: string | null; language: string; preferredChannel: string; literacy: string; ageBand: string; consentContact: boolean; telegramLinked: boolean; openCases: number; createdAt: string; hasAccount?: boolean; firstLoginPending?: boolean; profileComplete?: boolean; lastLoginAt?: string | null }
export interface PatientInput { name: string; email?: string; language: string; preferredChannel: 'email' | 'telegram'; literacy: 'standard' | 'needs_support'; ageBand: string; consentContact: boolean }
export interface ConsultRow { id: string; caseId: string; kind: string; question: string; askedBy: { name: string; role: string }; urgency: string; dueAt: string; overdue: boolean; status: 'open' | 'answered'; answer?: string; answeredBy?: string; answeredAt?: string; createdAt: string }
export interface FixRow { id: string; title: string; description: string; effectiveFrom: string; handoff: string; before: { n: number; pct: number | null }; after: { n: number; pct: number | null } }
export interface Receipt { valid: boolean; checkedAt: string; closedAt: string; closureType: string; resultType: string; urgency: string; evidence: { key: string; verifiedBySystem: boolean }[]; events: number; headHash: string; timeline: { stage: string; enteredAt: string; hoursInStage: number | null }[]; chain: { intact: boolean; headMatches: boolean; firstFailingSeq: number | null } }

const real = {
  mode: 'real' as const,
  listCases: async () => (await request<{ cases: SyntheticCase[] }>('/cases?limit=500')).cases,
  getCase: async (id: string) => (await request<{ case: SyntheticCase }>(`/cases/${encodeURIComponent(id)}`)).case,
  queue: async (name: QueueName) => (await request<{ cases: SyntheticCase[] }>(`/queues/${name}`)).cases,
  assign: async (id: string, ownerId: string, expectedVersion?: number) => (await request<{ case: SyntheticCase }>(`/cases/${id}/assign`, { method: 'POST', body: { ownerId, expectedVersion } })).case,
  transition: async (id: string, input: { to: Stage; reason?: string; skipReason?: string; expectedVersion?: number; appointmentAt?: string }) => request<{ case: SyntheticCase; notification?: PatientMessage }>(`/cases/${id}/transition`, { method: 'POST', body: input }),
  closureCheck: async (id: string, type: ClosureType) => request<ClosureCheck>(`/cases/${id}/closure-check?type=${type}`),
  close: async (id: string, input: CloseInput, expectedVersion?: number) => (await request<{ case: SyntheticCase }>(`/cases/${id}/close`, { method: 'POST', body: { type: input.type, evidence: input.evidence, note: input.note, expectedVersion } })).case,
  audit: async (id: string): Promise<AuditRow[]> => (await request<{ events: { seq: number; action: string; at: string; hash: string; actor: { name?: string; role: string } }[] }>(`/cases/${id}/audit`)).events.map((e) => ({ key: String(e.seq), action: e.action, actor: e.actor.name ?? e.actor.role, at: e.at, hash: e.hash })),
  verify: async (id: string): Promise<VerifyResult> => { const r = await request<{ valid: boolean; firstFailingSeq?: number; reason?: string }>(`/cases/${id}/audit/verify`, { method: 'POST', body: {} }); return { valid: r.valid, firstFailingEvent: r.firstFailingSeq, reason: r.reason }; },
  sendCheckin: async (id: string, channel?: 'email' | 'telegram') => request<SendResult>(`/cases/${id}/checkins`, { method: 'POST', body: { channel } }),
  patientLink: async (id: string) => request<{ link: string; telegram: { deepLink: string | null; code: string; note: string } }>(`/cases/${id}/patient-link`, { method: 'POST', body: {} }),
  missedAppointment: async (id: string) => (await request<{ case: SyntheticCase }>(`/cases/${id}/missed-appointment`, { method: 'POST', body: {} })).case,
  decideProposal: async (id: string, decision: 'accept' | 'edit' | 'override', text?: string) => request<{ case: SyntheticCase; patientMessage: PatientMessage }>(`/cases/${id}/stall/proposal`, { method: 'POST', body: { decision, text } }),
  decideSuggestion: async (id: string, decision: 'confirm' | 'ignore') => (await request<{ case: SyntheticCase }>(`/cases/${id}/stall/suggestion`, { method: 'POST', body: { decision } })).case,
  createCase: async (input: NewCaseInput) => { const r = await request<{ case: SyntheticCase; access?: PatientAccess | null }>('/cases', { method: 'POST', body: input }); return Object.assign(r.case, { access: r.access ?? null }) as SyntheticCase & { access: PatientAccess | null }; },
  resultReceived: async (id: string) => (await request<{ case: SyntheticCase }>(`/cases/${id}/result-received`, { method: 'POST', body: {} })).case,
  assignable: async () => (await request<{ users: Assignable[] }>('/users/assignable')).users,
  notifications: async () => request<{ unread: number; notifications: NotificationItem[] }>('/notifications'),
  markRead: async () => request<{ ok: true }>('/notifications/read', { method: 'POST', body: {} }),
  // patients
  patients: async (search?: string) => (await request<{ patients: PatientRow[] }>(`/patients${search ? `?search=${encodeURIComponent(search)}` : ''}`)).patients,
  addPatient: async (input: PatientInput) => await request<{ patient: PatientRow; access: PatientAccess | null }>('/patients', { method: 'POST', body: input }),
  updatePatient: async (id: string, input: Partial<PatientInput>) => (await request<{ patient: PatientRow }>(`/patients/${id}`, { method: 'PATCH', body: input })).patient,
  patientTelegram: async (id: string) => request<{ code: string; deepLink: string | null; note: string }>(`/patients/${id}/telegram-link`, { method: 'POST', body: {} }),
  portalInvite: async (id: string) => request<{ ok: true; portalUrl: string; access: PatientAccess }>(`/patients/${id}/portal-invite`, { method: 'POST', body: {} }),
  // promise, consults, receipt, fixes
  setPromise: async (id: string, text: string, dueInHours: number) => request<{ case: SyntheticCase; patientNotified: boolean }>(`/cases/${id}/promise`, { method: 'POST', body: { text, dueInHours } }),
  keepPromise: async (id: string) => (await request<{ case: SyntheticCase }>(`/cases/${id}/promise/keep`, { method: 'POST', body: {} })).case,
  consults: async (status?: 'open' | 'answered') => (await request<{ consults: ConsultRow[] }>(`/consults${status ? `?status=${status}` : ''}`)).consults,
  caseConsults: async (id: string) => (await request<{ consults: ConsultRow[] }>(`/cases/${id}/consults`)).consults,
  askConsult: async (id: string, question: string, toUserId?: string) => (await request<{ consult: ConsultRow }>(`/cases/${id}/consults`, { method: 'POST', body: { question, toUserId } })).consult,
  answerConsult: async (id: string, answer: string) => (await request<{ consult: ConsultRow }>(`/consults/${id}/answer`, { method: 'POST', body: { answer } })).consult,
  receiptLink: async (id: string) => request<{ code: string; url: string }>(`/cases/${id}/receipt`),
  fixes: async () => (await request<{ fixes: FixRow[] }>('/fixes')).fixes,
  addFix: async (input: { handoffKey: string; autopsyId?: string; title: string; description: string; effectiveFrom: string }) => request<{ id: string }>('/fixes', { method: 'POST', body: input }),
};

const mock = {
  mode: 'mock' as const,
  listCases: async () => mockStore.listCases(),
  getCase: async (id: string) => mockStore.getCase(id),
  queue: async (name: QueueName) => mockStore.listCases().filter(mockQueueFilter(name)),
  createCase: async (input: NewCaseInput): Promise<SyntheticCase> => {
    const name = input.patient?.name?.trim() ?? ''; if (name.length < 2) throw new Error('Enter the patient name (at least 2 characters).');
    const owner = mockOwners.find((o) => o.id === input.ownerId) ?? mockOwners[0];
    const created = buildLabCase(mockStore.nextCaseId(), { name, resultTypeKey: input.resultTypeKey, urgency: input.urgency as SyntheticCase['urgency'] | undefined, language: input.patient?.language as SyntheticCase['language'] | undefined, channel: input.patient?.preferredChannel, consent: input.patient?.consentContact, literacy: input.patient?.literacy, owner, stage: input.stage as Stage | undefined, stageHoursAgo: input.stageHoursAgo, awaitingResult: input.awaitingResult, orderedHoursAgo: input.orderedHoursAgo, resultExpectedInHours: input.resultExpectedInHours, appointmentInHours: input.appointmentInHours }, simNow());
    return mockStore.addCase(created);
  },
  resultReceived: async (id: string): Promise<SyntheticCase> => {
    const rec = mockStore.getCase(id); if (!rec || !rec.pendingResult || rec.pendingResult.receivedAt) throw new Error('This case is not waiting for a result.');
    const now = simNow(); const iso = now.toISOString(); const history = rec.stageHistory.map((e, i) => (i === rec.stageHistory.length - 1 ? { ...e, exitedAt: iso } : e));
    return mockStore.updateCase({ ...rec, engineLog: archiveFired(rec, now), pendingResult: { ...rec.pendingResult, receivedAt: iso }, currentStageStartedAt: iso, stageHistory: [...history, { stage: 'RESULT_ISSUED', enteredAt: iso, owner: rec.owner, reason: 'Result received' }] });
  },
  assign: async (id: string, ownerId: string, _expectedVersion?: number) => { const rec = mockStore.getCase(id); const owner = mockOwners.find((o) => o.id === ownerId); if (!rec || !owner) throw new Error('Case or owner not found.'); return mockStore.updateCase({ ...rec, owner }); },
  transition: async (id: string, input: { to: Stage; reason?: string; skipReason?: string }): Promise<{ case: SyntheticCase; notification?: PatientMessage }> => {
    const rec = mockStore.getCase(id); if (!rec) throw new Error('Case not found.');
    if (rec.pendingResult && !rec.pendingResult.receivedAt) throw new Error('Record that the result has arrived before moving this case forward.');
    const r = transitionCase({ caseRecord: rec, toStage: input.to, actorRole: 'coordinator', actorName: 'Mock user', reason: input.reason ?? input.skipReason });
    if (!r.ok || !r.caseRecord) throw new Error(r.error ?? 'Not allowed.');
    return { case: mockStore.updateCase({ ...r.caseRecord, engineLog: archiveFired(rec, simNow()), appointmentAt: input.to === 'APPOINTMENT_BOOKED' ? new Date(simNow().getTime() + 48 * 3600000).toISOString() : undefined }), notification: undefined };
  },
  closureCheck: async (): Promise<ClosureCheck> => { throw new Error('Mock mode checks evidence in the dialog.'); },
  close: async (id: string, input: CloseInput, _expectedVersion?: number) => {
    const rec = mockStore.getCase(id); if (!rec) throw new Error('Case not found.');
    const evidence: Evidence[] = input.evidence.map((e) => ({ key: e.key, label: e.key.replace(/_/g, ' '), attached: (input.attachedKeys ?? []).includes(e.key) }));
    const r = transitionCase({ caseRecord: rec, toStage: 'CLOSED', actorRole: 'clinician', actorName: 'Clinician', evidence });
    if (!r.ok || !r.caseRecord) throw new Error(r.error ?? 'Not allowed.');
    return mockStore.updateCase({ ...r.caseRecord, engineLog: archiveFired(rec, simNow()), closure: { type: input.type, signedAt: simNow().toISOString(), signedBy: { id: 'own-02', name: 'Clinician' } } });
  },
  audit: async (id: string): Promise<AuditRow[]> => (await mockStore.getAuditChain(id)).map((e) => ({ key: e.id, action: e.action, actor: e.actor, at: e.at, hash: e.hash })),
  verify: async (id: string): Promise<VerifyResult> => verifyAuditChain(await mockStore.getAuditChain(id)),
  tamper: async (id: string) => { mockStore.tamperAudit(id); },
  sendCheckin: async (_id?: string, _channel?: 'email' | 'telegram'): Promise<SendResult> => ({ sent: true, channel: 'mock (nothing sent)', link: `${location.origin}/p/demo-token` }),
  patientLink: async () => ({ link: `${location.origin}/p/demo-token`, telegram: { deepLink: null, code: 'demo', note: 'Mock mode: nothing is sent.' } }),
  missedAppointment: async (id: string) => { const rec = mockStore.getCase(id); if (!rec) throw new Error('Case not found.'); return mockStore.updateCase({ ...rec, stallReason: 'TIME_WORK', stallResponse: 'Awaiting human review' }); },
  decideSuggestion: async (_id: string, _decision: 'confirm' | 'ignore'): Promise<SyntheticCase> => { throw new Error('Model suggestions exist in Real mode only.'); },
  decideProposal: async (id: string, _decision?: 'accept' | 'edit' | 'override', _text?: string): Promise<{ case: SyntheticCase; patientMessage: PatientMessage }> => { const rec = mockStore.getCase(id); if (!rec) throw new Error('Case not found.'); return { case: rec, patientMessage: { sent: false, reason: 'Mock mode sends nothing.' } }; },
  assignable: async (): Promise<Assignable[]> => mockOwners.map((o) => ({ id: o.id, name: o.name, role: o.role })),
  notifications: async () => ({ unread: 2, notifications: [] as NotificationItem[] }),
  markRead: async () => ({ ok: true as const }),
};

export type RealApi = typeof real;
export const realApi = real;
export const mockApi = mock;
/** The one place that decides where data comes from. Pages never touch the mock store or fetch directly. */
export const api = () => (getMode() === 'real' ? real : mock);
