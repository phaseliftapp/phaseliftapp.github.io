// Lets PhaseLift open without a connection.
// Files with a version in their address never change, so the saved copy is used first.
// Everything else (the page itself) comes from the network, or the saved copy if that is slow or offline.
const CACHE = 'phaselift';
const LIBS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://www.gstatic.com'];

self.addEventListener('install', ev => ev.waitUntil((async () => {
  const cache = await caches.open(CACHE), page = await fetch('/', { cache: 'reload' });
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="([\w.-]+\.\w+(?:\?v=\d+)?)"/g)].map(m => m[1]);
  await cache.addAll([...new Set(files)]);
  await cache.put('/', page);
  self.skipWaiting();
})()));
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));

self.addEventListener('fetch', ev => {
  const { request } = ev, url = new URL(request.url), own = url.origin === location.origin;
  if (request.method !== 'GET' || !(own || LIBS.includes(url.origin))) return;
  const network = async () => {
    const res = await fetch(request);
    if (res.ok) {
      const copy = res.clone(), cache = await caches.open(CACHE);
      if (own) await cache.delete(request, { ignoreSearch: true }); // drop the previous version
      await cache.put(request, copy);
    }
    return res;
  };
  const saved = caches.match(request);
  if (!own || url.searchParams.has('v')) return ev.respondWith(saved.then(hit => hit || network()));
  const fresh = network();
  ev.waitUntil(fresh.catch(() => {}));
  const slow = new Promise(done => setTimeout(done, 2500));
  ev.respondWith(Promise.race([fresh.catch(() => {}), slow]).then(async res => res || await saved || fresh));
});
