// Service worker "ưu tiên mạng": có mạng → luôn lấy bản mới nhất (và lưu lại); mất mạng → dùng bản đã lưu.
// Nhờ vậy mỗi lần deploy, app cài trên điện thoại tự dùng bản mới ở lần mở kế tiếp.
// Chỉ lưu file của chính trang này; video, ảnh YouTube và dữ liệu Firebase đi thẳng ra mạng.
const CACHE = 'phim-cua-em-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
    return res
  }).catch(() => caches.match(req).then(hit => hit || caches.match('./'))))
})
