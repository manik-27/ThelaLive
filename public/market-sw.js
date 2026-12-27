self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("ThelaLive", {
      body: "You have a new market update.",
      tag: "market-update",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/"));
});
const cacheName = "thela-offline-2";
const assets = [
  "/offline.html",
  ...Array.from({ length: 25 }, (_, i) => "/produce/" + i + ".webp"),
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(cacheName).then((c) => c.addAll(assets))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.delete("thela-offline-1")),
);
const cached = async (path) => (await caches.open(cacheName)).match(path);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin) return;
  if (e.request.mode === "navigate" && u.pathname === "/") {
    e.respondWith(fetch(e.request).catch(() => cached("/offline.html")));
    return;
  }
  if (!u.search && assets.includes(u.pathname))
    e.respondWith(cached(u.pathname).then((r) => r || fetch(e.request)));
});
