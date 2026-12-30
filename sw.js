// GitHub Pages lets browsers reuse files for 10 minutes. Check with the server
// on every load instead, so a new version shows up as soon as it is published.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(request.url, { cache: 'no-cache' }).catch(() => fetch(request)));
});
