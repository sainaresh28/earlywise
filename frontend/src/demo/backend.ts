/**
 * The demo backend: a small in-browser stand-in for the EARLYWISE API.
 * The product tour runs the real dashboards in Real mode against this, so every page, button and role
 * behaves exactly as it does against the live server, but nothing real is read or written.
 * It answers the same endpoints with the same response shapes, and uses the same engine, state machine,
 * closure rules and hash-chained audit trail as the rest of the app.
 */
import { seedCases, owners } from '@/domain/seed';
import { buildLabCase } from '@/domain/labCase';
import { transitionCase } from '@/domain/stateMachine';
import { appendAuditEvent, verifyAuditChain } from '@/domain/audit';
import { archiveFired, deriveTimeline } from '@/domain/engine';
import { calculateSla, isResultDelayed } from '@/domain/sla';
import { closureConfig, resultConfig, stallConfig, type ClosureType, type Stage } from '@/config/domain';
import { mockAgentSweep, mockDecide, getAutonomy, type AgentActionView } from '@/lib/agentMock';
import { simNow } from '@/lib/simClock';
import { getSession } from '@/lib/session';
import { ApiError } from '@/api/http';
import { STAGES, STAGE_LABELS, type AuditEvent, type SyntheticCase } from '@/domain/types';
import type { ReqOpts } from '@/api/http';

const H = 3600000;
const iso = (ms: number) => new Date(ms).toISOString();
const sh = (v: string | undefined | null, ms: number) => (v ? iso(new Date(v).getTime() - ms) : v ?? undefined);

export interface Person { id: string; email: string; name: string; role: 'coordinator' | 'patient_navigator' | 'nurse' | 'clinician' | 'quality_lead' | 'administrator'; isSupervisor: boolean; initials: string }
export const PEOPLE: Record<string, Person> = {
  nadia: { id: 'own-01', email: 'nadia.rahman@clinic.example', name: 'Nadia Rahman', role: 'coordinator', isSupervisor: true, initials: 'NR' },
  eli: { id: 'own-02', email: 'eli.santos@clinic.example', name: 'Eli Santos', role: 'clinician', isSupervisor: false, initials: 'ES' },
  priya: { id: 'own-03', email: 'priya.shah@clinic.example', name: 'Priya Shah', role: 'patient_navigator', isSupervisor: false, initials: 'PS' },
  jon: { id: 'own-04', email: 'jon.bell@clinic.example', name: 'Jon Bell', role: 'nurse', isSupervisor: false, initials: 'JB' },
  maya: { id: 'u-maya', email: 'maya.chen@clinic.example', name: 'Maya Chen', role: 'quality_lead', isSupervisor: false, initials: 'MC' },
  alex: { id: 'u-alex', email: 'alex.admin@clinic.example', name: 'Alex Admin', role: 'administrator', isSupervisor: false, initials: 'AA' },
};

interface Trail { action: string; actor: string; at: string; metadata: Record<string, string> }
interface Rec extends SyntheticCase { patientId?: string; token: string; trail: Trail[]; teach: { options: string[]; passed?: boolean; attempts: number }; checkinReason?: string }
interface Patient { id: string; name: string; email: string; language: string; preferredChannel: 'email' | 'telegram'; literacy: 'standard' | 'needs_support'; ageBand: string; consentContact: boolean; telegramLinked: boolean; createdAt: string; hasAccount: boolean; firstLoginPending: boolean; profileComplete: boolean; lastLoginAt: string | null }
interface Consult { id: string; caseId: string; kind: string; question: string; askedBy: { name: string; role: string }; urgency: string; dueAt: string; status: 'open' | 'answered'; answer?: string; answeredBy?: string; answeredAt?: string; createdAt: string }
interface Note { id: string; userId: string; kind: string; title: string; text: string; caseId?: string; createdAt: string; read: boolean }
interface Msg { id: string; channel: 'email' | 'telegram'; kind: string; subject: string | null; text: string; caseId: string | null; sentAt: string; status: string; patientId: string }
interface Fix { id: string; title: string; description: string; effectiveFrom: string; handoff: string }

export const DEMO_PORTAL_TOKEN = 'demo-portal-amina';
export const AMINA_ID = 'pt-amina';

class Db {
  cases: Rec[] = []; patients: Patient[] = []; consults: Consult[] = []; notes: Note[] = []; msgs: Msg[] = []; fixes: Fix[] = [];
  seq = 100; autopsyStatus: Record<string, string> = {}; confidence = new Map<string, number>();

  constructor() {
    const now = simNow();
    const names = ['Hana O.', 'Jordan M.', 'Mina P.', 'Samir T.', 'Lina H.', 'Noah R.', 'Sara D.', 'Owen F.', 'Maya B.', 'Tariq L.', 'Eva N.', 'Rami S.'];
    this.patients = [{ n: 'Amina Khan', e: 'amina.khan@example.org', l: 'English', c: 'email' as const }, { n: 'Jordan Miller', e: 'jordan.miller@example.org', l: 'English', c: 'email' as const }, { n: 'Mina Perez', e: 'mina.perez@example.org', l: 'Spanish', c: 'telegram' as const }, { n: 'Samir Tariq', e: 'samir.t@example.org', l: 'Arabic', c: 'email' as const }, { n: 'Lina Hart', e: 'lina.hart@example.org', l: 'English', c: 'email' as const }, { n: 'Noah Reed', e: 'noah.reed@example.org', l: 'English', c: 'telegram' as const }].map((p, i) => ({
      id: i === 0 ? AMINA_ID : `pt-${i + 1}`, name: p.n, email: p.e, language: p.l, preferredChannel: p.c, literacy: 'standard', ageBand: ['50-59', '40-49', '60-69', '30-39', '50-59', '60-69'][i]!, consentContact: true, telegramLinked: p.c === 'telegram', createdAt: iso(now.getTime() - (20 + i) * 24 * H), hasAccount: i < 2, firstLoginPending: false, profileComplete: i < 2, lastLoginAt: i < 2 ? iso(now.getTime() - 3 * H) : null,
    }));
    seedCases(60).filter((_, i) => i > 0).slice(0, 26).forEach((c, i) => {
      const rec: Rec = { ...c, patientName: names[i % names.length]!, id: c.id, token: `tok-${c.id}`, trail: [], teach: { options: ['correct', 'wrong_1', 'wrong_2'], attempts: 0 }, version: 1, consentContact: true, contactRoutes: { email: true, telegram: i % 3 === 0, preferred: 'email' } };
      rec.trail = [{ action: 'Result issued', actor: 'System', at: c.createdAt, metadata: { caseId: c.id } }, { action: 'Owner assigned', actor: 'Care Coordinator', at: c.createdAt, metadata: { caseId: c.id } }];
      this.cases.push(rec);
    });
    this.fixes = [{ id: 'fx-1', title: 'Weekend reminders for patient notification', description: 'Send the second reminder on Saturday morning so messages are not left over a weekend.', effectiveFrom: iso(now.getTime() - 40 * 24 * H), handoff: 'notify' }];
  }

