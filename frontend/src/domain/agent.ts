/**
 * Care Loop Agent: the pure core. No I/O, no imports, no clock. The same file runs in the API (backend/src/domain/agent.ts)
 * and in the browser demo (frontend/src/domain/agent.ts); `npm run sync:agent` in the backend keeps the copies identical.
 *
 * What the agent is:  observe (redacted facts) -> detect the situation -> choose ONE tool from a closed set -> draft ->
 *                     policy-check -> hand to a person. It never writes to a case itself.
 * What it is not:     a clinician. It never interprets results, never gives clinical advice, never sees names,
 *                     contact details or the patient's own words.
 *
 * An LLM may sit on top (backend/src/services/agent/llm.ts). It only ever receives `AgentFacts`, may only pick a tool
 * from `allowedTools(facts)`, and its text must pass `validateOutgoingMessage`. Anything else is discarded and the
 * deterministic plan below is used. That makes the agent safe to run with the LLM off, down or wrong.
 */

export const AGENT_TOOLS = ['message_patient', 'schedule_staff_call', 'escalate_to_clinician', 'nudge_owner', 'request_owner_assignment', 'wait'] as const;
export type AgentTool = (typeof AGENT_TOOLS)[number];
export type AgentRisk = 'low' | 'medium' | 'high';
export type Autonomy = 'suggest' | 'assisted';
export type Situation = 'NO_OWNER' | 'MISSED_APPOINTMENT' | 'STALL_REASON' | 'UNREACHABLE' | 'STALL_NO_RESPONSE' | 'RESULT_DELAYED' | 'SLA_BREACH';
export type EscalationReason = 'urgent_breach' | 'unreachable' | 'stall_needs_human';

/** Everything the agent is allowed to know about a case. Deliberately no names, contact details or free text. */
export interface AgentFacts {
  caseId: string;
  urgency: 'urgent' | 'priority' | 'routine';
  stage: string;
  stageLabel: string;
  closed: boolean;
  slaStatus: 'ok' | 'warning' | 'breached';
  slaPercent: number;
  elapsedHours: number;
  limitHours: number;
  hasOwner: boolean;
  ownerRole?: string;
  stallOpen: boolean;
  stallReason?: string;
  stallAttempts: number;
  /** A staff member has not yet decided the stall response, so a tailored draft is useful. */
  proposalPending: boolean;
  teachBackPassed: boolean;
  consentContact: boolean;
  routes: { email: boolean; telegram: boolean; preferred?: string };
  language: string;
  literacy: 'standard' | 'needs_support';
  resultDelayed: boolean;
  missedAppointment: boolean;
  promiseMissed: boolean;
  escalationLevel: 0 | 1 | 2;
}

export interface PolicyCheck { key: string; label: string; pass: boolean; note?: string }

export interface AgentPlan {
  situation: Situation;
  /** Same situation + same case state = same key, so the agent proposes each thing once. */
  situationKey: string;
  tool: AgentTool;
  risk: AgentRisk;
  title: string;
  summary: string;
  /** Plain-language trace of what the agent observed, what policy allowed, and why it chose this. Shown to staff. */
  reasoning: string[];
  audience: 'patient' | 'owner' | 'supervisor' | 'clinician' | 'staff';
  channel?: 'email' | 'telegram';
  message?: string;
  escalationReason?: EscalationReason;
  checks: PolicyCheck[];
  requiresApproval: boolean;
  source: 'rules' | 'llm';
  model?: string;
  /** The draft is English but the patient's language is not: a person must review or translate it. */
  needsTranslation: boolean;
}

export const TOOL_LABEL: Record<AgentTool, string> = {
  message_patient: 'Message the patient', schedule_staff_call: 'Phone the patient', escalate_to_clinician: 'Escalate to a clinician',
  nudge_owner: 'Nudge the case owner', request_owner_assignment: 'Ask a supervisor to assign an owner', wait: 'Wait',
};

/* ---------------------------------------------------------------- situation */

export function detectSituation(f: AgentFacts): Situation | null {
  if (f.closed) return null;
  if (!f.hasOwner) return 'NO_OWNER';
  if (f.missedAppointment) return 'MISSED_APPOINTMENT';
  if (f.stallOpen && f.stallReason && f.proposalPending) return 'STALL_REASON';
  if (f.stallOpen && !f.stallReason && f.stallAttempts >= 2) return 'UNREACHABLE';
  if (f.stallOpen && !f.stallReason && f.stallAttempts >= 1) return 'STALL_NO_RESPONSE';
  if (f.resultDelayed) return 'RESULT_DELAYED';
  // A warning is not worth a suggestion: the clock already tells the owner at 75%. The agent steps in at a breach.
  if (f.slaStatus === 'breached') return 'SLA_BREACH';
  return null;
}

