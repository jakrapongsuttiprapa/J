/* I AM OAT · offline helper (service worker)
   - หน้าเว็บ: โหลดจากเน็ตก่อนเสมอ (ได้เวอร์ชันล่าสุด) ถ้าเน็ตหลุด/ช้าเกิน 6 วิ ค่อยใช้ฉบับที่จำไว้
   - ไลบรารีป๊อปอัพ (jsdelivr) และฟอนต์ Kanit: จำไว้ในเครื่อง ใช้ได้แม้เน็ตโรงเรียนบล็อก
   - รูปในคลังของครู (Supabase public): ใช้รูปที่จำไว้ทันที แล้วแอบอัปเดตเบื้องหลัง
   - ปิดได้ทุกเมื่อ: เปิดเว็บแบบ https://mynameisoat.com/?sw=off                                    */
var V = 'v1';
var PAGE = 'oat-page-' + V, LIB = 'oat-lib-' + V, IMG = 'oat-img-' + V;

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^oat-/.test(k) && [PAGE, LIB, IMG].indexOf(k) === -1; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function timeout(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); }); }
function trim(name, max) {
  return caches.open(name).then(function (c) { return c.keys().then(function (ks) { if (ks.length <= max) return; return Promise.all(ks.slice(0, ks.length - max).map(function (k) { return c.delete(k); })); }); });
}
function pageFirst(req) {
  var key = new Request(new URL('./', self.registration.scope).href);
  var net = fetch(req).then(function (res) {
    if (res && res.ok && res.type === 'basic') { var cp = res.clone(); caches.open(PAGE).then(function (c) { return c.put(key, cp); }); }
    return res;
  });
  return Promise.race([net, timeout(6000)]).catch(function () {
    return caches.open(PAGE).then(function (c) { return c.match(key); }).then(function (hit) { return hit || net; });
  });
}
function libFirst(req) {
  return caches.open(LIB).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) { if (res && res.ok && res.type !== 'opaque') c.put(req, res.clone()); return res; });
    });
  });
}
function imgSWR(req) {
  return caches.open(IMG).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) { if (res && res.ok) { c.put(req, res.clone()).then(function () { trim(IMG, 80); }); } return res; });
      if (hit) { net.catch(function () {}); return hit; }
      return net;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u;
  try { u = new URL(req.url); } catch (x) { return; }
  if (req.mode === 'navigate' && u.origin === self.location.origin) { e.respondWith(pageFirst(req)); return; }
  if ((u.host === 'cdn.jsdelivr.net' && /\/npm\/sweetalert2@/.test(u.pathname)) || u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') { e.respondWith(libFirst(req)); return; }
  if (/\.supabase\.co$/.test(u.host) && u.pathname.indexOf('/storage/v1/object/public/hub-img/') === 0) { e.respondWith(imgSWR(req)); return; }
});
