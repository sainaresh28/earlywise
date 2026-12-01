import type { SlaResult } from '@/domain/types';

/** SLA clock ring: violet while on time, yellow near the limit, coral once breached. */
export function ProgressRing({ sla }: { sla: SlaResult }) {
  const value = Math.min(100, Math.round(sla.percent * 100));
  const stroke = sla.status === 'breached' ? '#F2544B' : sla.status === 'warning' ? '#F5A623' : '#1A6F8F';
  const track = sla.status === 'breached' ? '#FFE3E0' : sla.status === 'warning' ? '#E4F4FA' : '#E4F1F6';
  return (
    <div className="relative h-10 w-10 shrink-0" role="img" aria-label={`${value}% of SLA clock used`}>
      <svg viewBox="0 0 40 40" className="h-full w-full -rotate-90">
        <circle cx="20" cy="20" r="16" fill="none" stroke={track} strokeWidth="5" />
        <circle cx="20" cy="20" r="16" fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(3, value)} 100`} style={{ transition: 'stroke-dasharray .8s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-[10px] font-bold text-ink">{value}</span>
    </div>
  );
}
