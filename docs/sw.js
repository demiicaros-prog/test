/* Net nélküli indítás: először a hálózat (hogy a frissítés azonnal megjöjjön), ha nincs, a mentett példány. */
const C = 'hordakapu-1';
const FILES = ['./', 'style.css', 'sim.js', 'models.js', 'view.js', 'audio.js', 'main.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'lib/three.min.js', 'lib/fonts.css',
  'lib/titan-one-latin-400-normal.woff2', 'lib/titan-one-latin-ext-400-normal.woff2', 'lib/rubik-latin-400-normal.woff2', 'lib/rubik-latin-ext-400-normal.woff2', 'lib/rubik-latin-600-normal.woff2', 'lib/rubik-latin-ext-600-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hordakapu-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()));
      return r;
    } catch { return await c.match(e.request, { ignoreSearch: true }) || Response.error(); }
  })());
});
