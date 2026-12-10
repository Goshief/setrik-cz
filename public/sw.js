const CACHE = "setrik-shell-v4";
const SHELL = ["/manifest.webmanifest", "/setrik-pwa-logo.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" }).catch(async () => {
        const cached = await caches.match("/");
        return cached || Response.error();
      }),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        return cached || Response.error();
      }),
    );
    return;
  }

  if (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (!response || !response.ok || response.type !== "basic") return response;
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        });
      }),
    );
  }
});

self.addEventListener("push", (event) => {
  event.waitUntil(self.registration.showNotification("Hlídač ceny · limit dosažen", {
    body: "Nová nabídka je pod zvonečkem. Klepni pro otevření Šetříku.",
    icon: "/setrik-pwa-logo.svg",
    tag: "setrik-account-price-alert",
    data: { path: "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  if (event.notification.tag !== "setrik-account-price-alert") return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const siteWindow = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (siteWindow) await siteWindow.focus();
    else await self.clients.openWindow("/");
  })());
});