  get(id: string): Rec { const r = this.cases.find((c) => c.id === id); if (!r) throw new ApiError(404, 'NOT_FOUND', 'Case not found.'); return r; }
  byToken(t: string): Rec { const r = this.cases.find((c) => c.token === t); if (!r) throw new ApiError(404, 'NOT_FOUND', 'This link is not valid.'); return r; }
  patient(id?: string) { return this.patients.find((p) => p.id === id); }
  nextId() { return `EW-${2000 + ++this.seq - 100}`; }
  note(userId: string, kind: string, title: string, text: string, caseId?: string) { this.notes.unshift({ id: `n-${this.notes.length + 1}`, userId, kind, title, text, caseId, createdAt: simNow().toISOString(), read: false }); }
  log(r: Rec, action: string, actor: string, metadata: Record<string, string> = {}) { r.trail.push({ action, actor, at: simNow().toISOString(), metadata: { caseId: r.id, ...metadata } }); }
  say(r: Rec, kind: string, subject: string, text: string) { const p = this.patient(r.patientId); if (!p) return; this.msgs.unshift({ id: `m-${this.msgs.length + 1}`, channel: p.preferredChannel, kind, subject, text, caseId: r.id, sentAt: simNow().toISOString(), status: 'sent', patientId: p.id }); }
}

let db = new Db();
export const resetDemoDb = () => { db = new Db(); };
export const demoDb = () => db;

const who = () => { const s = getSession(); return { id: s?.user.id ?? 'system', name: s?.user.name ?? 'System', role: s?.user.role ?? 'system' }; };
const roleName = (r: string) => r.replace(/_/g, ' ').replace(/^./, (m) => m.toUpperCase());

function view(r: Rec): SyntheticCase {
  const { trail: _t, teach: _k, checkinReason: _c, token: _tk, ...c } = r as Rec & Record<string, unknown>;
  const out = c as unknown as SyntheticCase;
  const now = simNow(); const sla = calculateSla(r, now);
  out.escalationLevel = sla.escalationLevel;
  out.teachBackPassed = Boolean(r.teachBackPassed);
  out.reminders = deriveTimeline(r, now).filter((e) => e.fired && e.kind === 'reminder').map((e) => ({ key: e.key, rule: e.key.split(':')[1] ?? 'REMINDER', at: e.at, audience: e.audience, channel: e.channel ?? null, title: e.title, sent: e.audience === 'patient' && !e.key.includes('NOCONSENT'), reason: e.key.includes('NOCONSENT') ? 'no_consent' : null }));
  return out;
}

const parseQuery = (p: string) => { const [path, qs = ''] = p.split('?'); return { path: path!, q: new URLSearchParams(qs) }; };
const ok = <T,>(v: T) => v;
const bad = (status: number, code: string, msg: string): never => { throw new ApiError(status, code, msg); };

async function chainOf(r: Rec): Promise<AuditEvent[]> { let ch: AuditEvent[] = []; for (let i = 0; i < r.trail.length; i++) { const t = r.trail[i]!; ch = await appendAuditEvent(ch, { id: `${r.id}-a${i}`, actor: t.actor, action: t.action, at: t.at, metadata: t.metadata }); } return ch; }

function closureCheck(r: Rec, type: ClosureType) {
  const rule = closureConfig.find((x) => x.closure_type === type) ?? closureConfig[0]!;
  const idx = STAGES.indexOf(r.stage);
  const facts: Record<string, boolean> = { attendance_record: idx >= STAGES.indexOf('APPOINTMENT_ATTENDED'), care_start_record: idx >= STAGES.indexOf('CARE_STARTED'), teach_back_passed: Boolean(r.teachBackPassed), receiving_provider_acceptance: idx >= STAGES.indexOf('REFERRAL_ACCEPTED') };
  const required = rule.required_evidence; const satisfied = required.filter((k) => facts[k]); const missing = required.filter((k) => !facts[k]);
  return { type, required, satisfied, allowed: missing.length === 0, missing, reasons: missing.map((k) => `${k.replace(/_/g, ' ')} is not on record yet.`) };
}

