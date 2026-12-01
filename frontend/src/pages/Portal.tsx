import { useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '@/api/http';
import { portal, portalToken, type PortalMe } from '@/api/portal';
import { Button, Card, PillTabs, SectionLabel } from '@/components/ui';
import { PasswordInput } from '@/components/PasswordInput';
import { useMode } from '@/lib/mode';
import { MOCK_PATIENT } from '@/api/portalMock';
import { errText, field, FirstPassword, PatientDashboard, ProfileForm } from '@/pages/PatientDashboard';

/** Patient entry point. Sign in (password, or an emailed code) → first sign-in: choose a password → fill in your details → dashboard. */
export function Portal() {
  const [mode, setMode] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [code, setCode] = useState(''); const [sent, setSent] = useState(false);
  const [typedPassword, setTypedPassword] = useState(''); const [forgot, setForgot] = useState(false); const [newPw, setNewPw] = useState(''); const [newPw2, setNewPw2] = useState('');
  const [me, setMe] = useState<PortalMe | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);

  const isMock = useMode() === 'mock';
  // Switching Mock | Real drops the current patient session, so one mode's data never shows in the other.
  const [auto, setAuto] = useState(isMock);
  // Mock mode skips the sign-in page: the sample patient's dashboard opens straight away.
  useEffect(() => {
    portal.signOut(); setMe(null); setError(null);
    if (!isMock) { setAuto(false); return; }
    setAuto(true); void quickMock().finally(() => setAuto(false));
  }, [isMock]);
  const quickMock = async () => { setBusy(true); setError(null); try { await portal.login(MOCK_PATIENT.email, 'mock'); await load(); } catch (err) { setError(errText(err)); } finally { setBusy(false); } };
  const load = () => portal.me().then((m) => { setMe(m); setError(null); }).catch((e) => { if (e instanceof ApiError && e.status === 401) { portal.signOut(); setMe(null); } else setError(errText(e)); });
  useEffect(() => { if (portalToken()) void load(); }, []);
  useEffect(() => { if (!me || me.account.mustChangePassword || !me.account.profileComplete) return; const t = window.setInterval(() => void load(), 60_000); return () => window.clearInterval(t); }, [me]);
  const signOut = () => { setForgot(false); setNewPw(''); setNewPw2(''); portal.signOut(); setMe(null); setSent(false); setCode(''); setPassword(''); setTypedPassword(''); };

  const signInPassword = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { await portal.login(email, password); setTypedPassword(password); setPassword(''); await load(); } catch (err) { setError(errText(err)); } finally { setBusy(false); } };
  const requestCode = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { await portal.requestCode(email); setSent(true); } catch (err) { setError(errText(err)); } finally { setBusy(false); } };
  const resetPw = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { await portal.resetPassword(email, code, newPw); setForgot(false); setNewPw(''); setNewPw2(''); setCode(''); setSent(false); await load(); } catch (err) { setError(errText(err)); } finally { setBusy(false); } };
  const verify = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { await portal.verify(email, code); await load(); } catch (err) { setError(errText(err)); } finally { setBusy(false); } };

  if (!me && isMock && auto) return <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted sm:py-24" role="status" aria-live="polite">Opening your dashboard…</div>;

  if (!me) return <div className="mx-auto max-w-md px-4 py-10 sm:px-5 sm:py-16"><Card className="relative overflow-hidden p-6 sm:p-8"><SectionLabel>My care</SectionLabel><h1 className="relative text-2xl font-bold tracking-[-0.03em] sm:text-3xl">Your care dashboard</h1><p className="mt-3 text-sm leading-6 text-muted">Sign in with the email address your care team has on file. If this is your first time, use the temporary password from your welcome email.</p>
    <p className="mt-3 flex items-start gap-2 rounded-lg border border-yellow bg-yellow/25 px-3 py-2 text-xs font-semibold leading-5 text-ink"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-[2px] bg-night" />Sign in only. There is no sign up here: your account is created by your respective care team when you are registered.</p>
    {isMock && <div className="mt-4 rounded-xl border border-blue/30 bg-lavender p-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-blue">Mock mode</p><p className="mt-1 text-sm leading-6">Sample patient with synthetic data. Any email and password work, or open the sample patient's dashboard with one tap.</p><Button type="button" className="mt-3 w-full" disabled={busy} onClick={() => void quickMock()}>{busy ? 'Opening…' : `Continue as ${MOCK_PATIENT.firstName} (sample patient)`}</Button></div>}
    {forgot ? (!sent
      ? <form onSubmit={(e) => void requestCode(e)} className="mt-5"><p className="text-sm font-semibold">Reset your password</p><label className="mt-3 block text-xs font-semibold text-muted">Email<input className={field} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><Button type="submit" className="mt-5 w-full" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</Button><button type="button" className="mt-3 w-full text-xs font-semibold text-blue" onClick={() => { setForgot(false); setError(null); }}>Back to sign in</button></form>
      : <form onSubmit={(e) => void resetPw(e)} className="mt-5"><p className="rounded-sm bg-lavender p-3 text-sm">If that email is registered, a code is on its way. It works for 10 minutes. You do not need your old password.</p><label className="mt-4 block text-xs font-semibold text-muted">6-digit code<input className={`${field} text-center font-mono text-xl tracking-[0.4em]`} inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label><label className="mt-4 block text-xs font-semibold text-muted">New password (12+ characters, upper and lower case, a number)<PasswordInput className={field} required minLength={12} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></label><label className="mt-4 block text-xs font-semibold text-muted">Type the new password again<PasswordInput className={field} required autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} /></label>{newPw2 && newPw !== newPw2 && <p className="mt-2 text-xs text-coral">The two passwords are not the same.</p>}<Button type="submit" className="mt-5 w-full" disabled={busy || code.length !== 6 || newPw.length < 12 || newPw !== newPw2}>{busy ? 'Saving…' : 'Set new password and sign in'}</Button><button type="button" className="mt-3 w-full text-xs font-semibold text-blue" onClick={() => { setSent(false); setCode(''); }}>Send a new code</button></form>)
    : <>
    <PillTabs tone="light" className="mt-5" value={mode} onChange={(m) => { setMode(m); setError(null); }} tabs={[{ value: 'password', label: 'Password' }, { value: 'code', label: 'Email me a code' }]} />
    {mode === 'password'
      ? <form onSubmit={(e) => void signInPassword(e)} className="mt-5"><label className="block text-xs font-semibold text-muted">Email<input className={field} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label className="mt-4 block text-xs font-semibold text-muted">Password<PasswordInput className={field} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label><Button type="submit" className="mt-5 w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button><button type="button" className="mt-3 w-full text-xs font-semibold text-blue" onClick={() => { setForgot(true); setSent(false); setCode(''); setError(null); }}>Forgot your password?</button></form>
      : !sent ? <form onSubmit={(e) => void requestCode(e)} className="mt-5"><label className="block text-xs font-semibold text-muted">Email<input className={field} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><Button type="submit" className="mt-5 w-full" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</Button><p className="mt-3 text-[11px] leading-5 text-muted">After signing in with a code you can choose a new password in Settings.</p></form>
        : <form onSubmit={(e) => void verify(e)} className="mt-5"><p className="rounded-sm bg-lavender p-3 text-sm">If that email is registered, a code is on its way. It works for 10 minutes. Check your spam folder too.</p><label className="mt-4 block text-xs font-semibold text-muted">6-digit code<input className={`${field} text-center font-mono text-xl tracking-[0.4em]`} inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label><Button type="submit" className="mt-5 w-full" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</Button><button type="button" className="mt-3 w-full text-xs font-semibold text-blue" onClick={() => { setSent(false); setCode(''); }}>Use a different email or send a new code</button></form>}
    </>}
    {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
    <p className="mt-6 text-[11px] leading-5 text-muted">This is screening information, not a diagnosis. If you feel unwell or this is urgent, contact your clinician or local emergency services.</p></Card></div>;

  // 1. first sign-in: the temporary password must be replaced
  if (me.account.mustChangePassword) return <FirstPassword needCurrent={!me.account.signedInByCode && !typedPassword} knownCurrent={typedPassword || undefined} onDone={() => { setTypedPassword(''); void load(); }} onSignOut={signOut} />;

  // 2. right after that: the patient fills in their own registration details
  if (me.account.hasPassword && !me.account.profileComplete) return <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10"><div className="flex flex-wrap items-end justify-between gap-3"><div><SectionLabel>Step 2 of 2</SectionLabel><h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Your details</h1><p className="mt-1 text-xs text-muted">{me.email}</p></div><Button variant="outline" onClick={signOut}>Sign out</Button></div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}<div className="mt-6"><ProfileForm me={me} firstTime onSaved={() => void load()} /></div></div>;

  // 3. the dashboard
  return <PatientDashboard me={me} reload={() => void load()} onSignOut={signOut} />;
}