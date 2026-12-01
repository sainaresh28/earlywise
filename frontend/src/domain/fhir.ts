/**
 * FHIR R4 export of one follow-up case. Pure and dependency-free: identical in backend/src/domain/fhir.ts and
 * frontend/src/domain/fhir.ts (`npm run sync:agent` in the backend copies both).
 *
 * Design choices, stated plainly:
 *  - The patient is PSEUDONYMOUS: a Patient resource with an id and language only. No name, contact or address leaves the system.
 *  - Staff appear by ROLE only ("coordinator"), never by name.
 *  - It carries workflow, not clinical content: no result values, no conclusion text.
 *  - The signed audit-chain head is attached as Provenance so a receiving system can ask EARLYWISE to verify the chain.
 *  - Code systems are free text where no agreed code exists (screening result types are programme-specific). Mapping them to
 *    SNOMED CT / LOINC is a pilot task for the programme's terminology owner; it is not claimed here.
 *  - The bundle is R4-shaped and structurally tested. It has not been run through the HL7 validator or a conformance test.
 */

export interface FhirCaseInput {
  id: string;
  pseudonym: string;
  language: string;
  resultTypeName: string;
  urgency: 'urgent' | 'priority' | 'routine';
  stage: string;
  stageLabel: string;
  issuedAt: string;
  stageEnteredAt: string;
  owner?: { id: string; name: string; role: string } | null;
  pendingResult?: { orderedAt: string; expectedAt: string; receivedAt?: string } | null;
  appointmentAt?: string | null;
  closure?: { type: string; signedAt: string; signedBy: { name: string } } | null;
  reminders?: { key: string; rule: string; at: string; channel: string | null; sent: boolean; audience: string }[];
  /** Messages to the patient that staff approved from an agent suggestion. Only when and how, never the text. */
  agentMessages?: { id: string; at: string; channel: string | null; sent: boolean }[];
  stageHistory: { stage: string; enteredAt: string; exitedAt?: string }[];
  auditHead?: string;
  now?: string;
}

const BASE = 'https://earlywise.example/fhir';
const EXT = 'https://earlywise.example/fhir/StructureDefinition';
const LANG: Record<string, string> = { English: 'en', Arabic: 'ar', Spanish: 'es', Mandarin: 'zh', French: 'fr' };
const PRIORITY = { urgent: 'asap', priority: 'urgent', routine: 'routine' } as const;
const ATTENDED_OR_LATER = ['APPOINTMENT_ATTENDED', 'CARE_STARTED', 'CLOSED'];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface FhirResource { resourceType: string; id: string; [k: string]: unknown }
export interface FhirBundle { resourceType: 'Bundle'; type: 'collection'; timestamp: string; meta: { tag: { system: string; code: string; display: string }[] }; entry: { fullUrl: string; resource: FhirResource }[] }

