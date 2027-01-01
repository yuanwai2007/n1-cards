// N1复习卡片 の Service Worker
// 画面とアイコンは事前にキャッシュし、カードデータとページはネット優先（つながらない時はキャッシュを使う）
const CACHE = 'n1cards-v4';
const SHELL = ['./', 'index.html', 'cards.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 古いバージョンのキャッシュを削除する
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// ネット優先：取れたらキャッシュを更新、失敗したらキャッシュを返す
async function networkFirst(req, key) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req, {cache: 'no-store'});
    if (res.ok) c.put(key || req, res.clone());
    return res;
  } catch (err) {
    const hit = await c.match(key || req, {ignoreSearch: true});
    if (hit) return hit;
    throw err;
  }
}

// キャッシュ優先：フォントやアイコンなど変わらないもの
async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') { e.respondWith(networkFirst(req, 'index.html')); return; }
    if (url.pathname.endsWith('/cards.json') || url.pathname.endsWith('/index.html')) { e.respondWith(networkFirst(req)); return; }
    e.respondWith(cacheFirst(req));
    return;
  }
  // Google Fonts は一度読んだらキャッシュしてオフラインでも使う
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(req));
  }
});
