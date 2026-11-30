// Service worker: guarda a "casca" do app para abrir rápido e offline.
// Dados do Supabase NUNCA são servidos daqui (reservas sempre consultam o servidor).
const VERSION = '__BUILD_ID__';
const SHELL = `shell-${VERSION}`;
const scope = self.registration.scope;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll([scope, scope + 'manifest.webmanifest', scope + 'icons/icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k.startsWith('shell-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase, fontes externas etc.: rede direta
  if (req.mode === 'navigate') {
    // rede primeiro; offline cai na casca
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(scope, copy)); return res; }).catch(() => caches.match(scope)));
    return;
  }
  if (url.pathname.includes('/assets/') || url.pathname.includes('/icons/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); return res; })));
  }
});
