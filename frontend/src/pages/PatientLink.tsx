import { Logo } from '@/components/Logo';
import { useEffect, useState } from 'react';
import { request, ApiError } from '@/api/http';
import { useMode } from '@/lib/mode';
import { Check, Languages, Lock, Phone, Volume2, X } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { stallConfig } from '@/config/domain';
import { useParams } from 'react-router-dom';

const enMessages: Record<string, string> = {
  result_heading: 'Your screening follow-up',
  result_body: 'A screening result recommended a follow-up. This is screening information, not a diagnosis.',
  next_step: 'What happens next',
  step_1: 'A care team member will contact you',
  step_2: 'You may need a confirmatory appointment',
  step_3: 'You can ask questions at any time',
  teachback_heading: 'In your own words',
  teachback_instruction: 'Which statement is correct?',
  teachback_correct: 'A follow-up was recommended, and it is not a diagnosis.',
  teachback_wrong_1: 'I definitely have a condition.',
  teachback_wrong_2: 'Nothing needs to happen next.',
  teachback_pass: 'Thank you. Your care team knows you understand.',
  teachback_fail: 'Let us explain again in simpler words. A care team member will reach out.',
  stall_heading: 'What is getting in the way?',
  consent_heading: 'Your information',
  consent_body: 'We use your contact details to support your follow-up. We share only with your care team.',
  consent_revoke: 'Revoke consent',
  talk_to_person: 'Talk to a person',
  language_label: 'Language',
  draft_label: 'draft, pending review',
};

const arMessages: Record<string, string> = {
  result_heading: 'متابعة الفحص الخاص بك',
  result_body: 'أوصت نتيجة الفحص بالمتابعة. هذه معلومات فحص وليست تشخيصاً.',
  next_step: 'ماذا يحدث بعد ذلك',
  step_1: 'سيتواصل معك أحد أعضاء فريق الرعاية',
  step_2: 'قد تحتاج إلى موعد تأكيدي',
  step_3: 'يمكنك طرح الأسئلة في أي وقت',
  teachback_heading: 'بكلماتك الخاصة',
  teachback_instruction: 'أي عبارة صحيحة؟',
  teachback_correct: 'تم التوصية بالمتابعة، وهي ليست تشخيصاً.',
  teachback_wrong_1: 'لدي بالتأكيد حالة صحية.',
  teachback_wrong_2: 'لا يحتاج شيء إلى الخطوة التالية.',
  teachback_pass: 'شكراً لك. فريق الرعاية يعرف أنك تفهم.',
  teachback_fail: 'دعنا نشرح مرة أخرى بكلمات أبسط. سيتواصل معك أحد أعضاء فريق الرعاية.',
  stall_heading: 'ما الذي يعيقك؟',
  consent_heading: 'معلوماتك',
  consent_body: 'نستخدم بيانات الاتصال الخاصة بك لدعم متابعتك. نشاركها فقط مع فريق الرعاية الخاص بك.',
  consent_revoke: 'إبطال الموافقة',
  talk_to_person: 'تحدث إلى شخص',
  language_label: 'اللغة',
  draft_label: 'مسودة، قيد المراجعة',
};

