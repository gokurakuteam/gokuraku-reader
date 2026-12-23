const CACHE_NAME = 'gokuraku-cache-v43';
const SCOPE = new URL(self.registration.scope);
const ESSENTIAL_ASSETS = [
  'fonts/montserrat/montserrat-cyrillic-ext-wght-normal.woff2', 'fonts/montserrat/montserrat-cyrillic-wght-normal.woff2', 'fonts/montserrat/montserrat-latin-ext-wght-normal.woff2', 'fonts/montserrat/montserrat-latin-wght-normal.woff2', 'fonts/montserrat/montserrat-vietnamese-wght-normal.woff2',
  './', 'index.html', 'js/motion.js', 'css/motion.css', '404.html', 'offline.html', 'css/offline.css', 'js/library.js', 'icons/icon-192.png', 'reader.html', 'main.js', 'js/reading.js', 'css/reading.css', 'catalog.js',
  'storage-manager.js', 'data-manager.js', 'support-zsu-block.js', 'js/vendor/purify.es.mjs',
  'js/vendor/lucide.min.js', 'js/community.js', 'js/editions.js', 'js/vendor/marked.mjs', 'js/vendor/fflate.min.js', 'js/book-import.js', 'js/github.js', 'js/cloud.js', 'js/publications.js', 'js/publisher.js', 'js/publisher-stats.js', 'js/release-time.mjs', 'js/publisher-picker.js', 'js/supabase-config.js', 'js/vendor/supabase.mjs', 'images/snow-cap.svg', 'images/page-seam.svg', 'images/page-seam-light.svg', 'icons/icon-256.ico',
  ...['theme','main','home','catalog','title','reader','cabinet','404'].map(name => 'css/' + name + '.css'),
  ...['offline','router','components','snow','theme','backup','carousel','clicker','ui',
      'pdf-generator','epub-generator','lazy-loader','page-sweep','transition-manager'].map(name => 'js/' + name + '.js')
].map(path => {
  const url = new URL(path, SCOPE);
  if (['main.js','js/router.js','js/publisher.js','js/publisher-stats.js','css/cabinet.css'].includes(path)) {
    url.search = '?v=43';
  }
  return url.href;
});

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ESSENTIAL_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    self.clients.claim(),
    caches.keys().then(names => Promise.all(names.filter(name => name.startsWith('gokuraku-cache-') && name !== CACHE_NAME).map(name => caches.delete(name))))
  ]));
});

// Network first ensures deployments are picked up without manually changing a cache version.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.searchParams.has('code') || url.searchParams.has('error')) return;
  if (request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, request.mode === 'navigate' ? {cache: 'no-store'} :
        /\.(js|mjs|css)$/.test(url.pathname) ? {cache: 'no-cache'} : {});
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate' && url.pathname === SCOPE.pathname) {
        return Response.redirect(new URL('offline.html', SCOPE).href);
      }
      const cached = await caches.match(request, {ignoreSearch: url.pathname.endsWith('.js')});
      if (cached) return cached;
      throw error;
    }
  })());
});