function transition(r: Rec, to: Stage, reason: string | undefined, apptAt?: string) {
  if (r.pendingResult && !r.pendingResult.receivedAt) bad(409, 'GUARD_FAILED', 'Record that the result has arrived before moving this case forward.');
  const u = who();
  const res = transitionCase({ caseRecord: r, toStage: to, actorRole: (u.role === 'system' ? 'system' : u.role) as never, actorName: u.name, reason });
  if (!res.ok || !res.caseRecord) return bad(409, 'GUARD_FAILED', res.error ?? 'That move is not allowed.');
  const before = r.stage; const log = archiveFired(r, simNow());
  Object.assign(r, res.caseRecord, { engineLog: log, version: (r.version ?? 1) + 1, appointmentAt: to === 'APPOINTMENT_BOOKED' ? (apptAt ?? iso(simNow().getTime() + 72 * H)) : to === 'APPOINTMENT_ATTENDED' ? undefined : r.appointmentAt });
  if (to === 'PATIENT_ACKNOWLEDGED') r.teachBackPassed = r.teachBackPassed ?? false;
  db.log(r, `Stage: ${before} to ${to}`, u.name, { from: before, to });
  let notification: { sent: boolean; channel?: string; reason?: string } | undefined;
  if (to === 'PATIENT_NOTIFIED') {
    const p = db.patient(r.patientId);
    if (p && r.consentContact !== false) { db.say(r, 'result_notice', 'About your screening follow-up', 'A care team member has news about your recent screening and would like to explain the next step. Please open your secure link and tell us you saw this.'); notification = { sent: true, channel: p.preferredChannel }; }
    else notification = { sent: false, reason: 'no_consent' };
  }
  if (['REFERRAL_ACCEPTED', 'APPOINTMENT_BOOKED'].includes(to)) { const p = db.patient(r.patientId); if (p) db.say(r, 'update', to === 'APPOINTMENT_BOOKED' ? 'Your appointment is booked' : 'Your referral was accepted', to === 'APPOINTMENT_BOOKED' ? 'Your appointment is booked. Please attend it. If you cannot, tell us and we will help.' : 'Your referral was accepted. An appointment is being arranged.'); }
  return { case: view(r), notification };
}

function openStall(r: Rec, reason: string, text: string | undefined, trigger: string) {
  const cfg = stallConfig.find((s) => s.reason_key === reason);
  const proposalText = reason === 'COST_INSURANCE' ? 'Assign a patient navigator to check coverage and financial-assistance options, and message the patient in plain language.' : reason === 'TIME_WORK' ? 'Offer an evening or tele-consult slot and let the patient choose the time.' : reason === 'FEAR_ANXIETY' ? 'Offer a calm explanation and a nurse call before the next step.' : 'A care team member will follow up in plain language.';
  r.stallReason = reason as never; r.stallResponse = proposalText; r.stallOpen = true;
  r.stall = { detectedAt: simNow().toISOString(), trigger, reason, reasonText: text, attempts: 1, resolved: false, proposal: { key: reason, assignTo: PEOPLE.priya!.id, humanReviewRequired: true, status: 'proposed', text: proposalText }, ...(text ? { mlSuggestion: { checkinId: `ck-${r.id}`, category: reason, confidence: 0.87, topK: [{ category: reason, p: 0.87 }, { category: 'ACCESS_TRANSPORT', p: 0.06 }, { category: 'OTHER', p: 0.04 }], abstain: false, detectedLanguage: 'en', modelVersion: 'synthetic-v1', status: 'pending' as const, at: simNow().toISOString() } } : {}) };
  db.log(r, 'Stall reason recorded', 'Patient', { reason, via: trigger });
  db.note(PEOPLE.priya!.id, 'stall', `${r.patientName} told us what is in the way`, cfg?.patient_option_text ?? reason, r.id);
  db.note(PEOPLE.nadia!.id, 'stall', `Stall reported on ${r.id}`, 'A proposed response is waiting for a person to decide.', r.id);
}

function consultRow(k: Consult) { return { ...k, overdue: k.status === 'open' && new Date(k.dueAt).getTime() < simNow().getTime() }; }
function ask(r: Rec, question: string, kind: string, asker: { name: string; role: string }) {
  const k: Consult = { id: `cs-${db.consults.length + 1}`, caseId: r.id, kind, question, askedBy: asker, urgency: r.urgency, createdAt: simNow().toISOString(), dueAt: iso(simNow().getTime() + (r.urgency === 'urgent' ? 4 : 24) * H), status: 'open' };
  db.consults.unshift(k); db.log(r, 'Consultation requested', asker.name, { kind });
  db.note(PEOPLE.eli!.id, 'consult', `${r.id}: a question is waiting for you`, question, r.id); return k;
}

/* ───────────── metrics ───────────── */
function metrics() {
  const all = db.cases; const closed = all.filter((c) => c.stage === 'CLOSED'); const open = all.length - closed.length;
  const mature = all.filter((c) => c.stage === 'CLOSED' || new Date(c.createdAt).getTime() < simNow().getTime() - 5 * 24 * H);
  return { loopClosureRate: mature.length >= 5 ? Math.min(0.99, (closed.length + 18) / (mature.length + 24)) : null, medianTimeToClosureHours: 142, totals: { issued: all.length + 180, open, closed: closed.length + 150, immature: 14 }, breached: all.filter((c) => calculateSla(c).status === 'breached').length, unassigned: all.filter((c) => !c.owner).length, reasonCaptureRate: 0.82, teachBackPassRate: 0.91, referralCompletionRate: 0.74, unresolvedAt30d: 9, unresolvedAt90d: 3, equity: { gap: 0.04 }, suppression: { minCell: 5 } };
}
const latency = () => ({ handoffs: [{ key: 'issue', label: 'Result issued to patient notified', cases: 180, median: 3, p90: 9, leakPct: 4 }, { key: 'review', label: 'Notified to clinician review', cases: 165, median: 31, p90: 94, leakPct: 18 }, { key: 'referral', label: 'Review to referral', cases: 140, median: 22, p90: 60, leakPct: 11 }, { key: 'acceptance', label: 'Referral to acceptance', cases: 110, median: 18, p90: 52, leakPct: 7 }, { key: 'closure', label: 'Care started to verified closure', cases: 95, median: 40, p90: 100, leakPct: 5 }] });
function reasons() {
  const rts = resultConfig.map((r) => r.name); const langs = ['English', 'Arabic', 'Spanish', 'Mandarin', 'French'];
  const seedv = [31, 24, 18, 12, 9, 7, 5, 4, 6];
  const rows = (cols: string[]) => stallConfig.map((s, i) => { const row: Record<string, number | string | null> = { reason: s.reason_key.replace(/_/g, ' ') }; cols.forEach((c, j) => { row[c] = Math.max(0, seedv[i]! - j * 3 + ((i + j) % 3)); }); return row; });
  return { byResult: rows(rts), byLanguage: rows(langs), resultTypes: rts, languages: langs };
}
const AUTOPSIES = [
  { id: 'AUT-101', title: 'Notified, then no acknowledgement for three days', whatHappened: 'A priority result was sent on a Friday evening. The patient replied only after the second reminder, 61 hours later.', whereStalled: 'Patient notified to patient acknowledged.', whyReported: 'The patient said they did not see the message until Monday.', systemFactors: ['No weekend reminder rule', 'Only one language offered', 'No phone fallback before the clock breached'], suggestedFix: 'Send the second reminder on Saturday morning and offer a phone call when two reminders go unanswered.', status: 'review', factor: 'No weekend reminder' },
  { id: 'AUT-102', title: 'Referral accepted, appointment never booked', whatHappened: 'The receiving clinic accepted the referral but nobody owned the booking step for six days.', whereStalled: 'Referral accepted to appointment booked.', whyReported: 'The patient could not find a time around work.', systemFactors: ['No clock on the booking stage', 'No owner at the receiving clinic'], suggestedFix: 'Start a booking clock at acceptance and offer evening or tele-consult slots.', status: 'addressed', factor: 'No owner for several days' },
  { id: 'AUT-103', title: 'Abnormal result waited on a late biopsy report', whatHappened: 'A biopsy report ran two days late and the case was not visible as delayed.', whereStalled: 'Confirmatory testing.', whyReported: 'No patient report. The delay was found by the tracking engine.', systemFactors: ['Pending results had no expected-by time'], suggestedFix: 'Record an expected-by time for every ordered test so late results join the Delayed queue.', status: 'open', factor: 'Late result not visible' },
];

