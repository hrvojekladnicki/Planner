// Planner service worker — app se otvara i bez interneta, a uz internet uvijek vrijedi najnovija verzija.
// Strategija: prvo mreža (s kratkim čekanjem), pa spremljena kopija. Nije potrebno ručno mijenjati broj verzije.
const CACHE = 'planner-app-v5.1';
const LIBS = 'planner-libs-v1';   // Firebase (adresa sadrži verziju, sadržaj se ne mijenja)
const WAIT = 2500;                // ms čekanja na mrežu prije nego što se uzme spremljena kopija
const APP = ['planner.html', 'base.css', 'features.css', 'v5.css', 'ux.js', 'app.js', 'store.js', 'drinks-data.js', 'kitchen.js', 'webimg.js', 'recipeimport.js',
  'diy.js', 'kids.js', 'trips.js', 'pins.js', 'meals.js', 'pantry.js', 'config.js', 'cloud.js', 'palette.js', 'boot.js', 'firebase.js', 'vendor/sortable.min.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png',
  'fonts/schibsted-grotesk-latin-wght-normal.woff2', 'fonts/schibsted-grotesk-latin-ext-wght-normal.woff2'];
const FB = ['app', 'auth', 'firestore'].map((m) => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${m}.js`);
const fromCache = new Set();      // stranice otvorene iz kopije: i ostatak im daj iz kopije, da se verzije ne pomiješaju

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(APP.map(async (u) => { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) { if (/^(fonts|vendor)\/|\.(png|svg|webmanifest)$/.test(u)) return; throw new Error(u + ' ' + r.status); } // bez fonta ili ikone app i dalje radi
    await c.put(new URL(u, self.registration.scope).href, r); }));
  const l = await caches.open(LIBS);
  await Promise.all(FB.map((u) => l.add(new Request(u, { mode: 'cors' })).catch(() => {}))); // nije nužno za instalaciju
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('planner-') && k !== CACHE && k !== LIBS) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) { e.respondWith(cacheFirst(e, LIBS)); return; }
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; // Firestore, Google prijava, fotke s weba…
  if (/\/(img|fonts)\//.test(u.pathname)) { e.respondWith(cacheFirst(e, CACHE)); return; }
  e.respondWith(netFirst(e, u));
});
async function cacheFirst(e, name) {
  const c = await caches.open(name); const hit = await c.match(e.request); if (hit) return hit;
  const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request, r.clone())); return r;
}
async function netFirst(e, u) {
  const nav = e.request.mode === 'navigate'; const c = await caches.open(CACHE);
  const key = nav && !/\.html$/.test(u.pathname) ? new URL('planner.html', self.registration.scope).href : u.origin + u.pathname;
  const hit = await c.match(key);
  if (!nav && hit && fromCache.has(e.clientId)) return hit;
  const net = fetch(e.request, nav ? undefined : { cache: 'no-cache' }).then((r) => { if (r.ok && r.type === 'basic' && !(nav && !/\.html$/.test(u.pathname))) { const copy = r.clone(); e.waitUntil(c.put(key, copy)); } return r; });
  if (!hit) return net;
  net.catch(() => {});
  const r = await Promise.race([net.catch(() => null), new Promise((ok) => setTimeout(ok, WAIT, null))]);
  if (r && r.status < 500) return r;
  if (nav && e.resultingClientId) fromCache.add(e.resultingClientId);
  return hit;
}

// obavijest sa servera (radi i kad je Planner zatvoren)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Podsjetnik', { body: d.body || '', tag: d.id || 'planner', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', lang: 'hr', data: { url: /^#\//.test(d.url) ? d.url : '#/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data || {}).url;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = all.find((c) => c.url.includes('planner.html')) || all.find((c) => c.url.startsWith(self.registration.scope));
    if (client) { await client.focus(); client.postMessage(url ? { type: 'open-url', url } : { type: 'open-notifications' }); }
    else await self.clients.openWindow('./planner.html' + (url || ''));
  })());
});
