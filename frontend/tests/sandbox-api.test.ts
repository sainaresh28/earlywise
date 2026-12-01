import { api, mockQueueFilter } from '@/api/client';
import { advanceClock, resetClock, simNow } from '@/lib/simClock';
import { calculateSla, isResultDelayed } from '@/domain/sla';
import { deriveTimeline } from '@/domain/engine';
import { isDocumentedClosure } from '@/domain/closure';

let failed = 0;
const ok = (name: string, cond: boolean, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!cond) failed++; };
const patient = (name: string) => ({ name, language: 'English', preferredChannel: 'email' as const, literacy: 'standard' as const, ageBand: 'unknown', consentContact: true });

(async () => {
  const seeded = await api().listCases();
  const breachedSeed = seeded.filter((c) => calculateSla(c).status === 'breached').length;
  ok('seed data is realistic (some, not most, clocks breached)', seeded.length === 200 && breachedSeed < seeded.length * 0.4 && breachedSeed > 10, `${breachedSeed}/200 breached`);

  let threw = false; try { await api().createCase({ resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', patient: patient('') }); } catch { threw = true; }
  ok('blank name rejected', threw);

  const c = await api().createCase({ resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', awaitingResult: true, resultExpectedInHours: 24, patient: patient('Sandbox One') });
  ok('mock createCase returns a lab case', c.lab === true && c.id === 'EW-1043' && c.owner !== undefined, c.id);
  ok('new case is in the ledger', (await api().listCases())[0].id === c.id);
  ok('not delayed yet', !(await api().queue('delayed')).some((x) => x.id === c.id));
  advanceClock(25);
  ok('clock advance moves simNow', simNow().getTime() - Date.now() >= 24.9 * 3600000);
  ok('delayed queue picks it up after the clock moves', (await api().queue('delayed')).some((x) => x.id === c.id));
  ok('urgent queue includes it', (await api().queue('urgent')).some((x) => x.id === c.id));
  ok('delayed flag', isResultDelayed((await api().getCase(c.id))!));

  let blocked = false; try { await api().transition(c.id, { to: 'PATIENT_NOTIFIED' }); } catch (e: any) { blocked = /result has arrived/.test(e.message); }
  ok('cannot advance a case whose result has not arrived', blocked);

  const r = await api().resultReceived(c.id);
  ok('result received starts the stage clock at simulated now', Math.abs(new Date(r.currentStageStartedAt).getTime() - simNow().getTime()) < 5000 && r.pendingResult?.receivedAt !== undefined);
  ok('delay history archived', (r.engineLog ?? []).some((e) => e.key.endsWith('RESULT_DELAYED')));
  ok('no longer in delayed queue', !(await api().queue('delayed')).some((x) => x.id === c.id));

  const walk: any[] = ['PATIENT_NOTIFIED', 'PATIENT_ACKNOWLEDGED', 'CLINICIAN_REVIEWED'];
  for (const to of walk) await api().transition(c.id, { to });
  await api().transition(c.id, { to: 'REFERRAL_MADE', reason: 'Confirmatory testing not needed' });
  for (const to of ['REFERRAL_ACCEPTED', 'APPOINTMENT_BOOKED'] as const) await api().transition(c.id, { to });
  const booked = (await api().getCase(c.id))!;
  ok('booking creates an appointment', booked.stage === 'APPOINTMENT_BOOKED' && !!booked.appointmentAt);
  ok('appointment reminders appear on the timeline', deriveTimeline(booked, simNow()).some((e) => e.key.endsWith('APPT_DAY_BEFORE')));
  await api().transition(c.id, { to: 'APPOINTMENT_ATTENDED' }); await api().transition(c.id, { to: 'CARE_STARTED' });
  const atEnd = (await api().getCase(c.id))!;
  ok('appointment cleared after the visit', atEnd.appointmentAt === undefined);

  let refused = false; try { await api().close(c.id, { type: 'CARE_RECEIVED', evidence: [{ key: 'attendance_record' }, { key: 'care_start_record' }], attachedKeys: ['attendance_record'] } as any); } catch { refused = true; }
  ok('closure refused when evidence is incomplete', refused);
  const closed = await api().close(c.id, { type: 'CARE_RECEIVED', evidence: [{ key: 'attendance_record' }, { key: 'care_start_record' }], attachedKeys: ['attendance_record', 'care_start_record'] } as any);
  ok('closure accepted with full evidence and recorded', closed.stage === 'CLOSED' && closed.closure?.type === 'CARE_RECEIVED' && isDocumentedClosure(closed));
  ok('closure event on timeline', deriveTimeline(closed, simNow()).some((e) => e.kind === 'closure' && e.fired));
  ok('full history kept (delay, stage events and closure)', deriveTimeline(closed, simNow()).filter((e) => e.fired).length >= 4);

  resetClock();
  const c2 = await api().createCase({ resultTypeKey: 'LUNG_SCREENING_FOLLOWUP', stage: 'PATIENT_NOTIFIED', stageHoursAgo: 0, patient: patient('Sandbox Two') });
  ok('second id increments', c2.id === 'EW-1044');
  console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(2); });
