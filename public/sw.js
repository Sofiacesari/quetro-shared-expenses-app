// Quetro service worker (Phase 8, D25).
// - Keeps the app's own files (scripts, styles, fonts, icons) so it opens fast.
// - When a page can't be reached at all, shows the "You're offline" screen.
// - Never stores pages with your groups or amounts: on a shared or lost phone, and to never show
//   balances that may be out of date, money is always read live.
const VERSION = "quetro-v1";
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Full page loads: always from the network. With none, go to the offline screen (at its own
  // address, so the app doesn't try to load the page that was asked for on top of it).
  if (request.mode === "navigate") {
    if (url.pathname === OFFLINE_URL) {
      event.respondWith(
        fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r ?? Response.error())),
      );
      return;
    }
    event.respondWith(fetch(request).catch(() => Response.redirect(OFFLINE_URL, 302)));
    return;
  }

  // Build files have content hashes in their names, so a stored copy is never stale.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});
