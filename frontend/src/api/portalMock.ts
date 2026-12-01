import { mockStore } from '@/api/mockStore';
import { STAGE_LABELS, type SyntheticCase } from '@/domain/types';
import type { Stage } from '@/config/domain';
import type { PatientProfile, PortalCase, PortalMe, PortalMessage, ProfileInput } from '@/api/portal';

/** Mock-mode patient portal: the same screens as Real mode, answered entirely in the browser from the synthetic cases.
 *  Any email and password work, so reviewers can sign in as the sample patient with one click. Nothing leaves the device. */

export const MOCK_PATIENT = { name: 'Amina K.', firstName: 'Amina', email: 'amina.k@example.org', id: 'mock-patient-amina' };
const MOCK_TOKEN = 'mock-portal-amina';

const STEP: Record<Stage, number> = { RESULT_ISSUED: 0, PATIENT_NOTIFIED: 1, PATIENT_ACKNOWLEDGED: 1, CLINICIAN_REVIEWED: 2, CONFIRMATORY_TESTING: 2, REFERRAL_MADE: 3, REFERRAL_ACCEPTED: 3, APPOINTMENT_BOOKED: 3, APPOINTMENT_ATTENDED: 3, CARE_STARTED: 4, CLOSED: 5 };
const NEXT: Record<Stage, string> = {
  RESULT_ISSUED: 'Your care team is getting ready to contact you about your screening result.',
  PATIENT_NOTIFIED: 'Please confirm that you understood your message. Your care team is waiting to hear from you.',
  PATIENT_ACKNOWLEDGED: 'A clinician will review your screening result.',
  CLINICIAN_REVIEWED: 'Your care team is arranging your next step.',
  CONFIRMATORY_TESTING: 'You may need a confirmation test. Your care team will tell you where and when.',
  REFERRAL_MADE: 'A referral was made for you. We are waiting for the receiving team to accept it.',
  REFERRAL_ACCEPTED: 'Your referral was accepted. An appointment is being arranged.',
  APPOINTMENT_BOOKED: 'Your appointment is booked. Please attend it. If you cannot, tell us and we will help.',
  APPOINTMENT_ATTENDED: 'You attended your appointment. Your care is being started.',
  CARE_STARTED: 'Your care or monitoring has started. A clinician will confirm the follow-up is complete.',
  CLOSED: 'This follow-up is complete. Thank you.',
};
const ROLE: Record<string, string> = { coordinator: 'Care Coordinator', clinician: 'Clinician', patient_navigator: 'Patient Navigator', nurse: 'Nurse', quality_lead: 'Quality Lead', admin: 'Administrator' };

type Consult = PortalCase['consults'][number];
const confidence = new Map<string, number>();
const consults = new Map<string, Consult[]>();
const talked = new Set<string>();
let consent = true;
let profile: PatientProfile = { fullName: 'Amina Khan', dateOfBirth: '1974-03-12', sex: 'female', phone: '+1 555 0142', allergies: [], conditions: [], medications: [], preferredContactTime: 'Evenings', updatedAt: new Date().toISOString() };

const iso = (d: Date) => d.toISOString();
const hoursFromNow = (h: number) => iso(new Date(Date.now() + h * 3_600_000));

/** The sample patient sees up to three of her own cases from the Mock data: two in progress and, when there is one, a finished one. */
function myCases(): SyntheticCase[] {
  const all = mockStore.listCases().filter((c) => c.patientName === MOCK_PATIENT.name);
  const open = all.filter((c) => c.stage !== 'CLOSED').slice(0, 2);
  const done = all.filter((c) => c.stage === 'CLOSED').slice(0, 1);
  return [...open, ...done];
}

function toPortalCase(c: SyntheticCase): PortalCase {
  const own = c.owner ? { name: c.owner.name, role: ROLE[c.owner.role] ?? c.owner.role } : null;
  return {
    id: c.id, patientId: MOCK_PATIENT.id, resultTypeName: c.resultTypeName, stage: c.stage, stageLabel: STAGE_LABELS[c.stage], step: STEP[c.stage], nextStep: NEXT[c.stage],
    closed: c.stage === 'CLOSED', owner: own,
    promise: c.promise ? { text: c.promise.text, dueAt: c.promise.dueAt, status: c.promise.status, madeAt: c.promise.setAt ?? c.createdAt }
      : c.stage === 'CLOSED' ? null : { text: 'A care team member will contact you about your next step.', dueAt: hoursFromNow(24), status: 'open', madeAt: c.currentStageStartedAt },
    confidence: confidence.get(c.id) ?? c.confidence ?? null, updatedAt: c.currentStageStartedAt,
    consults: consults.get(c.id) ?? [],
  };
}

function me(): PortalMe {
  return {
    email: MOCK_PATIENT.email, telegramAvailable: false,
    account: { hasPassword: true, mustChangePassword: false, profileComplete: true, signedInByCode: false, patientId: MOCK_PATIENT.id },
    profile,
    patients: [{ id: MOCK_PATIENT.id, name: MOCK_PATIENT.name, firstName: MOCK_PATIENT.firstName, language: 'English', preferredChannel: 'email', consentContact: consent, telegramLinked: false }],
    cases: myCases().map(toPortalCase),
  };
}

function messages(): PortalMessage[] {
  return myCases().flatMap((c) => [
    { id: `m-${c.id}-1`, channel: 'email' as const, kind: 'notification', subject: 'Your screening follow-up', text: `Hello ${MOCK_PATIENT.firstName}, a screening result recommended a follow-up (${c.resultTypeName}). This is screening information, not a diagnosis. Your care team will help with the next step.`, caseId: c.id, sentAt: c.createdAt, status: 'sent' },
    ...(talked.has(c.id) ? [{ id: `m-${c.id}-2`, channel: 'email' as const, kind: 'reply', subject: 'We will contact you', text: 'A care team member will contact you shortly.', caseId: c.id, sentAt: iso(new Date()), status: 'sent' }] : []),
  ]).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export const mockPortal = {
  token: MOCK_TOKEN,
  me,
  messages,
  consent(contact: boolean) { consent = contact; return { consentContact: consent }; },
  confidence(caseId: string, score: number) { confidence.set(caseId, score); return { score }; },
  talk(caseId: string) { talked.add(caseId); return { ok: true as const }; },
  ask(caseId: string, question: string) {
    const k: Consult = { id: `q-${Date.now()}`, question, status: 'open', dueAt: hoursFromNow(24), createdAt: iso(new Date()) };
    consults.set(caseId, [k, ...(consults.get(caseId) ?? [])]);
    return { id: k.id };
  },
  saveProfile(p: ProfileInput) { const rest: Partial<ProfileInput> = { ...p }; delete rest.language; delete rest.preferredChannel; delete rest.needsSupport; profile = { ...(rest as Omit<PatientProfile, 'updatedAt'>), updatedAt: iso(new Date()) }; return { profile, profileComplete: true }; },
};