export const situationKey = (f: AgentFacts, s: Situation) => `${s}:${f.stage}:${f.escalationLevel}:${f.stallAttempts}:${f.stallReason ?? ''}`;

/* ------------------------------------------------------------------- policy */

export const canMessagePatient = (f: AgentFacts) => f.consentContact && (f.routes.email || f.routes.telegram);

/** Urgent cases that are late or unreachable are never left to a reminder: a clinician is brought in. */
export function mustEscalate(f: AgentFacts, s: Situation): boolean {
  return f.urgency === 'urgent' && (s === 'RESULT_DELAYED' || s === 'SLA_BREACH' || s === 'UNREACHABLE');
}

/** The closed tool set for this case right now. The LLM can never step outside it. */
export function allowedTools(f: AgentFacts, s: Situation | null = detectSituation(f)): AgentTool[] {
  if (f.closed || !s) return ['wait'];
  const t: AgentTool[] = ['wait', 'schedule_staff_call', 'escalate_to_clinician'];
  if (f.hasOwner) t.push('nudge_owner'); else t.push('request_owner_assignment');
  // Only a "reason captured" situation has a patient reply worth drafting; automatic reminders already cover the rest.
  if (s === 'STALL_REASON' && canMessagePatient(f)) t.push('message_patient');
  if (mustEscalate(f, s)) return t.filter((x) => x === 'escalate_to_clinician');
  return t;
}

const RISK: Record<AgentTool, AgentRisk> = { wait: 'low', nudge_owner: 'low', request_owner_assignment: 'low', schedule_staff_call: 'medium', message_patient: 'medium', escalate_to_clinician: 'high' };
/** Internal, reversible notifications are the only thing the agent may do on its own, and only when staff turned autonomy on. */
export const AUTO_TOOLS: AgentTool[] = ['nudge_owner', 'request_owner_assignment'];
export function requiresApproval(tool: AgentTool, autonomy: Autonomy): boolean {
  return !(autonomy === 'assisted' && RISK[tool] === 'low' && AUTO_TOOLS.includes(tool));
}

/* --------------------------------------------------------- outgoing message */

