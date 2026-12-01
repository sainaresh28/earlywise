(globalThis as unknown as { location: { origin: string } }).location = { origin: 'http://demo.local' };
import { enterDemo } from '@/lib/mode';
import { setDemoSession } from '@/lib/session';
import { setDemoTransport, request } from '@/api/http';
import { demoRequest, PEOPLE, age, orderTest } from '@/demo/backend';

const as = (k: keyof typeof PEOPLE) => { const p = PEOPLE[k]!; setDemoSession({ accessToken: 'demo', refreshToken: 'demo', user: { ...p, mustChangePassword: false, telegramLinked: true, notifyEmail: true, notifyTelegram: true } }); };
let failed = 0; const check = (name: string, cond: unknown, extra?: unknown) => { if (!cond) { failed++; console.log('FAIL', name, extra ?? ''); } else console.log('ok  ', name); };
async function main() {
  enterDemo(); setDemoTransport(demoRequest);
  as('nadia');
  const list = await request<{ cases: { id: string }[] }>('/cases?limit=500'); check('ledger has background cases', list.cases.length >= 20, list.cases.length);
  const pts = await request<{ patients: { id: string; name: string }[] }>('/patients'); const amina = pts.patients.find((p) => p.name === 'Amina Khan')!;
  const made = await request<{ case: { id: string; stage: string; patientName: string } }>('/cases', { method: 'POST', body: { resultTypeKey: 'BREAST_SCREENING_FOLLOWUP', urgency: 'priority', ownerId: 'own-01', patientId: amina.id } });
  const id = made.case.id; check('case created for Amina', made.case.patientName === 'Amina Khan' && made.case.stage === 'RESULT_ISSUED', made.case);
  const t1 = await request<{ case: { stage: string }; notification?: { sent: boolean } }>(`/cases/${id}/transition`, { method: 'POST', body: { to: 'PATIENT_NOTIFIED' } }); check('notified + message sent', t1.case.stage === 'PATIENT_NOTIFIED' && t1.notification?.sent === true);
  const link = await request<{ link: string }>(`/cases/${id}/patient-link`, { method: 'POST', body: {} }); const token = link.link.split('/p/')[1]!;
  const ctx = await request<{ teachBack: { options: string[]; passed: boolean } }>(`/public/p/${token}`, { auth: false }); check('patient link loads', ctx.teachBack.options.length === 3 && !ctx.teachBack.passed);
  age(id, 78); const aged = await request<{ case: { reminders: unknown[]; escalationLevel: number } }>(`/cases/${id}`); check('time passes: reminders fire, clock escalates', aged.case.reminders.length >= 2 && aged.case.escalationLevel >= 1, aged.case);
  const od = await request<{ cases: { id: string }[] }>('/queues/overdue'); check('overdue queue lists Amina', od.cases.some((c) => c.id === id));
  const wrong = await request<{ passed: boolean }>(`/public/p/${token}/teachback`, { method: 'POST', body: { optionKey: 'wrong_1' }, auth: false }); check('wrong teach-back fails', wrong.passed === false);
  const right = await request<{ passed: boolean }>(`/public/p/${token}/teachback`, { method: 'POST', body: { optionKey: 'correct' }, auth: false }); check('right teach-back passes', right.passed === true);
  let c = (await request<{ case: { stage: string; teachBackPassed: boolean } }>(`/cases/${id}`)).case; check('case acknowledged by patient', c.stage === 'PATIENT_ACKNOWLEDGED' && c.teachBackPassed, c);
  await request(`/public/p/${token}/stall`, { method: 'POST', body: { reason: 'COST_INSURANCE', text: 'I cannot afford the biopsy and I am not sure insurance pays.' }, auth: false });
  as('priya'); const sc = (await request<{ case: { stallReason: string; stall: { proposal: { status: string }; mlSuggestion: { status: string } } } }>(`/cases/${id}`)).case; check('stall + proposal + ml suggestion', sc.stallReason === 'COST_INSURANCE' && sc.stall.proposal.status === 'proposed' && sc.stall.mlSuggestion.status === 'pending');
  const dec = await request<{ patientMessage: { sent: boolean } }>(`/cases/${id}/stall/proposal`, { method: 'POST', body: { decision: 'accept' } }); check('navigator accepts, patient messaged', dec.patientMessage.sent);
  const k = await request<{ consult: { id: string } }>(`/cases/${id}/consults`, { method: 'POST', body: { question: 'Does she need a biopsy first?' } });
  as('eli'); const open = await request<{ consults: { id: string }[] }>('/consults?status=open'); check('clinician sees consult', open.consults.some((x) => x.id === k.consult.id));
  await request(`/consults/${k.consult.id}/answer`, { method: 'POST', body: { answer: 'Yes. Imaging cannot rule this out.' } });
  const notes = await request<{ unread: number }>('/notifications'); check('clinician has notifications', notes.unread >= 1);
  await request(`/cases/${id}/transition`, { method: 'POST', body: { to: 'CLINICIAN_REVIEWED' } }); await request(`/cases/${id}/transition`, { method: 'POST', body: { to: 'CONFIRMATORY_TESTING' } });
  orderTest(id, 72); age(id, 120);
  let blocked = ''; try { await request(`/cases/${id}/transition`, { method: 'POST', body: { to: 'REFERRAL_MADE' } }); } catch (e) { blocked = (e as Error).message; } check('cannot move while result pending', blocked.includes('result has arrived'), blocked);
  const dl = await request<{ cases: { id: string }[] }>('/queues/delayed'); check('delayed queue lists Amina', dl.cases.some((x) => x.id === id));
  as('nadia'); await request(`/cases/${id}/result-received`, { method: 'POST', body: {} });
  for (const to of ['REFERRAL_MADE', 'REFERRAL_ACCEPTED', 'APPOINTMENT_BOOKED']) await request(`/cases/${id}/transition`, { method: 'POST', body: { to } });
  await request(`/cases/${id}/promise`, { method: 'POST', body: { text: 'I will attend on Thursday', dueInHours: 72 } });
  await request(`/cases/${id}/missed-appointment`, { method: 'POST', body: {} });
  for (const to of ['APPOINTMENT_ATTENDED', 'CARE_STARTED']) await request(`/cases/${id}/transition`, { method: 'POST', body: { to } });
  as('eli');
  const chk = await request<{ allowed: boolean }>(`/cases/${id}/closure-check?type=CARE_RECEIVED`); check('closure allowed once care started', chk.allowed, chk);
  const closed = await request<{ case: { stage: string; closure: { signedBy: { name: string } } } }>(`/cases/${id}/close`, { method: 'POST', body: { type: 'CARE_RECEIVED', evidence: [{ key: 'attendance_record' }, { key: 'care_start_record' }] } }); check('clinician closes with evidence', closed.case.stage === 'CLOSED' && closed.case.closure.signedBy.name === 'Eli Santos');
  const v = await request<{ valid: boolean }>(`/cases/${id}/audit/verify`, { method: 'POST', body: {} }); check('audit chain verifies', v.valid === true);
  const rc = await request<{ code: string }>(`/cases/${id}/receipt`); const pub = await request<{ valid: boolean; chain: { intact: boolean }; events: number }>(`/public/receipt/${rc.code}`, { auth: false }); check('public receipt verifies', pub.valid && pub.chain.intact && pub.events > 8, pub);
  const me = await request<{ cases: { id: string; closed: boolean; owner: unknown }[]; patients: unknown[] }>('/portal/me'); check('patient portal sees closed case', me.cases.some((x) => x.id === id && x.closed));
  const msgs = await request<{ messages: unknown[] }>('/portal/messages'); check('patient has messages', msgs.messages.length >= 3, msgs.messages.length);
  as('maya'); for (const p of ['/metrics/closure', '/metrics/latency-map', '/metrics/reasons', '/autopsies', '/fixes']) { const r = await request<object>(p); check(`quality: ${p}`, Object.keys(r).length > 0); }
  as('priya'); const ag = await request<{ actions: unknown[] }>('/agent/actions?status=pending'); check('agent desk responds', Array.isArray(ag.actions), ag);
  as('alex'); for (const p of ['/users', '/admin/health', '/ml/status', '/admin/notifications']) { const r = await request<object>(p); check(`admin: ${p}`, Object.keys(r).length > 0); }
  console.log(failed ? `${failed} FAILED` : 'ALL PASSED'); process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error('CRASH', e); process.exit(1); });
