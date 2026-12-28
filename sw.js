// เปลี่ยนเลขเวอร์ชันทุกครั้งที่แก้ไฟล์ในระบบ
const CACHE_PREFIX = 'nurse-app-';
const CACHE_NAME = CACHE_PREFIX + 'v7';
const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './nurse-icon.png',
  './icon-192.png',
  './icon-512.png',
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js'
];

// เก็บทีละไฟล์ ไฟล์ใดโหลดไม่ได้หรือช้าเกิน 8 วินาทีจะข้ามไป ไม่ทำให้ติดตั้งล้มเหลวทั้งหมด
async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(urlsToCache.map(async url => {
    const sameOrigin = new URL(url, self.location).origin === self.location.origin;
    const res = await fetch(new Request(url, sameOrigin ? { cache: 'reload' } : { mode: 'no-cors' }), { signal: AbortSignal.timeout(8000) });
    if (res.ok || res.type === 'opaque') await cache.put(url, res);
  }));
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(precache());
});

// ลบเฉพาะแคชเก่าของแอปนี้ ไม่กระทบเว็บอื่นใน github.io เดียวกัน
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (sameOrigin) {
      // ไฟล์ของแอป: ใช้เวอร์ชันล่าสุดจากเน็ตก่อน ออฟไลน์จึงใช้แคช
      try {
        const res = await fetch(req);
        if (res.ok) event.waitUntil(cache.put(req, res.clone()));
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const page = await cache.match('./index.html');
          if (page) return page;
        }
        throw err;
      }
    }
    // ไลบรารีภายนอก: ใช้แคชก่อน
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (urlsToCache.includes(req.url) || req.url.startsWith('https://fonts.gstatic.com/')) event.waitUntil(cache.put(req, res.clone()));
    return res;
  })());
});
