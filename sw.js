/* 2027 한 장 운세 달력 · 문솔 — 서비스 워커
 * · 앱 껍데기(index.html·css·js·아이콘)를 첫 방문에 캐시에 넣어 두고,
 *   오프라인에서도 달력이 바로 열린다.
 * · 외부 요청은 하지 않는다(모든 계산은 기기 안 순수 JS).
 * · 파일을 고쳐 다시 배포할 때는 VERSION을 올려 준다.
 */
const VERSION = 'moonsole-calendar-2027-v2';
const SCOPE = new URL('./', self.location.href).href;
const SHELL = [
  '',
  'index.html',
  'styles.css',
  'manseryeok.js',
  'app.js',
  'manifest.json',
  'fonts/GowunBatang-Regular.woff2',
  'fonts/GowunBatang-Bold.woff2',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png'
].map((p) => new URL(p, SCOPE).href);
const INDEX_URL = new URL('index.html', SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(VERSION);
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
    } catch (e) { /* 캐시를 못 열어도 서비스워커는 살린다 */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    } catch (e) { /* 무시 */ }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.href.indexOf(SCOPE) !== 0) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const cached = await caches.match(INDEX_URL);
        if (cached) return cached;
      } catch (e) { /* 무시 */ }
      try {
        return await fetch(req);
      } catch (e) {
        try { return await caches.match(INDEX_URL); } catch (e2) { return Response.error(); }
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
    } catch (e) { /* 무시 */ }
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        try {
          const cache = await caches.open(VERSION);
          cache.put(req, res.clone());
        } catch (e) { /* 무시 */ }
      }
      return res;
    } catch (e) {
      return Response.error();
    }
  })());
});

