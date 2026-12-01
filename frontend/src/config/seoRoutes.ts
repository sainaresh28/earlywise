/* Search-engine copy for every public page. Pure data with no imports, because the build (vite.config.ts) and the running app both read it.
   - The build writes one real HTML file per page (title, description, canonical, social card, readable fallback text), so crawlers and link previews see the right content without running JavaScript.
   - The app keeps the same tags up to date as visitors move between pages. */

export const SITE_NAME = 'EARLYWISE';
export const BRAND = 'EARLYWISE Care Reliability by MEDSKD Labs';
export const DEFAULT_KEYWORDS = 'care reliability, screening follow-up, closed-loop follow-up, lost to follow-up, abnormal test result tracking, referral tracking, patient navigation, care coordination software, healthcare audit trail, MEDSKD Labs, EARLYWISE';

export interface SeoRoute { path: string; title: string; description: string; priority: number; changefreq: 'weekly' | 'monthly' | 'yearly'; heading: string }

export const SEO_ROUTES: SeoRoute[] = [
  { path: '/', priority: 1, changefreq: 'weekly', heading: 'Every screening result followed through to care.',
    title: 'EARLYWISE · Screening Follow-Up Software That Proves Every Loop Closed',
    description: 'EARLYWISE by MEDSKD Labs tracks every abnormal screening result from lab to treatment: clear owners, stage clocks, patient reminders, referral tracking and signed proof of closure.' },
  { path: '/problem', priority: 0.8, changefreq: 'monthly', heading: 'The problem: screening results that never become care.',
    title: 'The Problem: Why Screening Results Get Lost Before Care Starts · EARLYWISE',
    description: 'Abnormal screening results are missed when ownership is unclear, patients are not told, and referrals go unconfirmed. See where follow-up breaks and what it costs patients.' },
  { path: '/how-it-works', priority: 0.8, changefreq: 'monthly', heading: 'How EARLYWISE closes the screening-to-care loop.',
    title: 'How It Works: From Screening Result to Confirmed Care · EARLYWISE',
    description: 'Follow one case from result to closure: a named owner, stage clocks, teach-back messages to the patient, referral tracking and an audit-proof closure receipt.' },
  { path: '/features', priority: 0.9, changefreq: 'monthly', heading: 'Features built for reliable follow-up.',
    title: 'Features: Case Registry, Referral Tracker, Reminders and Closure Proof · EARLYWISE',
    description: 'Case registry, delayed and urgent result queues, automated patient reminders, referral status monitor, stall-reason insights, a simulation lab and tamper-evident closure records.' },
  { path: '/whats-new', priority: 0.5, changefreq: 'weekly', heading: 'What is new in EARLYWISE.',
    title: 'What’s New: Latest EARLYWISE Updates and Releases',
    description: 'The latest EARLYWISE improvements: new queues, patient reminders, referral monitoring, the Case Lab, the agent desk and the guided Patient Zero tour.' },
  { path: '/evidence', priority: 0.6, changefreq: 'monthly', heading: 'Evidence behind the approach.',
    title: 'Evidence: The Research Behind Closed-Loop Screening Follow-Up · EARLYWISE',
    description: 'The evidence on missed follow-up after abnormal results and how clear ownership, timely reminders and verified closure improve the chance that patients reach care.' },
  { path: '/governance', priority: 0.6, changefreq: 'monthly', heading: 'Governance, privacy and safety by design.',
    title: 'Governance: Audit Trails, Roles and Clinical Safety · EARLYWISE',
    description: 'How EARLYWISE keeps people accountable: role-based access, a server-signed audit chain, human review of every automated suggestion and clear closure rules.' },
  { path: '/alignment', priority: 0.5, changefreq: 'monthly', heading: 'Closing the Screening-to-Care Loop.',
    title: 'Challenge 05 Alignment: Closing the Screening-to-Care Loop · EARLYWISE',
    description: 'How the EARLYWISE prototype maps to the six requirements of the Future Health Challenge 05 on closing the screening-to-care loop.' },
  { path: '/about', priority: 0.6, changefreq: 'yearly', heading: 'About MEDSKD Labs.',
    title: 'About MEDSKD Labs, the Team Behind EARLYWISE',
    description: 'MEDSKD Labs is a small team building tools that make follow-up after screening reliable and visible. Meet the people behind EARLYWISE Care Reliability.' },
  { path: '/documentation', priority: 0.5, changefreq: 'monthly', heading: 'Documentation.',
    title: 'Documentation: Product and Technical Guides · EARLYWISE',
    description: 'Product and technical documentation for EARLYWISE: how cases move through stages, how rules and clocks work, and how the platform is deployed.' },
  { path: '/contact', priority: 0.7, changefreq: 'yearly', heading: 'Contact the EARLYWISE team.',
    title: 'Contact EARLYWISE · Pilots, Partnerships and Privacy Questions',
    description: 'Questions about EARLYWISE, pilots, partnerships or privacy? Contact the MEDSKD Labs team. We reply within two working days.' },
  { path: '/privacy', priority: 0.3, changefreq: 'yearly', heading: 'Privacy policy.',
    title: 'Privacy Policy · EARLYWISE by MEDSKD Labs',
    description: 'How EARLYWISE handles patient and staff information: what is collected, why, who can see it and how consent can be changed or withdrawn.' },
  { path: '/terms', priority: 0.3, changefreq: 'yearly', heading: 'Terms of use.',
    title: 'Terms of Use · EARLYWISE by MEDSKD Labs',
    description: 'The terms for using EARLYWISE. The product shows screening information, not a diagnosis, and does not replace clinical judgement.' },
];

/** Pages that must never appear in search results: signed-in areas, private links and receipts. */
export const PRIVATE_PREFIXES = ['/login', '/my-care', '/p/', '/verify/', '/admin', '/account', '/patients', '/consults', '/leak-scan', '/case-lab', '/my-day', '/referrals', '/agent', '/ledger', '/cases/', '/latency-map', '/autopsies', '/insights', '/simulation', '/demo'];

export const isPrivatePath = (pathname: string): boolean => PRIVATE_PREFIXES.some((p) => pathname === p.replace(/\/$/, '') || pathname.startsWith(p));
export const seoFor = (pathname: string): SeoRoute | undefined => SEO_ROUTES.find((r) => r.path === (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname));
