import { useSyncExternalStore } from 'react';

/** TEMPORARY test switch. Remove before production: see README "Removing the mode switch". */
export type DataMode = 'mock' | 'real';
const KEY = 'ew.mode';
const read = (): DataMode => { try { return localStorage.getItem(KEY) === 'real' ? 'real' : 'mock'; } catch { return 'mock'; } };
let mode: DataMode = read();
let demo = false;
const listeners = new Set<() => void>();

export const getMode = (): DataMode => mode;
/** The guided product tour runs the real dashboards in Real mode against an in-browser demo backend. Never persisted. */
export const isDemo = (): boolean => demo;
export function enterDemo(): void { demo = true; mode = 'real'; if (typeof document !== 'undefined') document.documentElement.classList.add('ew-demo'); listeners.forEach((l) => l()); }
export function setMode(next: DataMode): void {
  if (demo || next === mode) return;
  mode = next;
  try { localStorage.setItem(KEY, next); } catch { /* storage unavailable: keep in memory */ }
  listeners.forEach((l) => l());
}
export function useMode(): DataMode {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => mode, () => mode);
}