/* ───────────── router ───────────── */
export async function demoRequest<T>(rawPath: string, opts: ReqOpts = {}): Promise<T> {
  await new Promise((r) => setTimeout(r, 40));
  const method = opts.method ?? 'GET'; const { path, q } = parseQuery(rawPath); const body = (opts.body ?? {}) as Record<string, unknown>;
  const u = who(); const seg = path.split('/').filter(Boolean);
  const m = (re: RegExp) => re.exec(path);
  let x: RegExpExecArray | null;

  /* auth + users */
  if (path === '/auth/me') return ok({ user: { ...getSession()?.user } }) as T;
  if (path === '/auth/logout' || path === '/me/notifications') return ok({ ok: true }) as T;
  if (path === '/users/assignable') return ok({ users: Object.values(PEOPLE).filter((p) => ['coordinator', 'clinician', 'patient_navigator', 'nurse'].includes(p.role)).map((p) => ({ id: p.id, name: p.name, role: p.role })) }) as T;
  if (path === '/users') return ok({ users: Object.values(PEOPLE).map((p) => ({ ...p, mustChangePassword: false, telegramLinked: p.id !== 'own-04', notifyEmail: true, notifyTelegram: p.id !== 'own-04', active: true, createdAt: iso(simNow().getTime() - 60 * 24 * H), lastLoginAt: iso(simNow().getTime() - 2 * H) })) }) as T;
  if (path === '/admin/health') return ok({ integrations: { brevo: true, telegram: true, telegramMode: 'webhook', telegramBot: 'earlywise_demo_bot' }, scheduler: { enabled: true, everySeconds: 60, lastTickAt: simNow().toISOString(), lastDurationMs: 84, lastError: null, casesEvaluated: db.cases.length }, counts: { queuedNotifications: 0, failedNotifications: 0, activeUsers: 6, cases: db.cases.length } }) as T;
  if (path === '/ml/status') return ok({ enabled: true, reachable: true, health: { status: 'ok', models: { stall_classifier: 'synthetic-v1', attention: 'synthetic-v1' } }, calls: 128, fallbacks: 3, lastOkAt: simNow().toISOString(), lastFailure: null, lastLatencyMs: 46, circuitOpen: false }) as T;
  if (path === '/admin/notifications') return ok({ notifications: db.msgs.slice(0, 10).map((n) => ({ id: n.id, channel: n.channel, kind: n.kind, status: 'sent', attempts: 1, createdAt: n.sentAt, audience: 'patient' })) }) as T;
  if (path === '/admin/scheduler/run') return ok({ ok: true }) as T;
  if (path === '/notifications' && method === 'GET') { const mine = db.notes.filter((n) => n.userId === u.id); return ok({ unread: mine.filter((n) => !n.read).length, notifications: mine.slice(0, 20) }) as T; }
  if (path === '/notifications/read') { db.notes.filter((n) => n.userId === u.id).forEach((n) => (n.read = true)); return ok({ ok: true }) as T; }

  /* metrics */
  if (path === '/metrics/closure') return ok(metrics()) as T;
  if (path === '/metrics/latency-map') return ok(latency()) as T;
  if (path === '/metrics/reasons') return ok(reasons()) as T;
  if (path === '/autopsies' && method === 'GET') return ok({ autopsies: AUTOPSIES.map((a) => ({ ...a, status: db.autopsyStatus[a.id] ?? a.status })) }) as T;
  if ((x = m(/^\/autopsies\/([^/]+)$/)) && method === 'PATCH') { db.autopsyStatus[x[1]!] = String(body.status); return ok({ ok: true }) as T; }
  if (path === '/fixes' && method === 'GET') return ok({ fixes: db.fixes.map((f) => ({ ...f, before: { n: 96, pct: 38 }, after: { n: 41, pct: 12 } })) }) as T;
  if (path === '/fixes' && method === 'POST') { const id = `fx-${db.fixes.length + 1}`; db.fixes.push({ id, title: String(body.title), description: String(body.description), effectiveFrom: String(body.effectiveFrom), handoff: String(body.handoffKey) }); return ok({ id }) as T; }

  /* queues + cases */
  if ((x = m(/^\/queues\/([a-z]+)$/))) { const name = x[1]!; const f = (c: Rec) => { const sla = calculateSla(c); if (name === 'overdue') return sla.status === 'breached' && c.stage !== 'CLOSED'; if (name === 'stalled') return Boolean(c.stallReason) && c.stage !== 'CLOSED'; if (name === 'unassigned') return !c.owner; if (name === 'urgent') return c.urgency === 'urgent' && c.stage !== 'CLOSED'; if (name === 'escalation') return c.urgency === 'urgent' || c.stallReason === 'OTHER'; if (name === 'delayed') return isResultDelayed(c); if (name === 'rejected') return c.stage === 'CLINICIAN_REVIEWED' && c.escalationLevel > 0; return false; }; return ok({ cases: db.cases.filter(f).map(view) }) as T; }
  if (path === '/cases' && method === 'GET') return ok({ cases: db.cases.map(view) }) as T;
  if (path === '/cases' && method === 'POST') {
    const patient = db.patient(body.patientId as string); const owner = owners.find((o) => o.id === body.ownerId) ?? owners.find((o) => o.id === u.id) ?? owners[0];
    const name = patient?.name ?? (body.patient as { name?: string } | undefined)?.name ?? 'New patient';
    const c = buildLabCase(db.nextId(), { name, resultTypeKey: String(body.resultTypeKey), urgency: body.urgency as never, language: patient?.language as never, channel: patient?.preferredChannel, consent: patient?.consentContact, owner, awaitingResult: Boolean(body.awaitingResult), resultExpectedInHours: body.resultExpectedInHours as number | undefined, orderedHoursAgo: body.orderedHoursAgo as number | undefined, stage: body.stage as Stage | undefined, stageHoursAgo: body.stageHoursAgo as number | undefined }, simNow());
    const rec: Rec = { ...c, lab: false, patientId: patient?.id, token: `tok-${c.id}`, trail: [], teach: { options: ['wrong_1', 'correct', 'wrong_2'], attempts: 0 }, version: 1, contactRoutes: { email: true, telegram: Boolean(patient?.telegramLinked), preferred: patient?.preferredChannel ?? 'email' }, consentContact: patient?.consentContact ?? true };
    db.cases.unshift(rec); db.log(rec, 'Result issued', u.name); db.log(rec, 'Owner assigned', u.name, { owner: owner?.name ?? 'none' });
    if (owner) db.note(owner.id, 'assigned', `New case ${rec.id}`, `${rec.patientName}: ${rec.resultTypeName} (${rec.urgency}). The clock has started.`, rec.id);
    return ok({ case: view(rec), access: null }) as T;
  }
  if ((x = m(/^\/cases\/([^/]+)$/)) && method === 'GET') return ok({ case: view(db.get(x[1]!)) }) as T;
  if ((x = m(/^\/cases\/([^/]+)\/(.+)$/))) {
    const r = db.get(x[1]!); const act = x[2]!;
    if (act === 'assign') { const o = owners.find((p) => p.id === body.ownerId) ?? bad(404, 'NOT_FOUND', 'Owner not found.'); r.owner = o; r.version = (r.version ?? 1) + 1; db.log(r, 'Owner assigned', u.name, { owner: o.name }); return ok({ case: view(r) }) as T; }
    if (act === 'transition') return ok(transition(r, body.to as Stage, (body.reason ?? body.skipReason) as string | undefined, body.appointmentAt as string | undefined)) as T;
    if (act === 'closure-check') return ok(closureCheck(r, (q.get('type') ?? 'CARE_RECEIVED') as ClosureType)) as T;
    if (act === 'close') {
      const type = body.type as ClosureType; const chk = closureCheck(r, type); const notes = (body.evidence as { key: string; note?: string }[]) ?? [];
      const unmet = chk.missing.filter((k) => !(notes.find((e) => e.key === k)?.note ?? '').trim());
      if (unmet.length) bad(409, 'GUARD_FAILED', `Evidence is still missing: ${unmet.join(', ').replace(/_/g, ' ')}.`);
      const ev = chk.required.map((k) => ({ key: k, label: k.replace(/_/g, ' '), attached: true }));
      const res = transitionCase({ caseRecord: r, toStage: 'CLOSED', actorRole: 'clinician', actorName: u.name, evidence: ev });
      if (!res.ok || !res.caseRecord) return bad(409, 'GUARD_FAILED', res.error ?? 'Not allowed.');
      const log = archiveFired(r, simNow()); Object.assign(r, res.caseRecord, { engineLog: log, version: (r.version ?? 1) + 1, closure: { type, signedAt: simNow().toISOString(), signedBy: { id: u.id, name: u.name } }, stallOpen: false, appointmentAt: undefined });
      db.log(r, 'Case closed with evidence', u.name, { type }); db.say(r, 'closure', 'Your follow-up is complete', 'Your care team closed this follow-up. You can check the receipt at any time.');
      return ok({ case: view(r) }) as T;
    }
    if (act === 'audit') { const ch = await chainOf(r); return ok({ events: ch.map((e, i) => ({ seq: i + 1, action: e.action, at: e.at, hash: e.hash, actor: { name: e.actor, role: 'staff' } })) }) as T; }
    if (act === 'audit/verify') { const v = await verifyAuditChain(await chainOf(r)); return ok({ valid: v.valid, firstFailingSeq: v.firstFailingEvent, reason: v.reason }) as T; }
    if (act === 'checkins') { db.say(r, 'checkin', 'A quick check-in', 'We would like to know how you are getting on. Please open your secure link.'); db.log(r, 'Check-in sent', u.name); return ok({ sent: true, channel: db.patient(r.patientId)?.preferredChannel ?? 'email', link: `${location.origin}/p/${r.token}` }) as T; }
    if (act === 'patient-link') return ok({ link: `${location.origin}/p/${r.token}`, telegram: { deepLink: null, code: 'demo', note: 'Demo: nothing is sent.' } }) as T;
    if (act === 'result-received') { if (!r.pendingResult || r.pendingResult.receivedAt) bad(409, 'GUARD_FAILED', 'This case is not waiting for a result.'); const now = simNow().toISOString(); r.engineLog = archiveFired(r, simNow()); r.pendingResult = { ...r.pendingResult!, receivedAt: now }; r.currentStageStartedAt = now; r.version = (r.version ?? 1) + 1; db.log(r, 'Result received', u.name); return ok({ case: view(r) }) as T; }
    if (act === 'missed-appointment') { openStall(r, 'TIME_WORK', 'I could not get away from work for the appointment.', 'missed_appointment'); db.log(r, 'Appointment missed', u.name); return ok({ case: view(r) }) as T; }
    if (act === 'stall/proposal') {
      const p = r.stall?.proposal; if (!p) bad(409, 'GUARD_FAILED', 'There is no proposal to decide.'); const decision = String(body.decision);
      p!.status = decision === 'accept' ? 'accepted' : decision === 'edit' ? 'edited' : 'overridden'; if (body.text) p!.text = String(body.text);
      const sent = decision !== 'override'; if (sent) db.say(r, 'support', 'Help with your next step', String(body.text ?? p!.text ?? r.stallResponse));
      if (decision === 'accept') { const navigator = owners.find((o) => o.id === PEOPLE.priya!.id); if (navigator) r.stageHistory = r.stageHistory.map((e, i) => (i === r.stageHistory.length - 1 ? { ...e, reason: `Navigator ${navigator.name} supporting` } : e)); r.stall!.resolved = false; }
      db.log(r, `Proposal ${p!.status}`, u.name); r.version = (r.version ?? 1) + 1;
      return ok({ case: view(r), patientMessage: sent ? { sent: true, channel: db.patient(r.patientId)?.preferredChannel ?? 'email' } : { sent: false, reason: 'override' } }) as T;
    }
    if (act === 'stall/suggestion') { const s = r.stall?.mlSuggestion; if (s) { s.status = body.decision === 'confirm' ? 'confirmed' : 'ignored'; if (body.decision === 'confirm' && r.stall) r.stall.staffReason = s.category; } return ok({ case: view(r) }) as T; }
    if (act === 'promise' && method === 'POST') { r.promise = { text: String(body.text), dueAt: iso(simNow().getTime() + Number(body.dueInHours ?? 48) * H), status: 'open', setAt: simNow().toISOString() }; db.log(r, 'Promise recorded', u.name); db.say(r, 'promise', 'A promise you made', String(body.text)); return ok({ case: view(r), patientNotified: true }) as T; }
    if (act === 'promise/keep') { if (r.promise) r.promise.status = 'kept'; db.log(r, 'Promise kept', u.name); return ok({ case: view(r) }) as T; }
    if (act === 'receipt') return ok({ code: `RCP-${r.id}`, url: `${location.origin}/verify/RCP-${r.id}` }) as T;
    if (act === 'fhir') return ok({ resourceType: 'Bundle', type: 'collection', entry: [] }) as T;
    if (act === 'consults' && method === 'GET') return ok({ consults: db.consults.filter((k) => k.caseId === r.id).map(consultRow) }) as T;
    if (act === 'consults' && method === 'POST') return ok({ consult: consultRow(ask(r, String(body.question), 'staff_to_clinician', { name: u.name, role: roleName(u.role) })) }) as T;
    if (act === 'agent') { const sw = mockAgentSweep(db.cases.map(view), simNow(), getAutonomy()); return ok({ enabled: true, actions: [...sw.pending, ...sw.decided].filter((a) => a.caseId === r.id) }) as T; }
    if (act === 'agent/run') { const sw = mockAgentSweep(db.cases.map(view), simNow(), getAutonomy()); const has = sw.pending.some((a) => a.caseId === r.id); return ok({ proposed: has, note: has ? undefined : 'Nothing new to suggest for this case right now.' }) as T; }
  }

  /* consults */
  if (path === '/consults' && method === 'GET') { const st = q.get('status'); return ok({ consults: db.consults.filter((k) => !st || k.status === st).map(consultRow) }) as T; }
  if ((x = m(/^\/consults\/([^/]+)\/answer$/))) { const k = db.consults.find((c) => c.id === x![1]) ?? bad(404, 'NOT_FOUND', 'Consultation not found.'); k.status = 'answered'; k.answer = String(body.answer); k.answeredBy = u.name; k.answeredAt = simNow().toISOString(); const r = db.get(k.caseId); db.log(r, 'Consultation answered', u.name); db.note(PEOPLE.priya!.id, 'consult_answer', `${r.id}: Dr. ${u.name.split(' ')[1]} answered`, String(body.answer), r.id); db.note(PEOPLE.nadia!.id, 'consult_answer', `${r.id}: a clinician answered`, String(body.answer), r.id); return ok({ consult: consultRow(k) }) as T; }

  /* patients */
  if (path === '/patients' && method === 'GET') { const s = (q.get('search') ?? '').toLowerCase(); return ok({ patients: db.patients.filter((p) => !s || p.name.toLowerCase().includes(s)).map((p) => ({ ...p, openCases: db.cases.filter((c) => c.patientId === p.id && c.stage !== 'CLOSED').length })) }) as T; }
  if (path === '/patients' && method === 'POST') { const p: Patient = { id: `pt-${db.patients.length + 1}`, name: String(body.name), email: String(body.email ?? ''), language: String(body.language), preferredChannel: body.preferredChannel as 'email', literacy: body.literacy as 'standard', ageBand: String(body.ageBand), consentContact: Boolean(body.consentContact), telegramLinked: false, createdAt: simNow().toISOString(), hasAccount: true, firstLoginPending: true, profileComplete: false, lastLoginAt: null }; db.patients.unshift(p); return ok({ patient: { ...p, openCases: 0 }, access: { temporaryPassword: 'Demo-Temp-2468', emailed: p.consentContact } }) as T; }
  if ((x = m(/^\/patients\/([^/]+)\/(portal-invite|telegram-link)$/))) return ok(x[2] === 'portal-invite' ? { ok: true, portalUrl: `${location.origin}/my-care`, access: { temporaryPassword: 'Demo-Temp-2468', emailed: true } } : { code: 'DEMO42', deepLink: null, note: 'Demo' }) as T;

  /* agent */
  if (path === '/agent/status') { const sw = mockAgentSweep(db.cases.map(view), simNow(), getAutonomy()); return ok({ enabled: true, autonomy: getAutonomy(), llm: { configured: true, model: 'demo-model', calls: 42, fallbacks: 1, lastFailure: null }, counts: { pending: sw.pending.length, approved: sw.decided.filter((d) => d.status === 'approved' || d.status === 'edited').length, rejected: sw.decided.filter((d) => d.status === 'rejected').length, autoExecuted: sw.decided.filter((d) => d.status === 'auto_executed').length }, lastSweepAt: simNow().toISOString() }) as T; }
  if (path === '/agent/actions') { const sw = mockAgentSweep(db.cases.map(view), simNow(), getAutonomy()); return ok({ enabled: true, actions: q.get('status') === 'decided' ? sw.decided : sw.pending }) as T; }
  if ((x = m(/^\/agent\/actions\/([^/]+)\/decide$/))) { const sw = mockAgentSweep(db.cases.map(view), simNow(), getAutonomy()); const a: AgentActionView = [...sw.pending, ...sw.decided].find((v) => v.id === x![1]) ?? bad(404, 'NOT_FOUND', 'Action not found.'); return ok({ action: mockDecide(a, body.decision as 'approve', body.text as string | undefined, simNow()) }) as T; }

  /* public: patient link + receipts */
  if ((x = m(/^\/public\/p\/([^/]+)(\/.*)?$/))) {
    const r = db.byToken(x[1]!); const sub = x[2] ?? ''; const p = db.patient(r.patientId);
    if (sub === '') return ok({ closed: r.stage === 'CLOSED', language: p?.language ?? 'English', resultTypeName: r.resultTypeName, stage: r.stage, consentContact: p?.consentContact ?? true, reasonCaptured: r.checkinReason ?? null, teachBack: { options: r.teach.options, passed: Boolean(r.teachBackPassed) || r.teach.passed === true, answered: r.teach.passed !== undefined, attempts: r.teach.attempts }, stallOptions: stallConfig.map((s) => ({ key: s.reason_key, text: s.patient_option_text })) }) as T;
    if (sub === '/teachback') {
      const passed = body.optionKey === 'correct'; r.teach.passed = passed; r.teach.attempts += 1;
      if (passed) { r.teachBackPassed = true; db.log(r, 'Teach-back passed', 'Patient'); if (r.stage === 'PATIENT_NOTIFIED') { const res = transitionCase({ caseRecord: r, toStage: 'PATIENT_ACKNOWLEDGED', actorRole: 'system', actorName: 'Patient' }); if (res.ok && res.caseRecord) { const log = archiveFired(r, simNow()); Object.assign(r, res.caseRecord, { engineLog: log, teachBackPassed: true, version: (r.version ?? 1) + 1 }); db.log(r, 'Stage: PATIENT_NOTIFIED to PATIENT_ACKNOWLEDGED', 'Patient', { via: 'patient_link_teach_back' }); } } db.note(r.owner?.id ?? PEOPLE.nadia!.id, 'ack', `${r.patientName} confirmed they understood`, 'Teach-back passed. The acknowledgement clock has stopped.', r.id); }
      else db.log(r, 'Teach-back not passed', 'Patient');
      return ok({ passed }) as T;
    }
    if (sub === '/stall') { r.checkinReason = String(body.reason); openStall(r, String(body.reason), body.text as string | undefined, 'patient_link'); return ok({ ok: true }) as T; }
    if (sub === '/consent') { if (p) p.consentContact = Boolean(body.contact); return ok({ consentContact: Boolean(body.contact) }) as T; }
    if (sub === '/talk') { db.log(r, 'Patient asked to talk to a person', 'Patient'); db.note(r.owner?.id ?? PEOPLE.nadia!.id, 'talk', `${r.patientName} asked to talk to a person`, 'Please call them back.', r.id); return ok({ ok: true, message: 'A care team member will contact you.' }) as T; }
  }
  if ((x = m(/^\/public\/receipt\/(.+)$/))) {
    const id = decodeURIComponent(x[1]!).replace(/^RCP-/, ''); const r = db.cases.find((c) => c.id === id); if (!r || r.stage !== 'CLOSED' || !r.closure) bad(404, 'NOT_FOUND', 'No closed case matches this code.');
    const ch = await chainOf(r!); const v = await verifyAuditChain(ch); const closedAt = r!.closure!.signedAt; const chk = closureCheck(r!, r!.closure!.type as ClosureType);
    return ok({ valid: v.valid, checkedAt: simNow().toISOString(), closedAt, closureType: r!.closure!.type, resultType: r!.resultTypeName, urgency: r!.urgency, evidence: chk.required.map((k) => ({ key: k, verifiedBySystem: true })), events: ch.length, headHash: ch[ch.length - 1]?.hash ?? '', timeline: r!.stageHistory.map((h) => ({ stage: h.stage, enteredAt: h.enteredAt, hoursInStage: h.exitedAt ? Math.round(((new Date(h.exitedAt).getTime() - new Date(h.enteredAt).getTime()) / H) * 10) / 10 : null })), chain: { intact: v.valid, headMatches: v.valid, firstFailingSeq: v.firstFailingEvent ?? null } }) as T;
  }

  /* patient portal */
  if (seg[0] === 'portal') {
    const pt = db.patient(AMINA_ID)!; const sub = path.replace('/portal', '');
    if (sub === '/auth/login' || sub === '/auth/verify' || sub === '/auth/reset' || sub === '/auth/change-password') return ok({ token: DEMO_PORTAL_TOKEN, mustChangePassword: false }) as T;
    if (sub === '/auth/request') return ok({ ok: true, message: 'If this email is registered, a code is on its way.' }) as T;
    if (sub === '/me') {
      const mine = db.cases.filter((c) => c.patientId === pt.id);
      const STEP: Record<Stage, number> = { RESULT_ISSUED: 0, PATIENT_NOTIFIED: 1, PATIENT_ACKNOWLEDGED: 1, CLINICIAN_REVIEWED: 2, CONFIRMATORY_TESTING: 2, REFERRAL_MADE: 3, REFERRAL_ACCEPTED: 3, APPOINTMENT_BOOKED: 3, APPOINTMENT_ATTENDED: 3, CARE_STARTED: 4, CLOSED: 5 };
      const NEXT: Record<Stage, string> = { RESULT_ISSUED: 'Your care team is getting ready to contact you about your screening result.', PATIENT_NOTIFIED: 'Please confirm that you understood your message. Your care team is waiting to hear from you.', PATIENT_ACKNOWLEDGED: 'A clinician will review your screening result.', CLINICIAN_REVIEWED: 'Your care team is arranging your next step.', CONFIRMATORY_TESTING: 'You may need a confirmation test. Your care team will tell you where and when.', REFERRAL_MADE: 'A referral was made for you. We are waiting for the receiving team to accept it.', REFERRAL_ACCEPTED: 'Your referral was accepted. An appointment is being arranged.', APPOINTMENT_BOOKED: 'Your appointment is booked. Please attend it. If you cannot, tell us and we will help.', APPOINTMENT_ATTENDED: 'You attended your appointment. Your care is being started.', CARE_STARTED: 'Your care or monitoring has started. A clinician will confirm the follow-up is complete.', CLOSED: 'This follow-up is complete. Thank you.' };
      return ok({ email: pt.email, telegramAvailable: false, account: { hasPassword: true, mustChangePassword: false, profileComplete: true, signedInByCode: false, patientId: pt.id }, profile: { fullName: pt.name, dateOfBirth: '1974-03-12', sex: 'female', phone: '+1 555 0142', allergies: [], conditions: [], medications: [], preferredContactTime: 'Evenings', updatedAt: simNow().toISOString() }, patients: [{ id: pt.id, name: pt.name, firstName: 'Amina', language: pt.language, preferredChannel: pt.preferredChannel, consentContact: pt.consentContact, telegramLinked: false }], cases: mine.map((c) => ({ id: c.id, patientId: pt.id, resultTypeName: c.resultTypeName, stage: c.stage, stageLabel: STAGE_LABELS[c.stage], step: STEP[c.stage], nextStep: NEXT[c.stage], closed: c.stage === 'CLOSED', owner: c.owner ? { name: c.owner.name, role: roleName(c.owner.role) } : null, promise: c.promise ? { text: c.promise.text, dueAt: c.promise.dueAt, status: c.promise.status, madeAt: c.promise.setAt ?? c.createdAt } : null, confidence: db.confidence.get(c.id) ?? null, updatedAt: c.currentStageStartedAt, consults: db.consults.filter((k) => k.caseId === c.id && k.kind === 'patient_to_clinician').map((k) => ({ id: k.id, question: k.question, status: k.status, answer: k.answer, answeredAt: k.answeredAt, dueAt: k.dueAt, createdAt: k.createdAt })) })) }) as T;
    }
    if (sub === '/messages') return ok({ messages: db.msgs.filter((mm) => mm.patientId === pt.id).map(({ patientId: _p, ...mm }) => mm) }) as T;
    if (sub === '/profile') return ok({ profile: body, profileComplete: true }) as T;
    if (sub === '/consent') return ok({ consentContact: Boolean(body.contact) }) as T;
    if (sub === '/telegram-link') return ok({ code: 'DEMO42', deepLink: null }) as T;
    if ((x = /^\/cases\/([^/]+)\/(talk|confidence|consults|stall)$/.exec(sub))) {
      const r = db.get(x[1]!);
      if (x[2] === 'confidence') { db.confidence.set(r.id, Number(body.score)); db.log(r, 'Patient confidence recorded', 'Patient', { score: String(body.score) }); return ok({ score: Number(body.score) }) as T; }
      if (x[2] === 'consults') { const k = ask(r, String(body.question), 'patient_to_clinician', { name: pt.name, role: 'Patient' }); return ok({ id: k.id }) as T; }
      if (x[2] === 'stall') { openStall(r, String(body.reason), body.text as string | undefined, 'portal'); return ok({ ok: true }) as T; }
      db.log(r, 'Patient asked to talk to a person', 'Patient'); return ok({ ok: true }) as T;
    }
  }
  return bad(404, 'NOT_FOUND', `The demo does not serve ${method} ${path}.`);
}

