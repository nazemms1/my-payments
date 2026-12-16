// sw.js — يخزّن ملفات التطبيق ليفتح بسرعة وحتى عند ضعف الاتصال.
// بيانات Firestore لا تُخزَّن هنا: الواجهة تقرأها مباشرة من الشبكة.
// عند تغيير أي ملف، ارفع رقم الإصدار أدناه ليحصل الجميع على النسخة الجديدة.

const CACHE = 'my-payments-v4';
// ملاحظة: الصفحة الرئيسية هي './' فقط؛ مسار index.html يعيد توجيهاً (308) ولا يصلح للتخزين
const SHELL = [
  './',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/config.js',
  './js/finance.js',
  './js/parser.js',
  './js/charts.js',
];
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // الصفحة: من الشبكة أولاً، وعند انقطاع الاتصال تُفتح النسخة المخزنة
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // لا تُخزَّن الاستجابات المعاد توجيهها: المتصفح يرفضها عند استخدامها للتنقل
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  // مكتبات Firebase بإصدار ثابت: من الذاكرة أولاً
  if (req.url.startsWith(FIREBASE_SDK)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // ملفات الموقع: تظهر من الذاكرة فوراً وتُحدَّث في الخلفية
  if (new URL(req.url).origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req));
  }
});

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || network;
}
