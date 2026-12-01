import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { BRAND, DEFAULT_KEYWORDS, isPrivatePath, seoFor } from '@/config/seoRoutes';

/** Public address of the site (set VITE_SITE_URL on Vercel). Falls back to the address the page is served from. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');

function meta(attr: 'name' | 'property', key: string, value: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', value);
}
function canonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) { el = document.createElement('link'); el.rel = 'canonical'; document.head.appendChild(el); }
  el.href = href;
}

/** Keeps the title, description, canonical link, social card and robots tag correct for the page being shown.
 *  Public pages are indexable; signed-in screens, patient links and receipts are marked noindex. */
export function SeoManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    const url = `${SITE_URL}${pathname === '/' ? '/' : pathname.replace(/\/+$/, '')}`;
    const page = seoFor(pathname);
    const priv = isPrivatePath(pathname) || !page;
    const title = page?.title ?? `${BRAND}`;
    const description = page?.description ?? 'EARLYWISE by MEDSKD Labs: the screening follow-up system that proves every loop closed.';
    document.title = title;
    meta('name', 'description', description);
    meta('name', 'keywords', DEFAULT_KEYWORDS);
    meta('name', 'robots', priv ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1');
    canonical(priv ? `${SITE_URL}/` : url);
    meta('property', 'og:title', title); meta('property', 'og:description', description); meta('property', 'og:url', priv ? `${SITE_URL}/` : url);
    meta('name', 'twitter:title', title); meta('name', 'twitter:description', description);
  }, [pathname]);
  return null;
}