/* ───────────── story helpers the tour calls directly (the lab system, the passage of time) ───────────── */
export function age(id: string, hours: number): void {
  const r = db.get(id); const ms = hours * H;
  r.createdAt = sh(r.createdAt, ms)!; r.currentStageStartedAt = sh(r.currentStageStartedAt, ms)!;
  r.stageHistory = r.stageHistory.map((e) => ({ ...e, enteredAt: sh(e.enteredAt, ms)!, exitedAt: sh(e.exitedAt, ms) }));
  if (r.pendingResult) r.pendingResult = { orderedAt: sh(r.pendingResult.orderedAt, ms)!, expectedAt: sh(r.pendingResult.expectedAt, ms)!, receivedAt: sh(r.pendingResult.receivedAt, ms) };
  if (r.appointmentAt) r.appointmentAt = sh(r.appointmentAt, ms);
  if (r.promise) r.promise = { ...r.promise, dueAt: sh(r.promise.dueAt, ms)!, setAt: sh(r.promise.setAt, ms) };
  if (r.engineLog) r.engineLog = r.engineLog.map((e) => ({ ...e, at: sh(e.at, ms)! }));
  r.trail = r.trail.map((t) => ({ ...t, at: sh(t.at, ms)! }));
  db.consults.filter((k) => k.caseId === id).forEach((k) => { k.createdAt = sh(k.createdAt, ms)!; k.dueAt = sh(k.dueAt, ms)!; if (k.answeredAt) k.answeredAt = sh(k.answeredAt, ms); });
  db.msgs.filter((mm) => mm.caseId === id).forEach((mm) => { mm.sentAt = sh(mm.sentAt, ms)!; });
}
/** The lab system reports that a confirmatory test was ordered; its result is expected in `expectedInHours`. */
export function orderTest(id: string, expectedInHours: number): void { const r = db.get(id); const now = simNow().getTime(); r.pendingResult = { orderedAt: iso(now), expectedAt: iso(now + expectedInHours * H) }; db.log(r, 'Confirmatory test ordered', 'Laboratory system', { expectedInHours: String(expectedInHours) }); }
