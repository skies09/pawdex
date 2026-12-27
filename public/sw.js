/* PawDex PWA service worker.
 * Network-first so updates arrive promptly; cache is a fallback for offline use.
 * Also re-applies the isolation headers expo-sqlite needs if a host cannot set them.
 */
const CACHE = 'pawdex-shell-v2';
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo192.png',
  '/logo512.png',
  '/apple-touch-icon.png',
];

async function isolate(response) {
  if (!response || response.status === 0 || response.type === 'opaque') {
    return response;
  }
  // fetch() already decompresses gzip bodies. Rebuild from the decoded bytes so
  // leftover Content-Encoding headers cannot corrupt fonts, wasm, or JS.
  const body = await response.arrayBuffer();
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        const isolated = await isolate(response);
        if (isolated.ok) {
          caches.open(CACHE).then((cache) => cache.put(request, isolated.clone())).catch(() => undefined);
        }
        return isolated;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return isolate(cached);
          if (request.mode === 'navigate') {
            return caches.match('/index.html').then((fallback) => isolate(fallback || Response.error()));
          }
          return Response.error();
        }),
      ),
  );
});
