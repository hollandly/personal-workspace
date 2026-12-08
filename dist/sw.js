/**
 * Service Worker：让工作台可安装为 PWA 并支持离线打开。
 * - 只缓存同源静态资源，绝不缓存/上传任何用户数据（数据始终在 localStorage）。
 * - CACHE_VER 由 build.js 在构建时注入，版本变化即自动清理旧缓存。
 * - 网络优先、失败回退缓存：在线时永远拿最新，离线时也能打开。
 */
const CACHE_VER = 'mxef3f1i';
const CACHE_NAME = 'pw-v1-' + CACHE_VER;

// 构建时注入的完整静态资源清单（带版本号）
const PRECACHE = [
  "./",
  "index.html",
  "app.js?v=mxef3f1i",
  "styles.css?v=mxef3f1i",
  "book-logo.svg?v=mxef3f1i",
  "manifest.webmanifest?v=mxef3f1i",
  "icon-192.png?v=mxef3f1i",
  "icon-512.png?v=mxef3f1i",
  "apple-touch-icon.png?v=mxef3f1i"
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(c => c.addAll(PRECACHE).catch(() => {/* 单个失败不影响安装 */}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('pw-v1-') === 0 && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 导航请求：网络优先，离线回退缓存首页（单页应用入口）
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put('./', copy));
        return res;
      }).catch(() => caches.match('./').then(r => r || caches.match('index.html')))
    );
    return;
  }

  // 静态资源：缓存优先，命中即返回；未命中则联网并回填
  e.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req));
    })
  );
});
