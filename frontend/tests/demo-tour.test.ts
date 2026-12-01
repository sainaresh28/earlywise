(globalThis as unknown as { location: { origin: string } }).location = { origin: 'http://demo.local' };
import { enterDemo } from '@/lib/mode';
import { setDemoSession } from '@/lib/session';
import { request, setDemoTransport } from '@/api/http';
import { demoRequest, PEOPLE, demoDb } from '@/demo/backend';
import { STEPS, story, CHAPTERS, type Ctx, type Who } from '@/demo/steps';

const as = (who: Who) => setDemoSession(who in PEOPLE ? { accessToken: 'd', refreshToken: 'd', user: { ...PEOPLE[who as keyof typeof PEOPLE]!, mustChangePassword: false, telegramLinked: true, notifyEmail: true, notifyTelegram: true } } : null);
async function main() {
  enterDemo(); setDemoTransport(demoRequest);
  const ctx: Ctx = { call: async (who, path, opts) => { as(who); return request(path, opts) as never; } };
  let failed = 0;
  for (let n = 0; n < STEPS.length; n++) {
    const st = STEPS[n]!;
    try { if (st.run) await st.run(ctx); if (st.effect) await st.effect(ctx); } catch (e) { failed++; console.log('FAIL step', n, st.title, '->', (e as Error).message); }
  }
  const a = demoDb().get(story.a); const b = demoDb().get(story.b);
  console.log('Act 1 case', a.id, a.stage, 'closed:', Boolean(a.closure), '| stall:', a.stallReason, '| audit events:', a.trail.length);
  console.log('Act 2 case', b.id, b.stage, 'closed:', Boolean(b.closure), '| audit events:', b.trail.length);
  const bad = [a, b].filter((x) => x.stage !== 'CLOSED'); if (bad.length) { failed++; console.log('FAIL: not closed', bad.map((x) => x.id)); }
  console.log('chapters', CHAPTERS.length, 'steps', STEPS.length, 'steps per chapter', CHAPTERS.map((_, i) => STEPS.filter((s) => s.chapter === i).length).join('/'));
  console.log(failed ? `${failed} PROBLEMS` : 'TOUR DATA FLOW OK'); process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error('CRASH', e); process.exit(1); });
