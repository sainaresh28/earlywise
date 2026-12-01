import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { request } from '@/api/http';
import { useEnabled, useKey } from '@/hooks/data';
import { useMode } from '@/lib/mode';
import { AlertTriangle, Filter, TrendingDown } from 'lucide-react';
import { ReactFlow, Background, Controls, type Edge, type Node, MarkerType } from 'reactflow';
import 'reactflow/dist/style.css';
import { Badge, Card, SectionLabel } from '@/components/ui';

interface HandoffEdge { from: string; to: string; label: string; median: number; p90: number; leakPct: number; cases: number; }

const mockEdges: HandoffEdge[] = [
  { from: 'screening', to: 'lab', label: 'Result issued', median: 2, p90: 6, leakPct: 5, cases: 180 },
  { from: 'lab', to: 'primary', label: 'Result to review', median: 18, p90: 48, leakPct: 12, cases: 165 },
  { from: 'primary', to: 'specialist', label: 'Referral', median: 72, p90: 168, leakPct: 22, cases: 140 },
  { from: 'specialist', to: 'hospital', label: 'Acceptance', median: 48, p90: 120, leakPct: 8, cases: 110 },
  { from: 'hospital', to: 'closure', label: 'Care to closure', median: 120, p90: 336, leakPct: 4, cases: 95 },
];

