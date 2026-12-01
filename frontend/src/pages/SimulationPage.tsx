import { useState } from 'react';
import { BarChart3, Download, Play, RotateCcw, Sliders, TriangleAlert } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ChartTooltip, gridProps, gridPropsV } from '@/components/chart';
import { paramsFromDefaults, paramsToParamList, type SimParams } from '@/config/sim';
import { runSimulation, type SimResults } from '@/simulation/engine';
import { Badge, Button, Card, SectionLabel } from '@/components/ui';
import { useWorkspaceRole } from '@/lib/role';

function fmtPct(value: number): string { return `${(value * 100).toFixed(1)}%`; }
function fmtHours(hours: number): string { if (hours < 48) return `${Math.round(hours)}h`; return `${(hours / 24).toFixed(1)}d`; }

const metricLabels: Record<string, string> = {
  loopClosureRate: 'Loop Closure Rate', verifiedClosureRate: 'Verified closure rate',
  medianTimeToNotify: 'Median time to notify', medianTimeToReview: 'Median time to review',
  medianTimeToReferral: 'Median time to referral', medianTimeToAppointment: 'Median time to appointment',
  medianTimeToClosure: 'Median time to closure', p90TimeToClosure: '90th percentile closure',
  referralCompletion: 'Referral completion', unresolved30: 'Unresolved at 30 days', unresolved90: 'Unresolved at 90 days',
};

function MetricRow({ label, baseline, system, format }: { label: string; baseline: number; system: number; format: (v: number) => string }) {
  return <div className="grid grid-cols-3 items-center border-b border-line py-3 text-sm last:border-0">
    <span className="text-muted">{label}</span>
    <span className="text-center font-semibold text-coral">{format(baseline)} <span className="text-[10px] font-normal text-muted">simulated</span></span>
    <span className="text-center font-semibold text-blue">{format(system)} <span className="text-[10px] font-normal text-muted">simulated</span></span>
  </div>;
}

