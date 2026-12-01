import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { request, ApiError } from '@/api/http';
import { Badge, Button, Card, SectionLabel } from '@/components/ui';
import { PasswordInput } from '@/components/PasswordInput';
import { Logo, LogoMark } from '@/components/Logo';
import { setMode, useMode } from '@/lib/mode';
import { setSession, useSession, type Session } from '@/lib/session';

const field = 'mt-2 w-full rounded-xl border border-line bg-mist p-3.5 focus:bg-white text-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/20';

export function Login() {
  const mode = useMode();
  const session = useSession();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/ledger';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (mode === 'mock') return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-5 sm:py-16"><Card className="p-6 sm:p-8"><Badge tone="mint">Mock mode</Badge><h1 className="mt-6 text-2xl font-semibold">No sign-in needed</h1><p className="mt-3 text-sm leading-6 text-muted">Mock mode uses synthetic data in your browser. Switch to Real in the top bar to sign in to the live system.</p><div className="mt-6 flex gap-3"><Button onClick={() => nav('/ledger')}>Open the workspace</Button><Button variant="outline" onClick={() => setMode('real')}>Switch to Real</Button></div></Card></div>
  );
  if (session && !session.user.mustChangePassword) return <Navigate to={from} replace />;
  if (session?.user.mustChangePassword) return <ChangePassword session={session} onDone={() => nav(from, { replace: true })} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { setSession(await request<Session>('/auth/login', { method: 'POST', body: { email, password }, auth: false })); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-5 sm:py-16">
      <div className="grid overflow-hidden rounded-2xl border border-line bg-white shadow-soft md:grid-cols-[0.85fr_1.15fr]">
        <div className="bg-violet-night relative hidden flex-col justify-between overflow-hidden p-8 text-white md:flex">
          <Logo size={44} light to={null} className="relative" />
          <div className="relative"><p className="font-display text-3xl font-light leading-tight">Every action is <span className="font-bold">signed and recorded.</span></p><p className="mt-3 max-w-xs text-sm leading-6 text-white/70">Sign in to see which results need an owner next.</p></div>
        </div>
      <div className="p-6 sm:p-10">
        <Logo size={40} to={null} className="mb-5 md:hidden" /><SectionLabel>Live system</SectionLabel>
        <h1 className="text-3xl font-bold sm:text-4xl tracking-[-0.03em]">Sign in</h1>
        <p className="mt-3 text-sm leading-6 text-muted">Use the account your administrator created for you. Everything you do here is recorded in the signed audit trail.</p>
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-yellow bg-yellow/25 px-3 py-2 text-xs font-semibold leading-5 text-ink"><span className="mt-0.5 h-2 w-2 shrink-0 rounded-[2px] bg-night" />Sign in only. There is no sign up here: staff accounts are created by your respective administrator.</p>
        <p className="mt-2 rounded-lg bg-lavender px-3 py-2 text-xs leading-5 text-deep">(For staff only: Care Coordinator, Patient Navigator, Nurse, Clinician, Quality Lead and Administrator. Patients sign in from <a href="/my-care" className="font-semibold text-blue underline-offset-2 hover:underline">Patient sign-in</a>.)</p>
        <form onSubmit={(e) => void submit(e)} className="mt-6">
          <label className="block text-xs font-semibold text-muted">Email<input className={field} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="mt-4 block text-xs font-semibold text-muted">Password<PasswordInput className={field} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm text-ink">{error}</p>}
          <Button type="submit" disabled={busy} className="mt-6 w-full"><LockKeyhole className="h-4 w-4" />{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
      </div>
      </div>
    </div>
  );
}

export function ChangePassword({ session, onDone }: { session: Session; onDone: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { setSession(await request<Session>('/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } })); onDone(); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not change the password.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-5 sm:py-16"><Card className="p-6 sm:p-8">
      <LogoMark size={44} className="mb-5" /><SectionLabel>First sign-in</SectionLabel><h1 className="text-2xl font-semibold">Choose a new password</h1>
      <p className="mt-3 text-sm leading-6 text-muted">Hello {session.user.name}. Replace your temporary password. Use 12 or more characters with upper case, lower case and a number.</p>
      <form onSubmit={(e) => void submit(e)} className="mt-6">
        <label className="block text-xs font-semibold text-muted">Temporary password<PasswordInput className={field} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label className="mt-4 block text-xs font-semibold text-muted">New password<PasswordInput className={field} autoComplete="new-password" minLength={12} required value={next} onChange={(e) => setNext(e.target.value)} /></label>
        {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm">{error}</p>}
        <Button type="submit" disabled={busy} className="mt-6 w-full">{busy ? 'Saving…' : 'Save and continue'}</Button>
      </form>
    </Card></div>
  );
}