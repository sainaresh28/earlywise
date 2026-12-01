import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
import { seoPlugin } from './seo/seoPlugin';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Public address used in canonical links, the sitemap and social cards. Set VITE_SITE_URL on Vercel to your real domain.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const siteUrl = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://earlywise.vercel.app')).replace(/\/$/, '');
  return {
  plugins: [
    react(),
    seoPlugin(siteUrl),
    VitePWA({
      registerType: 'prompt', // a new version is offered with a "Reload" button, so work in progress is never interrupted
      injectRegister: false, // registered from src/lib/pwa.ts
      manifestFilename: 'manifest.webmanifest',
      manifest: {
        id: '/',
        name: 'EARLYWISE Care Reliability',
        short_name: 'EARLYWISE',
        description: 'Screening follow-up that proves every loop closed: owners, clocks, patient reminders, referral tracking and signed closure.',
        lang: 'en',
        start_url: '/?source=pwa', scope: '/',
        display: 'standalone', orientation: 'any',
        background_color: '#0A2A43', theme_color: '#0A2A43',
        categories: ['health', 'medical', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [{ src: '/og.png', sizes: '1200x630', type: 'image/png', form_factor: 'wide', label: 'EARLYWISE Care Reliability' }],
        shortcuts: [
          { name: 'Patient sign-in', short_name: 'My care', url: '/my-care?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Staff dashboard', short_name: 'Staff', url: '/ledger?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Watch Patient Zero', short_name: 'Tour', url: '/demo?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        // The app shell, scripts, styles, icons and photos are saved on first visit, so the app opens offline.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,webmanifest}'],
        globIgnores: ['voiceover/**', 'og.png'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: '/index.html',
        // Never answer these with the app shell: the API, Vercel's own endpoints and real files (sitemap.xml, robots.txt…).
        navigateFallbackDenylist: [/^\/api\//, /^\/_vercel\//, /\/[^/?]+\.[a-z0-9]+$/i],
        runtimeCaching: [
          // Patient and staff data is never stored by the worker: it always comes live from the server.
          { urlPattern: ({ url }) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
          { urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com', handler: 'StaleWhileRevalidate', options: { cacheName: 'google-fonts-css' } },
          { urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com', handler: 'CacheFirst', options: { cacheName: 'google-fonts-files', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Heavy libraries get their own long-cached chunks, so a page only downloads what it uses
        // and a code change never invalidates the vendor files.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|internmap|decimal\.js-light|eventemitter3|reselect|immer|@reduxjs|redux|react-redux)[\\/]/.test(id)) return 'vendor-charts';
          if (/[\\/]node_modules[\\/](reactflow|@reactflow|d3-[^\\/]+|zustand|classcat)[\\/]/.test(id)) return 'vendor-flow';
          if (/[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'vendor-motion';
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) return 'vendor-react';
          if (/[\\/]node_modules[\\/](@tanstack)[\\/]/.test(id)) return 'vendor-query';
          return undefined;
        },
      },
    },
  },
  // lucide-react used to be excluded from pre-bundling, which made the dev server fetch hundreds of tiny icon files
  // on every load. Pre-bundling it makes dev start and reload much faster; production is tree-shaken either way.
  optimizeDeps: {
    include: ['lucide-react', 'framer-motion', 'react-router-dom', '@tanstack/react-query', 'recharts', 'reactflow', 'lenis'],
  },
  };
});
