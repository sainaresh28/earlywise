import { clearSession, getSession, setSession, type Session } from '@/lib/session';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

async function raw(path: string, init: RequestInit): Promise<Response> {
  try { return await fetch(`${BASE}${path}`, init); }
  catch { throw new ApiError(0, 'NETWORK', 'Cannot reach the EARLYWISE server. Check that the API is running and try again.'); }
}
async function toError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string; details?: unknown } };
  return new ApiError(res.status, body.error?.code ?? 'ERROR', body.error?.message ?? `Request failed (${res.status}).`, body.error?.details);
}

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const s = getSession();
  if (!s) return false;
  refreshing ??= (async () => {
    const res = await raw('/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: s.refreshToken }) });
    if (!res.ok) { clearSession(); return false; }
    setSession((await res.json()) as Session);
    return true;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export interface ReqOpts { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown; auth?: boolean; /** Use this bearer token instead of the staff session (patient portal). */ token?: string }

type Transport = <T>(path: string, opts: ReqOpts) => Promise<T>;
let demoTransport: Transport | null = null;
/** Product tour only: answers every request in the browser instead of calling the server. */
export function setDemoTransport(t: Transport | null): void { demoTransport = t; }

export async function request<T>(path: string, opts: ReqOpts = {}): Promise<T> {
  if (demoTransport) return demoTransport<T>(path, opts);
  const auth = opts.auth ?? true;
  const send = () => {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    const s = getSession();
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    else if (auth && s) headers.authorization = `Bearer ${s.accessToken}`;
    if (opts.method === 'POST') headers['idempotency-key'] = crypto.randomUUID();
    return raw(path, { method: opts.method ?? 'GET', headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  };
  let res = await send();
  if (res.status === 401 && auth && !opts.token && getSession() && (await refresh())) res = await send();
  if (!res.ok) {
    const err = await toError(res);
    if (res.status === 401 && auth && !opts.token) clearSession();
    throw err;
  }
  return (await res.json()) as T;
}
