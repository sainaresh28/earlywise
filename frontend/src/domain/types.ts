import type { Stage, StallReasonKey, Urgency } from '@/config/domain';

export type AssignRole = 'coordinator' | 'patient_navigator' | 'nurse' | 'clinician';
export type ActorRole = AssignRole | 'system' | 'quality_lead' | 'administrator';
export type Language = 'English' | 'Arabic' | 'Spanish' | 'Mandarin' | 'French';
export type SlaStatus = 'ok' | 'warning' | 'breached';

export interface Owner { id: string; name: string; role: AssignRole; initials: string; }
export interface Evidence { key: string; label: string; attached: boolean; }
export interface StageEvent { stage: Stage; enteredAt: string; exitedAt?: string; owner?: Owner; reason?: string; latencyMs?: number; rejectionReason?: string; skipReason?: string; }
export interface AuditEvent { id: string; actor: string; action: string; at: string; metadata: Record<string, string>; previousHash: string; hash: string; }
export interface MlSuggestion { checkinId: string; category: string; confidence: number; topK: { category: string; p: number }[]; abstain: boolean; detectedLanguage: string; modelVersion: string; status: 'pending' | 'confirmed' | 'ignored'; at: string }
export interface Attention { probability: number; rank: number; drivers: { feature: string; contribution: number }[]; computedAt: string }
export interface ServerStall { mlSuggestion?: MlSuggestion; staffReason?: string; detectedAt: string; trigger: string; reason?: string; reasonText?: string; attempts: number; resolved: boolean; proposal?: { key: string; assignTo: string; humanReviewRequired: boolean; status: 'proposed'|'accepted'|'edited'|'overridden'; text?: string } }
/** One reminder the server has actually processed for a case (Real mode). */
export interface ReminderLogEntry { key: string; rule: string; at: string; audience: string; channel: string | null; title: string; sent: boolean; reason: string | null }
export interface PendingResult { orderedAt: string; expectedAt: string; receivedAt?: string }
export type EngineAudience = 'patient' | 'staff' | 'supervisor' | 'clinician';
export type EngineKind = 'clock' | 'delay' | 'reminder' | 'escalation' | 'stall' | 'closure';
export interface EngineEvent { key: string; at: string; kind: EngineKind; audience: EngineAudience; channel?: 'email' | 'telegram' | 'call' | 'dashboard'; title: string; detail: string; fired?: boolean; stage?: Stage }
export interface SyntheticCase { pendingResult?: PendingResult | null; appointmentAt?: string | null; engineLog?: EngineEvent[]; reminders?: ReminderLogEntry[]; lab?: boolean; attention?: Attention | null; promise?: { text: string; dueAt: string; status: 'open' | 'kept' | 'missed'; setAt?: string } | null; confidence?: number | null; version?: number; serverSla?: SlaResult; stall?: ServerStall | null; stallOpen?: boolean; rejected?: boolean; teachBackPassed?: boolean; consentContact?: boolean; contactRoutes?: { email: boolean; telegram: boolean; preferred?: string }; closure?: { type: string; signedAt: string; signedBy: { id: string; name: string } } | null; escalation?: { id: string; reason: string; respondBy: string; status: string }; id: string; patientName: string; resultTypeKey: string; resultTypeName: string; urgency: Urgency; stage: Stage; owner?: Owner; language: Language; literacy: 'standard' | 'needs_support'; createdAt: string; currentStageStartedAt: string; stageHistory: StageEvent[]; stallReason?: StallReasonKey; stallResponse?: string; escalationLevel: 0 | 1 | 2; escalations: number[]; evidence: Evidence[]; auditEvents?: AuditEvent[]; }
export interface TransitionInput { caseRecord: SyntheticCase; toStage: Stage; actorRole: ActorRole; actorName: string; reason?: string; evidence?: Evidence[]; }
export interface TransitionResult { ok: boolean; caseRecord?: SyntheticCase; error?: string; event?: StageEvent; }
export interface SlaResult { status: SlaStatus; elapsedHours: number; limitHours: number; percent: number; escalationLevel: 0 | 1 | 2; shouldCreateHumanEscalation: boolean; }
export interface VerifyResult { valid: boolean; firstFailingEvent?: number; reason?: string; }
export interface QueueItem { label: string; count: number; filter: (item: SyntheticCase, sla: SlaResult) => boolean; }

export const STAGES: Stage[] = ['RESULT_ISSUED','PATIENT_NOTIFIED','PATIENT_ACKNOWLEDGED','CLINICIAN_REVIEWED','CONFIRMATORY_TESTING','REFERRAL_MADE','REFERRAL_ACCEPTED','APPOINTMENT_BOOKED','APPOINTMENT_ATTENDED','CARE_STARTED','CLOSED'];
export const STAGE_LABELS: Record<Stage, string> = { RESULT_ISSUED:'Result issued', PATIENT_NOTIFIED:'Patient notified', PATIENT_ACKNOWLEDGED:'Patient acknowledged', CLINICIAN_REVIEWED:'Clinician reviewed', CONFIRMATORY_TESTING:'Confirmatory testing', REFERRAL_MADE:'Referral made', REFERRAL_ACCEPTED:'Referral accepted', APPOINTMENT_BOOKED:'Appointment booked', APPOINTMENT_ATTENDED:'Appointment attended', CARE_STARTED:'Care started', CLOSED:'Closed' };
