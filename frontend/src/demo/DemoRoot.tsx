import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from '@/App';
import { enterDemo } from '@/lib/mode';
import { preloadAll } from '@/lib/lazyPages';
import { setDemoTransport } from '@/api/http';
import { demoRequest, resetDemoDb } from './backend';
import { bootSession, TourController } from './Tour';

/* Runs before anything renders: the whole app switches to Real mode against the in-browser demo backend. */
enterDemo();
setDemoTransport(demoRequest);
resetDemoDb();
bootSession();
/* The tour jumps between dashboards, so fetch every page up front: nothing waits on a download mid-story. */
preloadAll({ now: true });

/** "Watch Patient Zero": the real dashboards, each shown as the person who uses it, driven by a guided tour. */
export default function DemoRoot() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 0, staleTime: 0, refetchOnWindowFocus: false } } }));
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/ledger']}>
        <AppRoutes />
        <TourController />
      </MemoryRouter>
    </QueryClientProvider>
  );
}
