/** Shared recharts styling so every graph looks like part of the same product. */
export const gridProps = { strokeDasharray: '4 6', stroke: '#DDE8EE', vertical: false } as const;
export const gridPropsV = { strokeDasharray: '4 6', stroke: '#DDE8EE', horizontal: false } as const;

interface Row { name?: string | number; value?: number | string; color?: string }
export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Row[]; label?: string | number }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-32 rounded-2xl border border-line bg-white px-3.5 py-2.5 text-xs shadow-soft">
      {label !== undefined && <p className="mb-1.5 font-display text-sm font-bold capitalize">{String(label)}</p>}
      {payload.map((p, i) => <p key={i} className="flex items-center gap-2 py-0.5"><span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: p.color }} /><span className="text-muted">{p.name}</span><span className="ms-auto ps-3 font-bold">{p.value}</span></p>)}
    </div>
  );
}