export function Simulation() {
  const role = useWorkspaceRole();
  const [seed, setSeed] = useState('earlywise-2026');
  const [params, setParams] = useState<SimParams>(paramsFromDefaults());
  const [results, setResults] = useState<SimResults | null>(null);
  const [running, setRunning] = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);

  const run = () => {
    setRunning(true);
    setTimeout(() => {
      setResults(runSimulation(seed, params));
      setRunning(false);
    }, 50);
  };

  const updateParam = (key: keyof SimParams, value: number) => setParams((p) => ({ ...p, [key]: value }));

  const downloadJson = () => {
    if (!results) return;
    const blob = new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `earlywise-simulation-${seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const equityData = results?.equity.map((e) => ({ group: e.group, baseline: e.baselineClosure * 100, system: e.systemClosure * 100 })) ?? [];
  const stallData = results?.stallReasons.filter((s) => s.baseline > 0).map((s) => ({ reason: s.reason.replace(/_/g, ' '), baseline: s.baseline, system: s.system })) ?? [];
  const largestGap = results?.equity.filter((e) => e.type === 'language').sort((a, b) => b.gap - a.gap)[0];

  if (role === 'Administrator') return <div><SectionLabel>Configuration workspace</SectionLabel><h2 className="text-2xl font-semibold sm:text-3xl">Impact Simulation</h2><p className="mt-2 text-sm text-muted">Administrator view is limited to configuration surfaces.</p></div>;

  return (
    <div>
      <SectionLabel>Impact Simulation / synthetic</SectionLabel>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold sm:text-3xl">Baseline versus with-system</h2>
          <p className="mt-2 text-sm text-muted">Every figure is simulated. Same seed and parameters reproduce identical numbers.</p>
        </div>
        {results && <Button variant="outline" onClick={downloadJson}><Download className="h-4 w-4" /> Download JSON</Button>}
      </div>

      <Card className="mt-7 p-6">
        <div className="grid gap-5 md:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="block"><span className="text-xs font-semibold text-muted">Seed</span><input value={seed} onChange={(e) => setSeed(e.target.value)} className="mt-2 w-full rounded-xl border border-line bg-mist p-3.5 focus:bg-white text-sm" /></label>
          <label className="block"><span className="text-xs font-semibold text-muted">Cohort size</span><input type="number" value={params.cohortSize} onChange={(e) => updateParam('cohortSize', Number(e.target.value))} className="mt-2 w-full rounded-xl border border-line bg-mist p-3.5 focus:bg-white text-sm" /></label>
          <div>
            <span className="text-xs font-semibold text-muted">Urgency mix</span>
            <div className="mt-2 flex gap-2 text-xs">
              <Badge tone="coral">Urgent {(params.urgentMix * 100).toFixed(0)}%</Badge>
              <Badge tone="yellow">Priority {(params.priorityMix * 100).toFixed(0)}%</Badge>
              <Badge tone="mint">Routine {(params.routineMix * 100).toFixed(0)}%</Badge>
            </div>
            <input type="range" min="0" max="1" step="0.05" value={params.urgentMix} onChange={(e) => { const u = Number(e.target.value); updateParam('urgentMix', u); updateParam('priorityMix', Math.max(0.1, 1 - u - 0.5)); updateParam('routineMix', 1 - u - Math.max(0.1, 1 - u - 0.5)); }} className="mt-3 w-full" />
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={run} disabled={running}><Play className="h-4 w-4" /> {running ? 'Running...' : 'Run'}</Button>
            <Button variant="outline" onClick={() => { setParams(paramsFromDefaults()); setResults(null); }}><RotateCcw className="h-4 w-4" /></Button>
          </div>
        </div>
        <button onClick={() => setShowAssumptions(!showAssumptions)} className="mt-4 flex items-center gap-2 text-xs font-semibold text-blue">
          <Sliders className="h-3.5 w-3.5" /> {showAssumptions ? 'Hide' : 'Show'} assumptions ({paramsToParamList(params).length} parameters)
        </button>
        {showAssumptions && (
          <div className="mt-4 overflow-x-auto border-t border-line pt-4">
            <table className="w-full min-w-[700px] text-start text-xs">
              <thead><tr className="text-muted"><th className="p-2">Parameter</th><th className="p-2">Value</th><th className="p-2">Unit</th><th className="p-2">Source</th><th className="p-2">Confidence</th><th className="p-2">Edit</th></tr></thead>
              <tbody>
                {paramsToParamList(params).map((p) => {
                  const key = (Object.keys(params) as (keyof SimParams)[]).find((k) => k.toLowerCase().includes(p.param_key.split('_')[0]));
                  return <tr key={p.param_key} className="border-t border-line">
                    <td className="p-2 font-medium">{p.param_key}</td>
                    <td className="p-2"><input type="number" step="0.01" value={p.value} onChange={(e) => key && updateParam(key, Number(e.target.value))} className="w-20 rounded-sm border border-line p-1" /></td>
                    <td className="p-2 text-muted">{p.unit}</td>
                    <td className="p-2 text-muted">{p.source_id}</td>
                    <td className="p-2"><Badge tone="yellow">{p.confidence}</Badge></td>
                    <td className="p-2 text-muted">{p.notes}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {results && (
        <>
          <div className="mt-7 grid gap-4 lg:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="font-semibold">Results comparison</h3>
                <BarChart3 className="h-4 w-4 text-blue" />
              </div>
              <div className="mt-2 grid grid-cols-3 border-b border-line pb-2 bg-mist text-[11px] font-semibold text-muted">
                <span>Metric</span><span className="text-center">Baseline</span><span className="text-center">With-system</span>
              </div>
              <MetricRow label={metricLabels.loopClosureRate} baseline={results.baseline.loopClosureRate} system={results.system.loopClosureRate} format={fmtPct} />
              <MetricRow label={metricLabels.verifiedClosureRate} baseline={results.baseline.verifiedClosureRate} system={results.system.verifiedClosureRate} format={fmtPct} />
              <MetricRow label={metricLabels.referralCompletion} baseline={results.baseline.referralCompletion} system={results.system.referralCompletion} format={fmtPct} />
              <MetricRow label={metricLabels.medianTimeToNotify} baseline={results.baseline.medianTimeToNotify} system={results.system.medianTimeToNotify} format={fmtHours} />
              <MetricRow label={metricLabels.medianTimeToReview} baseline={results.baseline.medianTimeToReview} system={results.system.medianTimeToReview} format={fmtHours} />
              <MetricRow label={metricLabels.medianTimeToReferral} baseline={results.baseline.medianTimeToReferral} system={results.system.medianTimeToReferral} format={fmtHours} />
              <MetricRow label={metricLabels.medianTimeToAppointment} baseline={results.baseline.medianTimeToAppointment} system={results.system.medianTimeToAppointment} format={fmtHours} />
              <MetricRow label={metricLabels.medianTimeToClosure} baseline={results.baseline.medianTimeToClosure} system={results.system.medianTimeToClosure} format={fmtHours} />
              <MetricRow label={metricLabels.p90TimeToClosure} baseline={results.baseline.p90TimeToClosure} system={results.system.p90TimeToClosure} format={fmtHours} />
              <MetricRow label={metricLabels.unresolved30} baseline={results.baseline.unresolved30} system={results.system.unresolved30} format={fmtPct} />
              <MetricRow label={metricLabels.unresolved90} baseline={results.baseline.unresolved90} system={results.system.unresolved90} format={fmtPct} />
              <MetricRow label="Escalations" baseline={results.baseline.escalations} system={results.system.escalations} format={(v) => String(Math.round(v))} />
              <MetricRow label="False escalations" baseline={results.baseline.falseEscalations} system={results.system.falseEscalations} format={(v) => String(Math.round(v))} />
            </Card>

            <div className="space-y-4">
              <Card className="p-6">
                <h3 className="font-semibold">Closure rate comparison</h3>
                <p className="mt-1 text-xs text-muted">simulated</p>
                <div className="mt-4 h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[{ name: 'Baseline', rate: results.baseline.loopClosureRate * 100 }, { name: 'With-system', rate: results.system.loopClosureRate * 100 }]}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5E7685' }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#5E7685' }} tickLine={false} axisLine={false} unit="%" />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(26,111,143,0.06)' }} />
                      <Bar dataKey="rate" radius={[10, 10, 0, 0]}>
                        <Cell fill="var(--coral)" />
                        <Cell fill="var(--blue)" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-6">
                <h3 className="font-semibold">Equity view</h3>
                <p className="mt-1 text-xs text-muted">Closure rate by language group and literacy · simulated</p>
                {largestGap && <div className="mt-3 rounded-xl bg-yellow/25 p-3 text-xs"><strong>Largest gap:</strong> {largestGap.group} — {(largestGap.gap * 100).toFixed(1)}pp difference</div>}
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={equityData} layout="vertical">
                      <CartesianGrid {...gridPropsV} />
                      <XAxis type="number" tick={{ fontSize: 10, fill: '#5E7685' }} tickLine={false} axisLine={false} unit="%" />
                      <YAxis type="category" dataKey="group" tick={{ fontSize: 10, fill: '#5E7685' }} tickLine={false} axisLine={false} width={90} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(26,111,143,0.06)' }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                      <Bar dataKey="baseline" name="Baseline" fill="var(--coral)" radius={[0, 10, 10, 0]} />
                      <Bar dataKey="system" name="With-system" fill="var(--blue)" radius={[0, 10, 10, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>

          <Card className="mt-4 p-6">
            <h3 className="font-semibold">Stall reason distribution</h3>
            <p className="mt-1 text-xs text-muted">simulated · baseline leaks vs with-system leaks</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stallData}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="reason" tick={{ fontSize: 9, fill: '#5E7685' }} tickLine={false} axisLine={false} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 10, fill: '#5E7685' }} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(26,111,143,0.06)' }} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  <Bar dataKey="baseline" name="Baseline" fill="var(--coral)" radius={[10, 10, 0, 0]} />
                  <Bar dataKey="system" name="With-system" fill="var(--blue)" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="mt-4 p-6">
            <h3 className="font-semibold">Sensitivity analysis</h3>
            <p className="mt-1 text-xs text-muted">Effect on closure rate when each recovery parameter varies by ±50% · simulated</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[500px] text-start text-sm">
                <thead><tr className="border-b border-line text-xs uppercase tracking-[0.1em] text-muted"><th className="p-3">Parameter</th><th className="p-3 text-center">−50%</th><th className="p-3 text-center">Baseline</th><th className="p-3 text-center">+50%</th></tr></thead>
                <tbody>
                  {results.sensitivity.map((s) => <tr key={s.param} className="border-b border-line last:border-0">
                    <td className="p-3">{s.param}</td>
                    <td className="p-3 text-center font-semibold text-coral">{fmtPct(s.minus50)}</td>
                    <td className="p-3 text-center font-semibold">{fmtPct(s.baseline)}</td>
                    <td className="p-3 text-center font-semibold text-blue">{fmtPct(s.plus50)}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="mt-4 border-coral/40 bg-coral/5 p-6">
            <div className="flex items-start gap-3">
              <TriangleAlert className="h-5 w-5 shrink-0 text-coral" />
              <div>
                <h3 className="font-semibold">What this does not prove</h3>
                <p className="mt-2 text-sm leading-6 text-muted">Results demonstrate the mechanism, not real-world effectiveness. Simulation does not prove clinical outcomes, equity impact, or performance in a real care setting.</p>
              </div>
            </div>
          </Card>
        </>
      )}

      {!results && (
        <Card className="mt-7 p-12 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-blue" />
          <h3 className="mt-4 text-lg font-semibold">Run the simulation</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Press Run to compare baseline versus with-system outcomes on {params.cohortSize.toLocaleString()} synthetic cases.</p>
        </Card>
      )}
    </div>
  );
}
