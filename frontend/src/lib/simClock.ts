import { useSyncExternalStore } from 'react';
import { getMode } from '@/lib/mode';

/**
 * Simulated clock for the synthetic workspace.
 * Mock mode only: reviewers can move time forward and watch the tracking engine react
 * (warnings, reminders, escalations). Real mode always uses the real clock.
 */
let offsetMs = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function simNow(): Date { return new Date(Date.now() + (getMode() === 'mock' ? offsetMs : 0)); }
export function advanceClock(hours: number): void { offsetMs += hours * 3600000; emit(); }
export function resetClock(): void { offsetMs = 0; emit(); }
export function useSimOffset(): number {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => offsetMs, () => 0);
}
export function formatOffset(ms: number): string {
  if (ms <= 0) return 'now';
  const hours = Math.round(ms / 3600000); const d = Math.floor(hours / 24); const h = hours % 24;
  return d ? `+${d}d${h ? ` ${h}h` : ''}` : `+${h}h`;
}
