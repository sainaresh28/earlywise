import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, Printer, ShieldAlert } from 'lucide-react';
import { ApiError, request } from '@/api/http';
import type { Receipt } from '@/api/client';
import { Badge, Button, Card, SectionLabel } from '@/components/ui';
import { PageImage, PHOTOS } from '@/components/kit';

const TYPE: Record<string, string> = { CARE_RECEIVED: 'Care received', INFORMED_DECLINE: 'Informed decline', CLINICALLY_SUPERSEDED: 'Clinically superseded', TRANSFERRED_OUT: 'Transferred out', UNREACHABLE_ESCALATED: 'Unreachable, escalated' };

/** Public page. Anyone with the code can check a closure. It shows no names, contact details or free text. */
export function Verify() {
  const { code = '' } = useParams();
  const [r, setR] = useState<Receipt | null>(null); const [error, setError] = useState<string | null>(null);
  useEffect(() => { request<Receipt>(`/public/receipt/${encodeURIComponent(code)}`, { auth: false }).then(setR).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not check this receipt.')); }, [code]);
  return <div className="mx-auto max-w-3xl px-5 py-12"><SectionLabel>Closure receipt</SectionLabel><h1 className="text-3xl font-bold sm:text-4xl tracking-[-0.03em]">Verify a closed care loop</h1>
    <PageImage src={PHOTOS.closureLoop} alt="A glass ring with a teal check mark beside lab vials" className="mt-6" />
    <p className="mt-5 text-sm leading-6 text-muted">This page re-checks the tamper-evident record of one follow-up right now. It contains no patient names or contact details.</p>
    {error && <Card className="mt-8 p-6"><p className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-5 w-5 text-coral" />Cannot verify</p><p className="mt-2 text-sm text-muted">{error}</p></Card>}
    {!r && !error && <Card className="mt-8 p-6 text-sm text-muted">Checking…</Card>}
    {r && <><Card className={`relative mt-8 overflow-hidden p-6 ${r.valid ? '!border-0 !bg-night text-white' : 'border-coral'}`}><div className="flex items-center gap-3">{r.valid ? <BadgeCheck className="h-8 w-8 text-yellow" /> : <ShieldAlert className="h-8 w-8 text-coral" />}<div><p className="text-xl font-semibold">{r.valid ? 'Verified: the record is intact' : 'Warning: the record does not verify'}</p><p className="text-xs opacity-70">Checked {new Date(r.checkedAt).toLocaleString()} · {r.events} events · signature and hash chain {r.chain.intact ? 'valid' : `broken at event ${(r.chain.firstFailingSeq ?? 0) + 1}`}{r.chain.headMatches ? '' : ' · latest events missing'}</p></div></div></Card>
      <Card className="mt-5 p-6"><div className="grid gap-4 text-sm sm:grid-cols-2"><div><p className="text-xs text-muted">Result type</p><p className="font-semibold">{r.resultType}</p></div><div><p className="text-xs text-muted">Urgency</p><p className="font-semibold">{r.urgency}</p></div><div><p className="text-xs text-muted">Ending</p><p className="font-semibold">{TYPE[r.closureType] ?? r.closureType}</p></div><div><p className="text-xs text-muted">Closed</p><p className="font-semibold">{new Date(r.closedAt).toLocaleString()} · signed by a clinician</p></div></div>
        <p className="mt-6 text-xs font-semibold text-muted">Evidence on record</p><div className="mt-2 flex flex-wrap gap-2">{r.evidence.map((e) => <Badge key={e.key} tone={e.verifiedBySystem ? 'blue' : 'mint'}>{e.key.replace(/_/g, ' ')}{e.verifiedBySystem ? ' · checked by system' : ' · clinician note'}</Badge>)}</div>
        <p className="mt-6 text-xs font-semibold text-muted">Journey</p><ol className="mt-2 space-y-1 text-xs">{r.timeline.map((t, i) => <li key={i} className="flex justify-between border-b border-line py-1.5"><span>{t.stage}</span><span className="text-muted">{t.hoursInStage === null ? 'final' : `${t.hoursInStage} h`}</span></li>)}</ol>
        <p className="mt-6 break-all font-mono text-[10px] text-muted">head hash: {r.headHash}</p></Card>
      <Button variant="outline" className="mt-5 print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4" />Print this receipt</Button></>}
  </div>;
}
