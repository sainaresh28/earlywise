import { useState } from 'react';
import { Copy } from 'lucide-react';

/** Shown once, right after a patient is registered: what was sent and the temporary password. */
export function AccessPanel({ access, email }: { access: { temporaryPassword: string; emailed: boolean }; email?: string | null }) {
  const [copied, setCopied] = useState(false);
  return <div className="mt-5 space-y-3 text-sm"><p className={`rounded-xl p-3 ${access.emailed ? 'bg-mint' : 'bg-yellow/30'}`}>{access.emailed ? `A welcome email with sign-in details was sent to ${email ?? 'the patient'}.` : 'Nothing was emailed because the patient has not agreed to be contacted. Give them the details below yourself.'}</p>
    <div className="rounded-xl bg-mist p-4"><p className="text-xs font-semibold text-muted">Temporary password (shown once)</p><div className="mt-1 flex items-center gap-2"><code className="break-all text-base font-semibold">{access.temporaryPassword}</code><button type="button" aria-label="Copy password" className="text-blue" onClick={() => { void navigator.clipboard?.writeText(access.temporaryPassword); setCopied(true); }}><Copy className="h-4 w-4" /></button>{copied && <span className="text-xs text-muted">Copied</span>}</div></div>
    <p className="text-xs leading-5 text-muted">The patient signs in at <b>My care</b>, chooses their own password, then fills in their personal details. You can send a new temporary password later from the patient list.</p></div>;
}
