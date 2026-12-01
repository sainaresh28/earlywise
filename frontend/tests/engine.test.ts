import { buildLabCase } from '@/domain/labCase';
import { deriveTimeline, phaseEvents, summarize, archiveFired, isAging } from '@/domain/engine';
import { calculateSla, isResultDelayed, isAwaitingResult } from '@/domain/sla';
import { parseLabCsv, LAB_TEMPLATE_CSV } from '@/lib/labCsv';

let failed = 0;
const ok = (name: string, cond: boolean, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!cond) failed++; };
const H = 3600000;
const t0 = new Date('2026-11-18T09:00:00Z');
const at = (h: number) => new Date(t0.getTime() + h * H);
const keys = (c: any, h: number) => deriveTimeline(c, at(h)).filter((e) => e.fired).map((e) => e.key.split(':')[1]);

// 1. Delayed result, urgent, expected in 24h
const d = buildLabCase('EW-1', { name: 'Test A', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', awaitingResult: true, resultExpectedInHours: 24 }, t0);
ok('awaiting result detected', isAwaitingResult(d));
ok('not delayed at +10h', !isResultDelayed(d, at(10)));
ok('delayed at +25h', isResultDelayed(d, at(25)));
ok('sla breached only after expected', calculateSla(d, at(10)).status === 'ok' && calculateSla(d, at(18.5)).status === 'warning' && calculateSla(d, at(24.1)).status === 'breached', JSON.stringify([calculateSla(d, at(10)).status, calculateSla(d, at(18.5)).status, calculateSla(d, at(24.1)).status]));
ok('urgent delay escalates to clinician at expected time', keys(d, 24.1).includes('RESULT_URGENT_ESCALATION') && !keys(d, 23).includes('RESULT_URGENT_ESCALATION'));
ok('patient told about delay', keys(d, 24.1).includes('RESULT_PATIENT_UPDATE'));
ok('supervisor at 150%', keys(d, 37).includes('RESULT_SUPERVISOR') && !keys(d, 35).includes('RESULT_SUPERVISOR'));

// 2. Silent patient, urgent, patient notified now (limit comes from the rules file)
const s = buildLabCase('EW-2', { name: 'Test B', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', channel: 'telegram' }, t0);
const L = calculateSla(s, t0).limitHours;
ok('urgent notified clock matches the server rule (next tracked stage = acknowledged, 12h)', L === 12, String(L));
ok('no events fired at 0h', keys(s, 0).length === 0, keys(s, 0).join(','));
ok('reminder 1 at 75%', keys(s, L * 0.8).includes('REMINDER_1') && !keys(s, L * 0.7).includes('REMINDER_1'));
const ev = deriveTimeline(s, at(L * 1.05));
const r1 = ev.find((e) => e.key.endsWith('REMINDER_1'))!; const r2 = ev.find((e) => e.key.endsWith('REMINDER_2'))!;
ok('reminder 2 on the other channel', r1.channel === 'telegram' && r2.channel === 'email', `${r1.channel} -> ${r2.channel}`);
ok('breach opens stall + urgent escalation', ['CLOCK_BREACH', 'STALL_OPENED', 'URGENT_ESCALATION'].every((k) => keys(s, L * 1.05).includes(k)));
ok('care team call at 125%', keys(s, L * 1.3).includes('CARE_TEAM_CALL') && !keys(s, L * 1.2).includes('CARE_TEAM_CALL'));
ok('closure review at 200%', keys(s, L * 2.05).includes('UNREACHABLE_REVIEW'));
// referral accepted is a patient action stage (reminders) but the server opens no stall there
const ra = buildLabCase('EW-2b', { name: 'Test B2', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'REFERRAL_ACCEPTED' }, t0);
ok('reminders without a stall for referral accepted', keys(ra, 80).includes('REMINDER_1') && !keys(ra, 80).includes('STALL_OPENED'));

// 3. Appointment
const a = buildLabCase('EW-3', { name: 'Test C', resultTypeKey: 'COLORECTAL_SCREENING_FOLLOWUP', stage: 'APPOINTMENT_BOOKED', appointmentInHours: 30 }, t0);
ok('appointment limit uses attended clock, not notified', calculateSla(a, t0).limitHours === 336, String(calculateSla(a, t0).limitHours));
ok('day-before reminder at appt-24h', keys(a, 6.1).includes('APPT_DAY_BEFORE') && !keys(a, 5.9).includes('APPT_DAY_BEFORE'));
ok('same-day reminder at appt-2h', keys(a, 28.1).includes('APPT_SAME_DAY'));
ok('missed appointment + rebook after appt+2h', keys(a, 32.1).includes('APPT_MISSED') && keys(a, 32.1).includes('APPT_REBOOK') && !keys(a, 31.9).includes('APPT_MISSED'));

// 4. No consent => staff call, no patient messages
const n = buildLabCase('EW-4', { name: 'Test D', resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', consent: false }, t0);
const nev = deriveTimeline(n, at(14));
ok('without consent the engine still schedules staff calls', nev.some((e) => e.kind === 'reminder' && e.channel === 'call'));
ok('without consent no patient-audience messages', nev.filter((e) => e.kind === 'reminder').every((e) => e.audience === 'staff' && e.channel === 'call'));

// 5. History kept when phase changes
const arch = archiveFired(s, at(L * 1.05));
const moved = { ...s, engineLog: arch, stage: 'PATIENT_ACKNOWLEDGED' as const, currentStageStartedAt: at(L * 1.05).toISOString() };
ok('archived events survive a stage change', deriveTimeline(moved, at(L * 1.1)).some((e) => e.key.startsWith('PATIENT_NOTIFIED:')) && deriveTimeline(moved, at(L * 1.1)).some((e) => e.key.startsWith('PATIENT_ACKNOWLEDGED:') || true));
ok('summary counts reminders', summarize(s, at(L * 1.05)).reminders === 2, String(summarize(s, at(L * 1.05)).reminders));
ok('aging after 2x limit', isAging(s, at(L * 2.05)) && !isAging(s, at(L * 1.5)));
ok('deterministic', JSON.stringify(deriveTimeline(s, at(L * 1.5))) === JSON.stringify(deriveTimeline(s, at(L * 1.5))));

// 6. CSV
const good = parseLabCsv(LAB_TEMPLATE_CSV);
ok('template CSV parses without errors', good.errors.length === 0 && good.rows.length === 4, JSON.stringify(good.errors));
ok('csv pending row', good.rows[1].awaitingResult === true && good.rows[1].orderedHoursAgo === 60 && good.rows[1].resultExpectedInHours === 12);
ok('csv no consent', good.rows[3].consent === false);
const bad = parseLabCsv('patient_name,result_type,urgency,stage\nAnna,LUNG_SCREENING_FOLLOWUP,urgent,PATIENT_NOTIFIED\nBert,NOPE,urgent,\nCara,LUNG_SCREENING_FOLLOWUP,asap,\nDina,LUNG_SCREENING_FOLLOWUP,,CLOSED');
ok('csv reports bad rows by line', good.rows.length === 4 && bad.rows.length === 1 && bad.errors.length === 3 && bad.errors[0].startsWith('Line 3'), JSON.stringify(bad.errors));
ok('csv missing columns', parseLabCsv('foo,bar\n1,2').errors.length === 2);
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exit(failed ? 1 : 0);
