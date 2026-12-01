import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import './index.css';
import { installImageProtection } from './lib/protectImages';
import { initPwa } from './lib/pwa';

installImageProtection();
initPwa();

/* Page addresses that contain a private token (patient links, closure receipts, case ids) are reported by pattern only,
   so no patient identifier ever reaches the analytics service. */
const scrub = (url: string): string => url.replace(/\/(p|verify|cases)\/[^/?#]+/, '/$1/:id').replace(/([?&])(token|code|email)=[^&#]*/gi, '$1$2=redacted');

/* Data layer tuned for speed:
   - staleTime 30 s: moving between pages shows the cached data instantly instead of refetching every time (live screens still poll on their own interval).
   - gcTime 15 min: pages you leave stay in memory, so coming back is instant.
   - retryDelay is short and capped, so one dropped request recovers quickly instead of waiting seconds.
   - structural sharing (the default) keeps unchanged data identical, so a background refresh does not re-render anything that did not change. */
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: (n) => Math.min(400 * 2 ** n, 2_000), staleTime: 30_000, gcTime: 15 * 60_000, refetchOnWindowFocus: true, refetchIntervalInBackground: false } } });

/* "Watch Patient Zero" opens as its own page load: it runs the real dashboards against an in-browser demo backend,
   so it starts from a clean slate and can never touch the visitor's own session or data. */
const DemoRoot = lazy(() => import('./demo/DemoRoot'));
const isDemo = window.location.pathname.replace(/\/+$/, '') === '/demo';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isDemo ? (
      <Suspense fallback={null}><DemoRoot /></Suspense>
    ) : (
      <QueryClientProvider client={queryClient}>
        <App />
        <Analytics beforeSend={(e) => ({ ...e, url: scrub(e.url) })} />
        <SpeedInsights beforeSend={(e) => ({ ...e, url: scrub(e.url) })} />
      </QueryClientProvider>
    )}
  </StrictMode>
);
