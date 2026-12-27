importScripts("/scram/scramjet.all.js");
const proxyWorker = new ($scramjetLoadWorker().ScramjetServiceWorker)();
self.addEventListener("fetch", (e) =>
  e.respondWith(
    (async () => {
      await proxyWorker.loadConfig();
      return proxyWorker.route(e) ? proxyWorker.fetch(e) : fetch(e.request);
    })(),
  ),
);
