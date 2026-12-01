import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMode } from '@/lib/mode';

/** The guided product tour. It is its own fake dashboard with invented data, so it is the same in Mock and Real mode. */
export function DemoLink({ className = '', iconClass = 'h-4 w-4' }: { className?: string; iconClass?: string }) {
  return <Link to="/demo" reloadDocument className={className}>Watch Patient Zero <ArrowUpRight className={iconClass} /></Link>;
}

/** Text that differs between Mock and Real mode. */
export function ModeText({ mock, real }: { mock: string; real: string }) { return <>{useMode() === 'real' ? real : mock}</>; }