const nodes: Node[] = [
  { id: 'screening', position: { x: 0, y: 200 }, data: { label: 'Screening program' }, type: 'input', style: { background: 'var(--lavender)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
  { id: 'lab', position: { x: 220, y: 80 }, data: { label: 'Laboratory' }, style: { background: 'var(--lavender)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
  { id: 'primary', position: { x: 220, y: 320 }, data: { label: 'Primary care' }, style: { background: 'var(--lavender)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
  { id: 'specialist', position: { x: 460, y: 200 }, data: { label: 'Specialist' }, style: { background: 'var(--yellow)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
  { id: 'hospital', position: { x: 700, y: 120 }, data: { label: 'Hospital' }, style: { background: 'var(--lavender)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
  { id: 'closure', position: { x: 700, y: 280 }, data: { label: 'Verified closure' }, type: 'output', style: { background: 'var(--mint)', border: '1px solid var(--line)', borderRadius: '10px', padding: '8px 16px', fontSize: '12px', fontWeight: 600 } },
];

function suppress(count: number): boolean { return count < 5; }

export function LatencyMap() {
  const [resultType, setResultType] = useState('all');
  const [urgency, setUrgency] = useState('all');
  const [language, setLanguage] = useState('all');
  const [timeWindow, setTimeWindow] = useState('30d');
  const mode = useMode(); const enabled = useEnabled();
  const liveQ = useQuery({ queryKey: useKey('latency', urgency), enabled: mode === 'real' && enabled, refetchInterval: 60_000, queryFn: () => request<{ handoffs: { key: string; label: string; cases: number; median: number | null; p90: number | null; leakPct: number | null }[] }>(`/metrics/latency-map${['urgent', 'priority', 'routine'].includes(urgency) ? `?urgency=${urgency}` : ''}`) });
  const ids: Record<string, [string, string]> = { issue: ['screening', 'lab'], review: ['lab', 'primary'], referral: ['primary', 'specialist'], acceptance: ['specialist', 'hospital'], closure: ['hospital', 'closure'] };
  const edges: HandoffEdge[] = mode === 'real' ? (liveQ.data?.handoffs ?? []).map((h) => ({ from: ids[h.key]![0], to: ids[h.key]![1], label: h.label, median: h.median ?? 0, p90: h.p90 ?? 0, leakPct: h.leakPct ?? 0, cases: h.cases })) : mockEdges;

  const rfEdges: Edge[] = edges.map((e) => {
    const tooSmall = suppress(e.cases);
    const leakWeight = e.leakPct > 15 ? 'var(--coral)' : e.leakPct > 8 ? 'var(--yellow)' : 'var(--blue)';
    return {
      id: `${e.from}-${e.to}`,
      source: e.from,
      target: e.to,
      label: tooSmall ? 'Insufficient data' : `${e.median}h med · ${e.leakPct}% leak`,
      labelStyle: { fontSize: 10, fill: 'var(--muted)' },
      labelBgStyle: { fill: 'white' },
      animated: e.leakPct > 10,
      style: { stroke: leakWeight, strokeWidth: Math.max(1, e.leakPct / 5) },
      markerEnd: { type: MarkerType.ArrowClosed, color: leakWeight },
    };
  });

  const ranked = [...edges].sort((a, b) => b.leakPct - a.leakPct);

  return (
    <div>
      <SectionLabel>Delay Map / quality view</SectionLabel>
      <h2 className="text-2xl font-semibold sm:text-3xl">Where are we losing patients?</h2>
      <p className="mt-2 text-sm text-muted">A blameless view of handoffs between organizations. {mode === 'real' ? 'Live data, aggregated.' : 'All data is synthetic and aggregated.'}</p>

      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Filter className="h-4 w-4 text-muted" />
          <label className="flex items-center gap-2 text-xs"><span className="text-muted">Result type</span><select value={resultType} onChange={(e) => setResultType(e.target.value)} className="rounded-lg border border-line bg-mist px-3 py-2 text-xs"><option value="all">All</option><option>Breast</option><option>Colorectal</option><option>Lung</option></select></label>
          <label className="flex items-center gap-2 text-xs"><span className="text-muted">Urgency</span><select value={urgency} onChange={(e) => setUrgency(e.target.value)} className="rounded-lg border border-line bg-mist px-3 py-2 text-xs"><option value="all">All</option><option>Urgent</option><option>Priority</option><option>Routine</option></select></label>
          <label className="flex items-center gap-2 text-xs"><span className="text-muted">Language</span><select value={language} onChange={(e) => setLanguage(e.target.value)} className="rounded-lg border border-line bg-mist px-3 py-2 text-xs"><option value="all">All</option><option>English</option><option>Arabic</option><option>Spanish</option></select></label>
          <label className="flex items-center gap-2 text-xs"><span className="text-muted">Window</span><select value={timeWindow} onChange={(e) => setTimeWindow(e.target.value)} className="rounded-lg border border-line bg-mist px-3 py-2 text-xs"><option value="7d">7 days</option><option value="30d">30 days</option><option value="90d">90 days</option></select></label>
        </div>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line p-4"><h3 className="font-semibold">Handoff diagram</h3></div>
          <div className="h-[340px] sm:h-[480px]">
            <ReactFlow nodes={nodes} edges={rfEdges} fitView fitViewOptions={{ padding: 0.04 }} proOptions={{ hideAttribution: true }}>
              <Background color="var(--line)" gap={24} />
              <Controls />
            </ReactFlow>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2"><TrendingDown className="h-4 w-4 text-coral" /><h3 className="font-semibold">Where we lose patients</h3></div>
          <p className="mt-1 text-xs text-muted">Ranked by leak percentage · {mode === 'real' ? 'live' : 'simulated'}</p>
          <div className="mt-5 space-y-3">
            {ranked.map((e, i) => {
              const tooSmall = suppress(e.cases);
              return (
                <div key={e.label} className="border-b border-line pb-3 last:border-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{i + 1}. {e.label}</span>
                    {tooSmall ? <Badge tone="yellow">Insufficient data</Badge> : <span className="text-lg font-bold text-coral">{e.leakPct}%</span>}
                  </div>
                  {!tooSmall && <div className="mt-2 flex gap-4 text-xs text-muted"><span>Median: {e.median}h</span><span>P90: {e.p90}h</span><span>{e.cases} cases</span></div>}
                  {tooSmall && <p className="mt-1 text-xs text-muted">Fewer than 5 cases in this filter window.</p>}
                </div>
              );
            })}
          </div>
          <div className="mt-5 rounded-xl bg-yellow/25 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-yellow" />
              <p className="text-xs text-muted">Filters may narrow the group too far. Aggregates with fewer than 5 cases show "Insufficient data" and no individual is ever ranked.</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
