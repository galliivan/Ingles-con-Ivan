importScripts("./precache.js");
const prefix = "ivan-shell:" + self.registration.scope + "|";
const current = prefix + version;
const assets = new Map(
  files.map(([name, integrity]) => [
    new URL(name, self.registration.scope).href,
    integrity,
  ]),
);

// Leave a working installation active until every tab using it has closed.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current);
      await cache.addAll(
        Array.from(
          assets,
          ([url, integrity]) =>
            new Request(url, {
              cache: "reload",
              integrity,
              credentials: "omit",
              redirect: "error",
            }),
        ),
      );
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== current) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (event.request.mode === "navigate") {
    url.search = "";
    if (url.href === self.registration.scope) url.pathname += "index.html";
  }
  if (!assets.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(current);
      return (await cache.match(url.href)) || fetch(event.request);
    })(),
  );
});
