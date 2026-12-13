const C = 'lulu2-1797204958155';
const FILES = ['./', 'index.html', 'love.bin', 'keys.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'no-cache'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // 'lulu-' caches come from the first version, which always served its saved copy and so
    // never showed updates. Drop them and reload any open page once so it shows the new version.
    const stale = keys.some(k => k.startsWith('lulu-'));
    await Promise.all(keys.filter(k => k.startsWith('lulu') && k !== C).map(k => caches.delete(k)));
    await self.clients.claim();
    // Not awaited: the reloaded page can only load once this worker has finished activating.
    if (stale) self.clients.matchAll({type: 'window'}).then(pages => pages.forEach(p => p.navigate(p.url).catch(() => {})));
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (new URL(r.url).origin === location.origin) {
    // The site's own files: newest version first, the saved copy only when offline.
    e.respondWith(fetch(r.url, {cache: 'no-cache'}).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(C).then(c => c.put(r.url, copy));
      }
      return res;
    }).catch(() => caches.match(r.url, {ignoreSearch: true})
      .then(hit => hit || (r.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
    return;
  }
  // Fonts never change: saved copy first.
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      caches.open(C).then(c => c.put(r, copy));
    }
    return res;
  })));
});
