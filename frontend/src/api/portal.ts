import { request } from '@/api/http';
import { getMode, isDemo } from '@/lib/mode';
import { mockPortal } from '@/api/portalMock';

export interface PortalCase {
  id: string; patientId: string; resultTypeName: string; stage: string; stageLabel: string; step: number; nextStep: string; closed: boolean;
  owner: { name: string; role: string } | null; promise: { text: string; dueAt: string; status: 'open' | 'kept' | 'missed'; madeAt: string } | null;
  confidence: number | null; updatedAt: string;
  consults: { id: string; question: string; status: 'open' | 'answered'; answer?: string; answeredAt?: string; dueAt: string; createdAt: string }[];
}
export interface PatientProfile {
  fullName: string; dateOfBirth: string; sex: 'female' | 'male' | 'intersex' | 'prefer_not_to_say'; phone?: string; altPhone?: string;
  address?: { line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; country?: string };
  emergencyContact?: { name?: string; relationship?: string; phone?: string };
  bloodGroup?: string; allergies: string[]; conditions: string[]; medications: string[]; preferredContactTime?: string; accessibilityNeeds?: string; updatedAt: string;
}
export type ProfileInput = Omit<PatientProfile, 'updatedAt'> & { language?: string; preferredChannel?: 'email' | 'telegram'; needsSupport?: boolean };
export interface PortalAccount { hasPassword: boolean; mustChangePassword: boolean; profileComplete: boolean; signedInByCode: boolean; patientId: string | null }
export interface PortalMessage { id: string; channel: 'email' | 'telegram'; kind: string; subject: string | null; text: string; caseId: string | null; sentAt: string; status: string }
export interface PortalMe {
  email: string; telegramAvailable: boolean; account: PortalAccount; profile: PatientProfile | null;
  patients: { id: string; name: string; firstName: string; language: string; preferredChannel: 'email' | 'telegram'; consentContact: boolean; telegramLinked: boolean }[]; cases: PortalCase[];
}

const KEY = 'ew.portal';
export const portalToken = (): string | null => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
export const setPortalToken = (t: string | null) => { try { if (t) sessionStorage.setItem(KEY, t); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } };

const call = <T,>(path: string, body?: unknown, method: 'GET' | 'POST' | 'PUT' = body === undefined ? 'GET' : 'POST') => request<T>(`/portal${path}`, { method, body, auth: false, token: portalToken() ?? undefined });

/** Mock mode answers from the browser (sample patient, synthetic cases). Real mode and the guided tour use the API transport. */
const mocked = () => getMode() === 'mock' && !isDemo();
const later = <T,>(v: T): Promise<T> => new Promise((r) => setTimeout(() => r(v), 250));
const mockSignIn = async () => { setPortalToken(mockPortal.token); return later({ token: mockPortal.token, mustChangePassword: false }); };

export const portal = {
  requestCode: (email: string) => mocked() ? later({ ok: true as const, message: 'Mock mode: use any code.' }) : request<{ ok: true; message: string }>('/portal/auth/request', { method: 'POST', body: { email }, auth: false }),
  verify: async (email: string, code: string) => { if (mocked()) { await mockSignIn(); return; } const r = await request<{ token: string }>('/portal/auth/verify', { method: 'POST', body: { email, code }, auth: false }); setPortalToken(r.token); },
  login: async (email: string, password: string) => { if (mocked()) return mockSignIn(); const r = await request<{ token: string; mustChangePassword: boolean }>('/portal/auth/login', { method: 'POST', body: { email, password }, auth: false }); setPortalToken(r.token); return r; },
  resetPassword: async (email: string, code: string, newPassword: string) => { if (mocked()) { await mockSignIn(); return; } const r = await request<{ token: string }>('/portal/auth/reset', { method: 'POST', body: { email, code, newPassword }, auth: false }); setPortalToken(r.token); },
  changePassword: async (newPassword: string, currentPassword?: string) => { if (mocked()) { await later(null); return; } const r = await call<{ token: string }>('/auth/change-password', { newPassword, currentPassword }); setPortalToken(r.token); },
  saveProfile: (p: ProfileInput) => mocked() ? later(mockPortal.saveProfile(p)) : call<{ profile: PatientProfile; profileComplete: boolean }>('/profile', p, 'PUT'),
  messages: () => mocked() ? later({ messages: mockPortal.messages() }) : call<{ messages: PortalMessage[] }>('/messages'),
  me: () => mocked() ? Promise.resolve(mockPortal.me()) : call<PortalMe>('/me'),
  consent: (patientId: string, contact: boolean) => mocked() ? Promise.resolve(mockPortal.consent(contact)) : call<{ consentContact: boolean }>('/consent', { patientId, contact }),
  telegramLink: (patientId: string) => mocked() ? Promise.resolve({ code: 'MOCK42', deepLink: null }) : call<{ code: string; deepLink: string | null }>('/telegram-link', { patientId }),
  talk: (caseId: string) => mocked() ? later(mockPortal.talk(caseId)) : call<{ ok: true }>(`/cases/${caseId}/talk`, {}),
  confidence: (caseId: string, score: number) => mocked() ? Promise.resolve(mockPortal.confidence(caseId, score)) : call<{ score: number }>(`/cases/${caseId}/confidence`, { score }),
  ask: (caseId: string, question: string) => mocked() ? later(mockPortal.ask(caseId, question)) : call<{ id: string }>(`/cases/${caseId}/consults`, { question }),
  signOut: () => setPortalToken(null),
};