function shuffle<T>(arr: T[]): T[] { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function PatientLink() {
  const { token } = useParams();
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [consent, setConsent] = useState(true);
  const [teachbackAnswered, setTeachbackAnswered] = useState(false);
  const [teachbackPassed, setTeachbackPassed] = useState(false);
  const [stallAnswer, setStallAnswer] = useState<string | null>(null);
  const [readAloud, setReadAloud] = useState(false);
  // Real mode: the link is a signed token. The server decides what the patient sees and checks the teach-back answer.
  const live = useMode() === 'real';
  const [ctx, setCtx] = useState<{ closed: boolean; language: string; consentContact: boolean; reasonCaptured: string | null; teachBack: { options: string[]; passed: boolean; answered: boolean; attempts: number } } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveNote, setLiveNote] = useState<string | null>(null);
  useEffect(() => {
    if (!live || !token) return;
    request<NonNullable<typeof ctx>>(`/public/p/${token}`, { auth: false }).then((c) => { setCtx(c); setLang(c.language === 'Arabic' ? 'ar' : 'en'); setConsent(c.consentContact); setTeachbackAnswered(c.teachBack.answered); setTeachbackPassed(c.teachBack.passed); if (c.reasonCaptured) setStallAnswer(c.reasonCaptured); }).catch((e) => setLoadError(e instanceof ApiError ? e.message : 'This link could not be opened.'));
  }, [live, token]);
  const post = async (path: string, body: unknown) => { try { return await request<Record<string, unknown>>(`/public/p/${token}${path}`, { method: 'POST', body, auth: false }); } catch (e) { setLiveNote(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.'); return null; } };

  const t = lang === 'ar' ? arMessages : enMessages;
  const rtl = lang === 'ar';
  const textFor: Record<string, string> = { correct: t.teachback_correct, wrong_1: t.teachback_wrong_1, wrong_2: t.teachback_wrong_2 };
  const [mockOrder] = useState(() => shuffle(['correct', 'wrong_1', 'wrong_2']));
  const options = (live && ctx ? ctx.teachBack.options : mockOrder).map((key) => ({ key, text: textFor[key] ?? key, correct: key === 'correct' }));

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    if (readAloud) { window.speechSynthesis.cancel(); setReadAloud(false); }
    else { const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'ar' ? 'ar-SA' : 'en-US'; window.speechSynthesis.speak(u); setReadAloud(true); }
  };

  const reasonResponses: Record<string, string> = {
    FEAR_ANXIETY: lang === 'ar' ? 'عرض هادئ ومكالمة ممرضة متاحة.' : 'A calm explanation and a nurse call are available.',
    COST_INSURANCE: lang === 'ar' ? 'معلومات التغطية وعرض منسق مرضى متاح.' : 'Coverage information and a patient navigator offer are available.',
    TIME_WORK: lang === 'ar' ? 'خيارات المساء والاستشارة عن متاحة.' : 'Evening and tele-consult options are available.',
    DIDNT_UNDERSTAND: lang === 'ar' ? 'شرح بلغة بسيطة مع تكرار التحقق.' : 'A plain-language explanation and a repeat teach-back.',
    THOUGHT_NOT_SERIOUS: lang === 'ar' ? 'توضيح أن هذه معلومات فحص وليست تشخيصاً.' : 'Clarifying that this is screening information, not a diagnosis.',
    ACCESS_TRANSPORT: lang === 'ar' ? 'دعم الوصول والنقل متاح.' : 'Access and transport support are available.',
    FAMILY_CULTURAL: lang === 'ar' ? 'احترام سياق الدعم واللغة المفضلة.' : 'Respect for your support context and preferred language.',
    ALREADY_SEEING_OTHER: lang === 'ar' ? 'تنسيق مع فريق الرعاية الحالي.' : 'Coordinate with your existing care team.',
    OTHER: lang === 'ar' ? 'متابعة بشرية متاحة.' : 'A human follow-up is available.',
  };

  if (live && (loadError || !ctx || ctx.closed)) return <div className="flex justify-center bg-mist py-8"><div className="w-full max-w-[420px] px-4"><Card className="p-6"><h1 className="text-xl font-semibold">{loadError ? 'This link cannot be opened' : ctx?.closed ? 'This follow-up is complete' : 'Loading…'}</h1><p className="mt-3 text-sm leading-6 text-muted">{loadError ?? (ctx?.closed ? 'Your care team has closed this follow-up. Thank you.' : 'One moment.')}</p></Card></div></div>;
  return (
    <div className="flex justify-center bg-mist py-8" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-[420px]">
        <div className="mb-4 flex items-center justify-between">
          <Logo to={null} size={34} />
          <label className="flex items-center gap-1 rounded-sm border border-line bg-white px-2 py-1 text-xs">
            <Languages className="h-3 w-3" />
            <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ar')} className="bg-transparent outline-none">
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </label>
        </div>

        {lang === 'ar' && <div className="mb-3"><Badge tone="yellow">{t.draft_label}</Badge></div>}

        <div className="rounded-2xl border-4 border-ink bg-white p-1 shadow-soft">
          <div className="h-[640px] overflow-y-auto rounded-2xl bg-mist p-5">
            <Card className="p-5">
              <div className="flex items-start justify-between">
                <Badge tone="yellow">{lang === 'ar' ? 'متابعة مطلوبة' : 'Follow-up recommended'}</Badge>
                <button onClick={() => speak(t.result_heading + ' ' + t.result_body)} className="rounded-sm p-1.5 text-muted hover:bg-slate" aria-label="Read aloud">
                  <Volume2 className={`h-4 w-4 ${readAloud ? 'text-blue' : ''}`} />
                </button>
              </div>
              <h1 className="mt-6 text-2xl font-semibold leading-tight">{t.result_heading}</h1>
              <p className="mt-3 text-sm leading-6 text-muted">{t.result_body}</p>
              <p className="mt-3 text-xs font-semibold text-blue">{lang === 'ar' ? 'معلومات الفحص، وليست تشخيصاً' : 'Screening information, not a diagnosis'}</p>
            </Card>

            <Card className="mt-4 p-5">
              <h2 className="text-base font-semibold">{t.next_step}</h2>
              <div className="mt-4 space-y-3">
                {[t.step_1, t.step_2, t.step_3].map((step, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-lavender text-[10px] font-bold text-blue">{i + 1}</span>
                    <span className="text-sm text-muted">{step}</span>
                  </div>
                ))}
              </div>
            </Card>

            {!teachbackAnswered && (
              <Card className="mt-4 p-5">
                <h2 className="text-base font-semibold">{t.teachback_heading}</h2>
                <p className="mt-2 text-xs text-muted">{t.teachback_instruction}</p>
                <div className="mt-4 space-y-2">
                  {options.map((opt, i) => (
                    <button key={i} onClick={async () => { if (live) { const r = await post('/teachback', { optionKey: opt.key }); if (!r) return; setTeachbackAnswered(true); setTeachbackPassed(r.passed === true); } else { setTeachbackAnswered(true); setTeachbackPassed(opt.correct); } }}
                      className="w-full rounded-xl border border-line p-3 text-start text-sm hover:border-blue">
                      {opt.text}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {teachbackAnswered && (
              <Card className={`mt-4 p-5 ${teachbackPassed ? 'bg-mint' : 'bg-coral/5'}`}>
                <div className="flex items-center gap-2">
                  {teachbackPassed ? <Check className="h-4 w-4 text-blue" /> : <X className="h-4 w-4 text-coral" />}
                  <p className="text-sm font-semibold">{teachbackPassed ? t.teachback_pass : t.teachback_fail}</p>
                </div>
              </Card>
            )}

            <Card className="mt-4 p-5">
              <h2 className="text-base font-semibold">{t.stall_heading}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {stallConfig.map((reason) => (
                  <button key={reason.reason_key} onClick={async () => { if (live) { if (!(await post('/stall', { reason: reason.reason_key }))) return; } setStallAnswer(reason.reason_key); }}
                    className={`rounded-sm border p-3 text-start text-xs ${stallAnswer === reason.reason_key ? 'border-blue bg-lavender' : 'border-line'}`}>
                    {reason.patient_option_text}
                  </button>
                ))}
              </div>
              {stallAnswer && (
                <div className="mt-4 rounded-xl bg-mist p-3">
                  <p className="text-xs text-muted">{lang === 'ar' ? 'الرد المقترح' : 'Proposed response'}</p>
                  <p className="mt-1 text-sm font-semibold">{reasonResponses[stallAnswer]}</p>
                </div>
              )}
            </Card>

            <Card className="mt-4 p-5">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue" />
                <h2 className="text-sm font-semibold">{t.consent_heading}</h2>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted">{t.consent_body}</p>
              <button onClick={async () => { if (live) { const r = await post('/consent', { contact: !consent }); if (!r) return; } setConsent(!consent); }} className={`mt-3 rounded-sm px-3 py-2 text-xs font-semibold ${consent ? 'border border-line text-muted' : 'bg-coral text-white'}`}>
                {consent ? t.consent_revoke : (lang === 'ar' ? 'استعادة الموافقة' : 'Restore consent')}
              </button>
              {!consent && <p className="mt-2 text-xs text-coral">{lang === 'ar' ? 'تم إبطال الموافقة. لن يتم إرسال المزيد من الرسائل.' : 'Consent revoked. No further messages will be sent.'}</p>}
            </Card>

            <button onClick={async () => { if (live) { const r = await post('/talk', {}); if (r) setLiveNote(lang === 'ar' ? 'سيتواصل معك أحد أعضاء فريق الرعاية.' : 'A care team member will contact you.'); } }} className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-blue p-4 text-sm font-semibold text-white">
              <Phone className="h-4 w-4" /> {t.talk_to_person}
            </button>

            {liveNote && <p role="status" className="mt-3 rounded-sm bg-lavender p-3 text-center text-xs">{liveNote}</p>}
            <p className="mt-4 text-center text-[10px] text-muted">{live ? 'Secure link' : `Token: ${token} · Synthetic patient`}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