export function toFhirBundle(i: FhirCaseInput): FhirBundle {
  const now = i.now ?? new Date().toISOString();
  const rid = (t: string) => `ew-${slug(i.id).replace(/^ew-/, '')}-${t}`;
  const role = (r: string) => r.replace(/_/g, ' ');
  const ref = (t: string, id: string) => ({ reference: `${t}/${id}` });
  const patientId = `ew-${slug(i.pseudonym)}`;
  const closed = i.stage === 'CLOSED';
  const waiting = Boolean(i.pendingResult && !i.pendingResult.receivedAt);

  const patient: FhirResource = {
    resourceType: 'Patient', id: patientId, meta: { tag: [{ system: `${EXT}/privacy`, code: 'pseudonymised', display: 'Pseudonymised: no direct identifiers' }] },
    identifier: [{ system: `${BASE}/pseudonym`, value: i.pseudonym }], active: true,
    communication: [{ language: { coding: [{ system: 'urn:ietf:bcp:47', code: LANG[i.language] ?? 'en', display: i.language }] }, preferred: true }],
  };

  const serviceRequest: FhirResource = {
    resourceType: 'ServiceRequest', id: rid('sr'), status: closed ? 'completed' : 'active', intent: 'order', priority: PRIORITY[i.urgency],
    code: { text: `Follow-up of screening result: ${i.resultTypeName}` }, subject: ref('Patient', patientId), authoredOn: i.issuedAt,
    ...(i.owner ? { requester: { display: role(i.owner.role) } } : {}),
  };

  const report: FhirResource = {
    resourceType: 'DiagnosticReport', id: rid('dr'), status: waiting ? 'registered' : 'final', code: { text: i.resultTypeName },
    subject: ref('Patient', patientId), basedOn: [ref('ServiceRequest', rid('sr'))], issued: i.pendingResult?.receivedAt ?? i.issuedAt,
    // Deliberately no `conclusion`, `result` or `presentedForm`: this record tracks the follow-up, not the finding.
  };

  const task: FhirResource = {
    resourceType: 'Task', id: rid('task'), status: closed ? 'completed' : 'in-progress', intent: 'order', priority: PRIORITY[i.urgency],
    code: { text: 'Close the screening follow-up loop' }, description: 'Track a screening result until documented care or a documented clinical decision.',
    focus: ref('ServiceRequest', rid('sr')), for: ref('Patient', patientId),
    businessStatus: { text: i.stageLabel }, authoredOn: i.issuedAt, lastModified: i.stageEnteredAt,
    executionPeriod: { start: i.issuedAt, ...(i.closure ? { end: i.closure.signedAt } : {}) },
    ...(i.owner ? { owner: { display: role(i.owner.role) } } : {}),
    ...(i.closure ? { statusReason: { text: `Closed as ${i.closure.type.replace(/_/g, ' ').toLowerCase()}, signed and recorded in the audit trail` } } : {}),
    extension: [{ url: `${EXT}/stage-history`, valueString: i.stageHistory.map((h) => `${h.stage}@${h.enteredAt}`).join(' > ') }],
  };

  const entries: FhirResource[] = [patient, serviceRequest, report, task];

  if (i.appointmentAt) {
    const past = Date.parse(i.appointmentAt) + 2 * 3_600_000 < Date.parse(now);
    const status = ATTENDED_OR_LATER.includes(i.stage) ? 'fulfilled' : past ? 'noshow' : 'booked';
    entries.push({
      resourceType: 'Appointment', id: rid('appt'), status, serviceType: [{ text: 'Follow-up visit' }], start: i.appointmentAt,
      basedOn: [ref('ServiceRequest', rid('sr'))], participant: [{ actor: ref('Patient', patientId), status: status === 'noshow' ? 'declined' : 'accepted' }],
    });
  }

  for (const r of i.reminders ?? []) {
    if (r.audience !== 'patient') continue;
    entries.push({
      resourceType: 'Communication', id: rid(`comm-${slug(r.key)}`), status: r.sent ? 'completed' : 'not-done', basedOn: [ref('ServiceRequest', rid('sr'))], subject: ref('Patient', patientId),
      sent: r.at, medium: [{ text: r.channel ?? 'staff call' }], category: [{ text: r.rule.replace(/_/g, ' ').toLowerCase() }],
      // Message text is not exported.
    });
  }

  for (const m of i.agentMessages ?? []) {
    entries.push({
      resourceType: 'Communication', id: rid(`comm-agent-${slug(m.id)}`), status: m.sent ? 'completed' : 'not-done', basedOn: [ref('ServiceRequest', rid('sr'))], subject: ref('Patient', patientId),
      sent: m.at, medium: [{ text: m.channel ?? 'unknown' }], category: [{ text: 'staff-approved message drafted by the care loop agent' }],
      // Message text is not exported.
    });
  }

  entries.push({
    resourceType: 'Provenance', id: rid('prov'), target: [ref('Task', rid('task'))], recorded: now,
    agent: [{ who: { display: 'EARLYWISE care reliability server' } }],
    extension: [{ url: `${EXT}/audit-chain-head-sha256`, valueString: i.auditHead ?? 'not-available-in-demo-data' }, { url: `${EXT}/audit-chain-note`, valueString: 'Hash-chained and HMAC-signed per event. Verify the chain with EARLYWISE before relying on this record.' }],
  });

  return {
    resourceType: 'Bundle', type: 'collection', timestamp: now,
    meta: { tag: [{ system: `${EXT}/data-origin`, code: 'workflow-only', display: 'Follow-up workflow record. No clinical findings.' }] },
    entry: entries.map((resource) => ({ fullUrl: `${BASE}/${resource.resourceType}/${resource.id}`, resource })),
  };
}

/** Minimal CapabilityStatement so a client can discover what this export is. */
export const capabilityStatement = () => ({
  resourceType: 'CapabilityStatement', status: 'draft', date: '2026-11-20', kind: 'instance', fhirVersion: '4.0.1', format: ['json'],
  software: { name: 'EARLYWISE Care Reliability' }, implementation: { description: 'Read-only export of follow-up workflow records, pseudonymised.' },
  rest: [{ mode: 'server', resource: ['Patient', 'ServiceRequest', 'DiagnosticReport', 'Task', 'Appointment', 'Communication', 'Provenance'].map((type) => ({ type, interaction: [{ code: 'read' }] })) }],
});
