import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { BRAND, DEFAULT_KEYWORDS, SEO_ROUTES } from '../src/config/seoRoutes';

/** Build-time SEO.
 *  1. Replaces __SITE_URL__ in index.html with the real address (VITE_SITE_URL).
 *  2. Writes one HTML file per public page (dist/problem/index.html …) with its own title, description, canonical link,
 *     social card and a readable text fallback, so search engines and link previews do not depend on JavaScript.
 *  3. Writes sitemap.xml and robots.txt for that address. */
export function seoPlugin(siteUrl: string): Plugin {
  const site = siteUrl.replace(/\/$/, '');
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  let outDir = 'dist';
  return {
    name: 'earlywise-seo',
    configResolved(c) { outDir = join(c.root, c.build.outDir); },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('__SITE_URL__', site) },
    closeBundle() {
      const indexPath = join(outDir, 'index.html');
      if (!existsSync(indexPath)) return;
      const base = readFileSync(indexPath, 'utf8');
      const links = SEO_ROUTES.map((r) => `<li><a href="${r.path}">${esc(r.title.split(' · ')[0] ?? r.title)}</a></li>`).join('');
      for (const r of SEO_ROUTES) {
        const url = `${site}${r.path === '/' ? '/' : r.path}`;
        let html = base
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(r.title)}</title>`)
          .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
          .replace(/(<meta name="keywords" content=")[^"]*(")/, `$1${esc(DEFAULT_KEYWORDS)}$2`)
          .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(r.title)}$2`)
          .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(r.title)}$2`)
          .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`);
        const fallback = `<noscript><main style="font-family:system-ui,sans-serif;max-width:46rem;margin:3rem auto;padding:0 1rem;line-height:1.6"><h1>${esc(r.heading)}</h1><p>${esc(r.description)}</p><p>${esc(BRAND)}. Turn on JavaScript to use the app.</p><nav aria-label="Pages"><ul>${links}</ul></nav></main></noscript>`;
        html = html.replace('<div id="root"></div>', `<div id="root"></div>${fallback}`);
        if (r.path === '/') { writeFileSync(indexPath, html); continue; }
        const dir = join(outDir, r.path.replace(/^\//, ''));
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), html);
      }
      const day = new Date().toISOString().slice(0, 10);
      const urls = SEO_ROUTES.map((r) => `  <url><loc>${site}${r.path === '/' ? '/' : r.path}</loc><lastmod>${day}</lastmod><changefreq>${r.changefreq}</changefreq><priority>${r.priority.toFixed(1)}</priority></url>`).join('\n');
      writeFileSync(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
      writeFileSync(join(outDir, 'robots.txt'), [
        'User-agent: *', 'Allow: /',
        'Disallow: /api/', 'Disallow: /login', 'Disallow: /my-care', 'Disallow: /p/', 'Disallow: /verify/', 'Disallow: /demo',
        'Disallow: /admin', 'Disallow: /account', 'Disallow: /patients', 'Disallow: /consults', 'Disallow: /leak-scan', 'Disallow: /case-lab', 'Disallow: /my-day', 'Disallow: /referrals', 'Disallow: /agent', 'Disallow: /ledger', 'Disallow: /cases/', 'Disallow: /latency-map', 'Disallow: /autopsies', 'Disallow: /insights', 'Disallow: /simulation',
        '', `Sitemap: ${site}/sitemap.xml`, '',
      ].join('\n'));
    },
  };
}
