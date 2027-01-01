/* MZ Library service worker.
   Purpose: make the library installable and keep the shell fast.
   Rules: never cache API or gate responses, never cache a URL that carries a pass,
   always try the network first for pages so a member never sees a stale app. */
var SHELL = 'mz-lib-v1';
var STATIC = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'manifest.webmanifest'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(STATIC); }).catch(function () {}));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === SHELL ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // gate, media, fonts: untouched
  if (url.search && /[?&]t=/.test(url.search)) return;         // never store a URL carrying a pass
  if (STATIC.indexOf(url.pathname.split('/').pop()) >= 0) {
    e.respondWith(caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }).catch(function () {}); }
        return res;
      });
    }));
    return;
  }
  if (req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(SHELL).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () { return caches.match(req); })
    );
  }
});
