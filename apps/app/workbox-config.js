// Workbox (generateSW) for the exported web app: precache the shell, bundles and fonts;
// network-first for public recipe data; never cache admin or auth calls.
module.exports = {
  globDirectory: 'dist/',
  globPatterns: ['**/*.{html,js,css,ttf,otf,woff,woff2,png,ico,json}'],
  globIgnores: ['metadata.json'],
  swDest: 'dist/sw.js',
  maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
  navigateFallback: '/index.html',
  navigateFallbackDenylist: [/^\/api\//],
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: ({ url, request }) =>
        request.method === 'GET' && (url.pathname.startsWith('/api/recipes') || url.pathname === '/api/groups'),
      handler: 'NetworkFirst',
      options: { cacheName: 'recipes-api', networkTimeoutSeconds: 4, expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 } },
    },
  ],
};
