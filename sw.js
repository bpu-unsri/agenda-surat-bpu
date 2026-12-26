/* Hanya aset statis yang disimpan. Data dari Apps Script TIDAK pernah di-cache. Naikkan VERSI setiap rilis. */
const VERSI = 'agenda-1.4.0';
const ASET = ['./', 'index.html', 'manifest.json', 'css/app.css?v=1.0.0', 'icons/ikon-192.png',
  ...['config', 'ikon', 'inti', 'halaman', 'berkas', 'laporan', 'admin', 'demo', 'mulai', 'ai-setup', 'qrcode', 'jsQR'].map(n => `js/${n}.js?v=1.0.0`),
  ...['400', '500', '600', '700'].map(w => `fonts/plus-jakarta-sans-latin-${w}-normal.woff2`), 'fonts/fira-code-latin-500-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI && x.startsWith('agenda-')).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // API lewat langsung ke jaringan
  const segar = fetch(e.request).then(r => { if (r.ok) { const s = r.clone(); caches.open(VERSI).then(c => c.put(e.request, s)); } return r; });
  if (e.request.mode === 'navigate' || u.pathname.endsWith('config.js')) e.respondWith(segar.catch(() => caches.match(e.request).then(x => x || caches.match('index.html'))));
  else e.respondWith(caches.match(e.request).then(x => { if (x) { segar.catch(() => { }); return x; } return segar; }));
});
