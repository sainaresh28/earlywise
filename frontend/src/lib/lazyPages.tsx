/* eslint-disable react-refresh/only-export-components */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/* Route-level code splitting.
   Each page is its own small file that downloads the first time it is needed, so the first screen opens fast.
   After the first paint the browser quietly fetches the rest while idle, and hovering or touching a link fetches
   that page right away, so by the time you click the page is usually already there. */

type Loader<T> = () => Promise<T>;
const loaders = new Set<() => Promise<unknown>>();
const byPath: Array<[RegExp, Array<() => Promise<unknown>>]> = [];

/** A lazy component for one named export of a page module. */
function page<M extends Record<string, unknown>, K extends keyof M & string>(load: Loader<M>, name: K): LazyExoticComponent<ComponentType<Record<string, unknown>>> {
  let cached: Promise<M> | null = null;
  const run = () => (cached ??= load());
  loaders.add(run);
  return lazy(() => run().then((m) => ({ default: m[name] as ComponentType<Record<string, unknown>> })));
}
function route(pattern: RegExp, ...fns: Array<() => Promise<unknown>>) { byPath.push([pattern, fns]); }

const publicPages = () => import('@/pages/PublicPages');
const appPages = () => import('@/pages/AppPages');
const adminPages = () => import('@/pages/Admin');
const legalPages = () => import('@/pages/Legal');

export const AppShell = page(() => import('@/layouts/AppShell'), 'AppShell');
export const MyDay = page(() => import('@/pages/MyDay'), 'MyDay');
export const About = page(publicPages, 'About');
export const Alignment = page(publicPages, 'Alignment');
export const Documentation = page(publicPages, 'Documentation');
export const Contact = page(() => import('@/pages/Contact'), 'Contact');
export const Evidence = page(publicPages, 'Evidence');
export const Features = page(publicPages, 'Features');
export const Governance = page(publicPages, 'Governance');
export const HowItWorks = page(publicPages, 'HowItWorks');
export const Problem = page(publicPages, 'Problem');
export const CaseDetail = page(appPages, 'CaseDetail');
export const Ledger = page(appPages, 'Ledger');
export const Queues = page(appPages, 'Queues');
export const Simulation = page(() => import('@/pages/SimulationPage'), 'Simulation');
export const PatientLink = page(() => import('@/pages/PatientLink'), 'PatientLink');
export const LatencyMap = page(() => import('@/pages/LatencyMap'), 'LatencyMap');
export const Autopsies = page(() => import('@/pages/Autopsies'), 'Autopsies');
export const StallReasons = page(() => import('@/pages/StallReasons'), 'StallReasons');
export const Login = page(() => import('@/pages/Login'), 'Login');
export const Account = page(adminPages, 'Account');
export const Admin = page(adminPages, 'Admin');
export const Patients = page(() => import('@/pages/Patients'), 'Patients');
export const Consults = page(() => import('@/pages/Consults'), 'Consults');
export const LeakScan = page(() => import('@/pages/LeakScan'), 'LeakScan');
export const CaseLab = page(() => import('@/pages/CaseLab'), 'CaseLab');
export const Referrals = page(() => import('@/pages/Referrals'), 'Referrals');
export const Portal = page(() => import('@/pages/Portal'), 'Portal');
export const Verify = page(() => import('@/pages/Verify'), 'Verify');
export const AgentDesk = page(() => import('@/pages/AgentDesk'), 'AgentDesk');
export const WhatsNew = page(() => import('@/pages/WhatsNew'), 'WhatsNew');
export const Privacy = page(legalPages, 'Privacy');
export const Terms = page(legalPages, 'Terms');

const shell = () => import('@/layouts/AppShell');
route(/^\/(admin|account|patients|consults|leak-scan|case-lab|my-day|referrals|agent|ledger|cases|p|latency-map|autopsies|insights|simulation)(\/|$)/, shell);
route(/^\/(ledger|cases)(\/|$)/, appPages);
route(/^\/(admin|account)(\/|$)/, adminPages);
route(/^\/(privacy|terms)(\/|$)/, legalPages);
route(/^\/contact(\/|$)/, () => import('@/pages/Contact'));
route(/^\/(problem|how-it-works|features|evidence|governance|alignment|about|documentation)(\/|$)/, publicPages);
route(/^\/my-day(\/|$)/, () => import('@/pages/MyDay'));
route(/^\/patients(\/|$)/, () => import('@/pages/Patients'));
route(/^\/consults(\/|$)/, () => import('@/pages/Consults'));
route(/^\/leak-scan(\/|$)/, () => import('@/pages/LeakScan'));
route(/^\/case-lab(\/|$)/, () => import('@/pages/CaseLab'));
route(/^\/referrals(\/|$)/, () => import('@/pages/Referrals'));
route(/^\/agent(\/|$)/, () => import('@/pages/AgentDesk'));
route(/^\/latency-map(\/|$)/, () => import('@/pages/LatencyMap'));
route(/^\/autopsies(\/|$)/, () => import('@/pages/Autopsies'));
route(/^\/insights(\/|$)/, () => import('@/pages/StallReasons'));
route(/^\/simulation(\/|$)/, () => import('@/pages/SimulationPage'));
route(/^\/login(\/|$)/, () => import('@/pages/Login'));
route(/^\/my-care(\/|$)/, () => import('@/pages/Portal'));
route(/^\/verify(\/|$)/, () => import('@/pages/Verify'));
route(/^\/p\//, () => import('@/pages/PatientLink'));
route(/^\/whats-new(\/|$)/, () => import('@/pages/WhatsNew'));

const settle = (fn: () => Promise<unknown>) => { void fn().catch(() => { /* offline or a failed chunk: it is retried when the page is really opened */ }); };

/** Start downloading the files for a path (called on hover, focus and touch of a link). */
export function preloadRoute(path: string): void {
  for (const [re, fns] of byPath) if (re.test(path)) fns.forEach(settle);
}

let idleStarted = false;
/** After the first screen is up, fetch every other page in the background, one at a time, without competing with it. */
export function preloadAll(opts: { now?: boolean } = {}): void {
  if (idleStarted) return; idleStarted = true;
  const queue = Array.from(loaders);
  if (opts.now) { queue.forEach(settle); return; }
  const idle: (cb: () => void) => void = (cb) => ('requestIdleCallback' in window ? (window as unknown as { requestIdleCallback: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback(cb, { timeout: 2500 }) : setTimeout(cb, 600));
  const next = () => { const run = queue.shift(); if (!run) return; settle(run); idle(next); };
  idle(next);
}
