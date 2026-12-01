import { FlaskConical, Radio } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { PillTabs } from '@/components/ui';
import { setMode, useMode, type DataMode } from '@/lib/mode';

/**
 * TEMPORARY test switch: Mock (synthetic, in-browser) vs Real (live API, real users).
 * Delete this component and its use in SiteHeader before production. See README.
 */
export function ModeSwitch({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const mode = useMode();
  const qc = useQueryClient();
  const choose = (next: DataMode) => { if (next === mode) return; setMode(next); qc.clear(); };
  return (
    <div title="Test switch: Mock uses synthetic in-browser data. Real uses the live API, real users and real notifications." aria-label="Data mode">
      <PillTabs tone="dark" className={size === 'lg' ? '[&_button]:!px-4 [&_button]:!py-2.5' : ''} value={mode} onChange={choose} tabs={[
        { value: 'mock', label: <span className="inline-flex items-center gap-1.5"><FlaskConical className="h-3.5 w-3.5" />Mock</span> },
        { value: 'real', label: <span className="inline-flex items-center gap-1.5"><Radio className="h-3.5 w-3.5" />Real<span aria-hidden className={`h-1.5 w-1.5 rounded-[2px] bg-coral ${mode === 'real' ? '' : 'invisible'}`} /></span> },
      ]} />
    </div>
  );
}