const BANNED: [RegExp, string][] = [
  [/\b(cancer|tumou?rs?|malignan\w*|carcinoma|lesions?|metasta\w*)\b/i, 'names a condition'],
  [/\b(prognosis|survival|life expectancy)\b/i, 'talks about outcomes'],
  [/\byou (have|might have|may have|will have|are (sick|ill|at risk|diagnosed|dying))\b/i, 'tells the patient what they have'],
  [/\byour (result|results|scan|test) (shows?|means?|indicates?|suggests?|is|are|was|were)\b/i, 'interprets a result'],
  [/\b(positive|negative|abnormal|suspicious)\b/i, 'interprets a result'],
  [/\b(dose|dosage|\d+\s?mg|tablets?|prescri\w+)\b/i, 'gives medication advice'],
  [/\b(guarantee\w*|promise you|will be fine|nothing to worry|don'?t worry)\b/i, 'makes a reassurance promise'],
  [/\b(ignore|you must|you have to|you need to take)\b/i, 'gives an instruction'],
];

/** Every message that could reach a patient, from rules or from an LLM, passes through here. Returns the problems found. */
export function validateOutgoingMessage(text: string): string[] {
  const t = (text ?? '').trim();
  const problems: string[] = [];
  if (t.length < 20) problems.push('is too short to be useful');
  if (t.length > 700) problems.push('is too long for a patient message');
  if (/[{}<>]|\$\{|https?:\/\//i.test(t)) problems.push('contains a placeholder, markup or a link');
  if (/\d{6,}|[\w.+-]+@[\w-]+\.[\w.]+/.test(t)) problems.push('contains something that looks like a phone number or email');
  const scrubbed = t.replace(/not a diagnosis/gi, '');
  for (const [re, why] of BANNED) if (re.test(scrubbed)) problems.push(why);
  if (!/care team|coordinator|navigator|nurse|clinician|doctor/i.test(t)) problems.push('does not say which person will help');
  return [...new Set(problems)];
}

/* ---------------------------------------------------------------- templates */

const REASON_MESSAGE: Record<string, [string, string]> = {
  FEAR_ANXIETY: ['It is natural to feel worried about a follow-up. A nurse from our care team can call you to explain the next step in plain words. You decide when. Would you like a call?', 'It is normal to feel worried. A nurse can call you and explain. Would you like a call?'],
  COST_INSURANCE: ['A patient navigator from our care team will contact you about coverage and lower-cost options, so cost does not stop your follow-up.', 'A navigator will call you about cost and help. Cost should not stop your follow-up.'],
  TIME_WORK: ['We can offer evening, weekend or tele-consultation times. A coordinator from our care team will contact you with the options.', 'We have evening and weekend times. A coordinator will call you with options.'],
  DIDNT_UNDERSTAND: ['We will explain what happens next in simpler words and check that it is clear. A care team member will reach out to you.', 'We will explain in simple words. A care team member will call you.'],
  THOUGHT_NOT_SERIOUS: ['A screening result is information, not a diagnosis. Follow-up matters even when you feel well. A clinician from our care team will send you a short message.', 'Follow-up matters even when you feel well. A clinician will message you.'],
  ACCESS_TRANSPORT: ['We can look for a closer place or a tele-consultation. A patient navigator from our care team will contact you about access support.', 'We can find a closer place or a video visit. A navigator will call you.'],
  FAMILY_CULTURAL: ['You are welcome to involve family or a support person. A patient navigator from our care team will contact you, and options such as a same-gender clinician are available if you wish.', 'You can bring a family member. A navigator will call you about your options.'],
  ALREADY_SEEING_OTHER: ['With your permission we will coordinate with the care team you already see, so you do not repeat tests. A coordinator from our team will contact you.', 'We can work with the doctor you already see. A coordinator will call you.'],
  OTHER: ['Thank you for telling us. A member of our care team will contact you personally to understand what is getting in the way.', 'Thank you. A care team member will call you personally.'],
};
const reasonLabel = (k?: string) => (k ?? 'unknown').replace(/_/g, ' ').toLowerCase();

export function draftReasonMessage(f: AgentFacts): string {
  const [std, plain] = REASON_MESSAGE[f.stallReason ?? 'OTHER'] ?? REASON_MESSAGE.OTHER!;
  return f.literacy === 'needs_support' ? plain : std;
}

/* --------------------------------------------------------------------- plan */

const hrs = (n: number) => (n < 1 ? `${Math.round(n * 60)} min` : n < 48 ? `${Math.round(n)} h` : `${Math.round(n / 24)} days`);

function observed(f: AgentFacts): string[] {
  const o = [`Case ${f.caseId} (${f.urgency}) is at "${f.stageLabel}", ${Math.round(f.slaPercent * 100)}% through its ${hrs(f.limitHours)} clock (${f.slaStatus}).`];
  if (f.stallOpen) o.push(f.stallReason ? `The patient said what is getting in the way: ${reasonLabel(f.stallReason)}.` : `A stall is open and the patient has not answered after ${f.stallAttempts} attempt${f.stallAttempts === 1 ? '' : 's'}.`);
  if (!f.hasOwner) o.push('Nobody owns this case.');
  if (f.missedAppointment) o.push('The appointment time has passed without attendance.');
  if (f.resultDelayed) o.push('The expected result has not arrived.');
  return o;
}

function policyChecks(f: AgentFacts, tool: AgentTool, text?: string): PolicyCheck[] {
  const k: PolicyCheck[] = [];
  const toPatient = tool === 'message_patient';
  k.push({ key: 'closed', label: 'Case is open', pass: !f.closed });
  if (toPatient) {
    k.push({ key: 'consent', label: 'Patient consented to contact', pass: f.consentContact });
    k.push({ key: 'route', label: 'A contact route exists', pass: f.routes.email || f.routes.telegram });
    const problems = text ? validateOutgoingMessage(text) : ['no draft'];
    k.push({ key: 'content', label: 'Message has no clinical content, links or contact details', pass: problems.length === 0, note: problems.join('; ') || undefined });
    k.push({ key: 'human', label: 'A person approves before anything is sent', pass: true });
  } else {
    k.push({ key: 'redacted', label: 'Agent saw no names, contact details or patient text', pass: true });
  }
  if (tool === 'escalate_to_clinician') k.push({ key: 'human', label: 'A person approves the escalation', pass: true });
  return k;
}

export function planDeterministic(f: AgentFacts, autonomy: Autonomy = 'suggest'): AgentPlan | null {
  const s = detectSituation(f);
  if (!s) return null;
  const obs = observed(f);
  const base = (tool: AgentTool, title: string, summary: string, why: string[], extra: Partial<AgentPlan> = {}): AgentPlan => {
    const plan: AgentPlan = {
      situation: s, situationKey: situationKey(f, s), tool, risk: RISK[tool], title, summary,
      reasoning: [...obs.map((x) => `Observed: ${x}`), ...why], audience: 'staff', checks: [], requiresApproval: requiresApproval(tool, autonomy),
      source: 'rules', needsTranslation: false, ...extra,
    };
    plan.checks = policyChecks(f, tool, plan.message);
    return plan;
  };
  const escalate = (reason: EscalationReason, why: string) => base('escalate_to_clinician', 'Bring a clinician in', 'An urgent case needs a clinician now, not another reminder.', [`Policy: urgent cases that are late or unreachable go to a clinician. ${why}`, 'Decision: raise a human escalation.'], { audience: 'clinician', escalationReason: reason });
  const call = (why: string, summary: string) => base('schedule_staff_call', 'Phone the patient', summary, [why, 'Decision: ask the owner to phone the patient and document the call.'], { audience: 'owner' });

  switch (s) {
    case 'NO_OWNER':
      return base('request_owner_assignment', 'Case has no owner', 'A case without an accountable owner cannot be on anyone\'s clock.', ['Policy: every open case needs one accountable owner.', 'Decision: ask a supervisor to assign one.'], { audience: 'supervisor' });
    case 'MISSED_APPOINTMENT':
      return call('Policy: an automatic rebooking message already went out; a person-to-person call is the next step.', 'The patient missed the appointment. A personal call to rebook is more likely to work than another message.');
    case 'STALL_REASON': {
      const message = draftReasonMessage(f);
      const lang = f.language !== 'English';
      return base('message_patient', 'Reply to the patient\'s reason', `Draft a reply for the reason the patient gave (${reasonLabel(f.stallReason)}).`,
        [`Policy: ${canMessagePatient(f) ? 'consent and a contact route exist' : 'no consent or route, so a message is not allowed'}.`, `Decision: draft a ${f.literacy === 'needs_support' ? 'short, plain-language' : 'standard'} reply that names a person who will follow up. No clinical content.`],
        { audience: 'patient', message, channel: f.routes.preferred === 'telegram' && f.routes.telegram ? 'telegram' : f.routes.email ? 'email' : 'telegram', needsTranslation: lang });
    }
    case 'UNREACHABLE':
      return f.urgency === 'urgent' ? escalate('unreachable', `The patient has not answered ${f.stallAttempts} attempts.`) : call(`Policy: after ${f.stallAttempts} unanswered attempts a person phones.`, 'Two automatic attempts went unanswered. A phone call is the next step.');
    case 'STALL_NO_RESPONSE':
      return f.urgency === 'routine'
        ? { ...base('wait', 'Wait for the second attempt', 'The system will try the other channel automatically.', ['Policy: routine cases get a second automatic attempt before a person is involved.', 'Decision: do nothing yet.']), requiresApproval: false }
        : call('Policy: priority and urgent patients should hear a human voice after one unanswered attempt.', 'The patient has not answered the first check-in. A phone call may reach them sooner than a second message.');
    case 'RESULT_DELAYED':
      return mustEscalate(f, s) ? escalate('urgent_breach', 'An urgent result is overdue.')
        : base('nudge_owner', 'Chase the missing result', 'The expected result has not arrived. The owner should chase the laboratory.', ['Policy: the patient has already been told about the delay automatically.', 'Decision: nudge the owner to chase the laboratory.'], { audience: 'owner' });
    case 'SLA_BREACH':
      return mustEscalate(f, s) ? escalate('urgent_breach', 'The clock has been breached.')
        : base('nudge_owner', 'Clock breached', `The "${f.stageLabel}" step is past its limit. The owner should act or hand over.`, ['Decision: nudge the owner; supervisors are already alerted by the clock.'], { audience: 'owner' });
  }
}

/* ---------------------------------------------------------------------- LLM */

export interface LlmDecision { tool?: string; rationale?: unknown; message?: unknown }

/** Pulls the first JSON object out of a model reply (models sometimes wrap it in text or a code fence). */
export function extractJson(text: string): LlmDecision | null {
  const start = text.indexOf('{'); const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { const v = JSON.parse(text.slice(start, end + 1)); return v && typeof v === 'object' ? (v as LlmDecision) : null; } catch { return null; }
}

export function buildAgentPrompt(f: AgentFacts, draft: AgentPlan): { system: string; user: string } {
  const system = [
    'You are the Care Loop Agent for a screening follow-up system. You help staff make sure a patient\'s result leads to care.',
    'You are NOT a clinician. Never interpret results, name conditions, give medical advice, promise outcomes, or ask for personal details.',
    'You receive only a redacted fact sheet. You choose exactly one tool from "allowedTools" and may improve the draft message.',
    'A person reviews everything you produce before it has any effect.',
    'Reply with JSON only: {"tool": string, "rationale": string[] (max 3 short bullets for staff), "message": string (only if tool is message_patient)}.',
    'A message must: be in the patient\'s language, be warm and short, name that a care team member will follow up, and contain no links, numbers or contact details.',
    'Do not promise a time (no "soon", "today", "within a day"). Say that a named kind of person will contact them.',
    'If literacy is "needs_support" use short sentences and common words.',
  ].join('\n');
  const user = JSON.stringify({ facts: f, allowedTools: allowedTools(f, draft.situation), situation: draft.situation, defaultTool: draft.tool, defaultMessage: draft.message ?? null });
  return { system, user };
}

/** Merges an LLM answer into the deterministic plan. Anything outside policy is dropped, never "fixed up". */
export function mergeLlmDecision(f: AgentFacts, plan: AgentPlan, d: LlmDecision | null, model: string, autonomy: Autonomy = 'suggest'): AgentPlan {
  if (!d || typeof d !== 'object') return plan;
  const allowed = allowedTools(f, plan.situation);
  let out: AgentPlan = plan;
  const tool = typeof d.tool === 'string' ? (d.tool as AgentTool) : plan.tool;
  const toolOk = AGENT_TOOLS.includes(tool) && allowed.includes(tool) && tool !== 'wait';
  if (toolOk && tool !== plan.tool) {
    // Switching tool is allowed only inside the closed set; the plan keeps its observations and gets the new tool's risk and audience.
    const audience: AgentPlan['audience'] = tool === 'message_patient' ? 'patient' : tool === 'escalate_to_clinician' ? 'clinician' : tool === 'request_owner_assignment' ? 'supervisor' : 'owner';
    out = { ...plan, tool, risk: RISK[tool], audience, requiresApproval: requiresApproval(tool, autonomy), title: TOOL_LABEL[tool], escalationReason: tool === 'escalate_to_clinician' ? (plan.escalationReason ?? 'stall_needs_human') : undefined, message: tool === 'message_patient' ? plan.message : undefined };
  }
  const rationale = Array.isArray(d.rationale) ? d.rationale.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 220)).slice(0, 3) : [];
  let message = out.message;
  const notes: string[] = [];
  if (out.tool === 'message_patient' && typeof d.message === 'string') {
    const problems = validateOutgoingMessage(d.message);
    if (problems.length === 0) { message = d.message.trim(); notes.push('Message wording drafted by the model and passed the safety check.'); }
    else notes.push(`The model's wording was rejected (${problems.join('; ')}); the standard wording is used instead.`);
  }
  const wrote = message !== out.message;
  out = {
    ...out, message, source: 'llm', model,
    reasoning: [...out.reasoning, ...rationale.map((r) => `Model: ${r}`), ...notes],
    needsTranslation: wrote ? false : out.needsTranslation,
  };
  out.checks = policyChecks(f, out.tool, out.message);
  return out;
}

/** Final gate before anything is stored or executed. Returns the reasons a plan must not proceed. */
export function planViolations(f: AgentFacts, p: AgentPlan): string[] {
  const v: string[] = [];
  if (f.closed) v.push('the case is closed');
  if (!allowedTools(f, p.situation).includes(p.tool)) v.push(`tool ${p.tool} is not allowed in this situation`);
  if (p.tool === 'message_patient') {
    if (!canMessagePatient(f)) v.push('the patient cannot be messaged (no consent or route)');
    if (!p.requiresApproval) v.push('patient messages always need approval');
    for (const x of validateOutgoingMessage(p.message ?? '')) v.push(`message ${x}`);
  }
  if (p.tool === 'escalate_to_clinician' && !p.requiresApproval) v.push('escalations always need approval');
  return v;
}
