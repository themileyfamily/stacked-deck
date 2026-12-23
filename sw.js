/* Offline play and instant repeat loads. The page itself comes from the network when there is one, so updates show up
   right away; everything it asks for with a version (?v=) and all card art comes from the cache once it has been seen. */
var SHELL = "sd-shell", FILES = "sd-files", ART = "sd-art", ART_MAX = 1200;
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
function put(name, req, res) { if (!res || !res.ok) return res; var c = res.clone(); caches.open(name).then(function (k) { return k.put(req, c); }).catch(function () {}); return res; }
function net(req, name) { return fetch(req).then(function (r) { return put(name, req, r); }); }
/* a new version of a file replaces the old one */
function prune(url) { return caches.open(FILES).then(function (c) { return c.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { var u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).map(function (k) { return c.delete(k); })); }); }); }
function trim() { return caches.open(ART).then(function (c) { return c.keys().then(function (ks) { return Promise.all(ks.slice(0, Math.max(0, ks.length - ART_MAX)).map(function (k) { return c.delete(k); })); }); }); }
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url); if (r.method !== "GET" || u.origin !== location.origin) return;
  if (/\/cards\//.test(u.pathname)) { e.respondWith(caches.match(r).then(function (h) { return h || net(r, ART).then(function (x) { if (Math.random() < 0.05) trim(); return x; }); })); return; }
  if (/^\?v=/.test(u.search)) { e.respondWith(caches.match(r).then(function (h) { return h || net(r, FILES).then(function (x) { prune(u); return x; }); })); return; }
  e.respondWith(fetch(r).then(function (x) { return put(SHELL, r, x); }).catch(function () { return caches.match(r, { ignoreSearch: true }); }));
});
