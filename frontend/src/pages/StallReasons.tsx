import { ChartTooltip, gridProps } from '@/components/chart';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { Card, SectionLabel } from '@/components/ui';
import { stallConfig } from '@/config/domain';
import { useQuery } from '@tanstack/react-query';
import { request } from '@/api/http';
import { useCases, useEnabled, useKey } from '@/hooks/data';
import { useMode } from '@/lib/mode';

interface LiveReasons { byResult: Record<string, number | null | string>[]; byLanguage: Record<string, number | null | string>[]; resultTypes: string[]; languages: string[] }
const liveRows = (rows: LiveReasons['byResult']) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === 'reason' ? String(v).replace(/_/g, ' ') : (typeof v === 'number' ? v : 0)])));

const mockResultTypes = ['Breast screening follow-up', 'Colorectal screening follow-up', 'Lung screening follow-up'];
const mockLanguages = ['English', 'Arabic', 'Spanish', 'Mandarin', 'French'];

function suppress(count: number): boolean { return count < 5; }

export function StallReasons() {
  const mode = useMode(); const enabled = useEnabled(); const { data: cases = [] } = useCases();
  const live = useQuery({ queryKey: useKey('reasons'), enabled: mode === 'real' && enabled, queryFn: () => request<LiveReasons>('/metrics/reasons') }).data;
  const resultTypes = live?.resultTypes ?? mockResultTypes; const languages = live?.languages ?? mockLanguages;
  const stalled = cases.filter((c) => c.stallReason);

  const byReasonAndResult = live ? liveRows(live.byResult) : stallConfig.map((reason) => {
    const row: Record<string, number | string> = { reason: reason.reason_key.replace(/_/g, ' ') };
    resultTypes.forEach((rt) => {
      const count = stalled.filter((c) => c.stallReason === reason.reason_key && c.resultTypeName === rt).length;
      row[rt] = suppress(count) ? 0 : count;
    });
    return row;
  });

  const byReasonAndLanguage = live ? liveRows(live.byLanguage) : stallConfig.map((reason) => {
    const row: Record<string, number | string> = { reason: reason.reason_key.replace(/_/g, ' ') };
    languages.forEach((lang) => {
      const count = stalled.filter((c) => c.stallReason === reason.reason_key && c.language === lang).length;
      row[lang] = suppress(count) ? 0 : count;
    });
    return row;
  });

  const colors = ['var(--blue)', 'var(--coral)', 'var(--yellow)'];
  const langColors = ['var(--blue)', 'var(--coral)', 'var(--yellow)', 'var(--mint)', 'var(--lilac)'];

  return (
    <div>
      <SectionLabel>Stall Analysis / quality view</SectionLabel>
      <h2 className="text-2xl font-semibold sm:text-3xl">Stall reason distribution</h2>
      <p className="mt-2 text-sm text-muted">Why patients go quiet, by result type and language group. Small-cell suppression applied. {mode === 'real' ? 'Live data.' : 'All data is synthetic.'}</p>

      <div className="mt-5 rounded-xl bg-yellow/25 p-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-yellow" />
          <p className="text-xs text-muted">Aggregates with fewer than 5 cases show as zero and are suppressed. No individual clinician or patient is ever shown.</p>
        </div>
      </div>

      <Card className="mt-5 p-6">
        <div className="flex items-center gap-2"><BarChart3 className="h-4 w-4 text-blue" /><h3 className="font-semibold">By result type</h3></div>
        <p className="mt-1 text-xs text-muted">{mode === 'real' ? 'live' : 'simulated · synthetic cases'}</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byReasonAndResult}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="reason" tick={{ fontSize: 9, fill: '#5E7685' }} tickLine={false} axisLine={false} angle={-20} textAnchor="end" height={70} />
              <YAxis tick={{ fontSize: 10, fill: '#5E7685' }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(26,111,143,0.06)' }} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} />
              {resultTypes.map((rt, i) => <Bar key={rt} dataKey={rt} fill={colors[i]} radius={[10, 10, 0, 0]} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-4 p-6">
        <div className="flex items-center gap-2"><BarChart3 className="h-4 w-4 text-blue" /><h3 className="font-semibold">By language group</h3></div>
        <p className="mt-1 text-xs text-muted">{mode === 'real' ? 'live · small-cell suppressed' : 'simulated · synthetic cases · small-cell suppressed'}</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byReasonAndLanguage}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="reason" tick={{ fontSize: 9, fill: '#5E7685' }} tickLine={false} axisLine={false} angle={-20} textAnchor="end" height={70} />
              <YAxis tick={{ fontSize: 10, fill: '#5E7685' }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(26,111,143,0.06)' }} />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, paddingTop: 8 }} />
              {languages.map((lang, i) => <Bar key={lang} dataKey={lang} fill={langColors[i]} radius={[10, 10, 0, 0]} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-4 p-6">
        <h3 className="font-semibold">Reason key</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stallConfig.map((reason) => (
            <div key={reason.reason_key} className="rounded-xl border border-line p-4">
              <p className="text-xs font-semibold text-blue">{reason.reason_key.replace(/_/g, ' ')}</p>
              <p className="mt-2 text-xs text-muted">{reason.patient_option_text}</p>
              <p className="mt-2 text-xs text-muted">→ {reason.rationale}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
