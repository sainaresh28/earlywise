import { FileCheck2, FileText, Mail, Flag, FlaskConical, Home, Info, Layers, Scale, ShieldCheck, Sparkles, TriangleAlert, Workflow, type LucideIcon } from 'lucide-react';

export type PublicPage = { to: string; label: string; icon: LucideIcon };

/** Every public page, in reading order. The mobile dock, its "All" sheet and the hamburger menu all read this one list. */
export const PUBLIC_PAGES: PublicPage[] = [
  { to: '/', label: 'Home', icon: Home }, { to: '/problem', label: 'Problem', icon: TriangleAlert }, { to: '/how-it-works', label: 'How it works', icon: Workflow },
  { to: '/features', label: 'Features', icon: Layers }, { to: '/whats-new', label: 'What’s new', icon: Sparkles }, { to: '/evidence', label: 'Evidence', icon: FlaskConical },
  { to: '/governance', label: 'Governance', icon: Scale }, { to: '/alignment', label: 'Alignment', icon: Flag }, { to: '/about', label: 'About', icon: Info },
  { to: '/documentation', label: 'Docs', icon: FileText }, { to: '/privacy', label: 'Privacy', icon: ShieldCheck }, { to: '/terms', label: 'Terms', icon: FileCheck2 }, { to: '/contact', label: 'Contact', icon: Mail },
];
