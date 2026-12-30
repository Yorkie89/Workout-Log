// Keeps a copy of the app's own files so it opens without internet. It never touches your records.
// Change VERSION here AND in js/config.js for every release. List any new file below.
const VERSION = "1.7.0";
const PREFIX = "workout-log-files-", CACHE = PREFIX + VERSION;
const FILES = [
  "./", "./manifest.webmanifest", "./css/app.css",
  "./js/app.js", "./js/backup.js", "./js/cloud.js", "./js/config.js", "./js/data.js", "./js/device.js", "./js/library.js", "./js/logic.js", "./js/programme.js", "./js/readymade.js", "./js/share.js", "./js/state.js", "./js/store.js", "./js/trends.js", "./js/util.js",
  "./js/views/charts.js", "./js/views/dashboard.js", "./js/views/home.js", "./js/views/parts.js", "./js/views/programme.js", "./js/views/settings.js", "./js/views/share.js", "./js/views/trend.js", "./js/views/workout.js",
  "./fonts/anybody.woff2", "./fonts/OFL.txt", "./brand/mark-on-dark.svg", "./brand/mark-on-light.svg",
  "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png",
];

self.addEventListener("install", ev => ev.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))));

// A new version waits until you tap Update, so it can't interrupt a workout.
self.addEventListener("message", ev => { if (ev.data === "activate") self.skipWaiting(); });

self.addEventListener("activate", ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", ev => {
  const r = ev.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  ev.respondWith((async () => {
    const c = await caches.open(CACHE);
    return (await c.match(r.mode === "navigate" ? "./" : r, { ignoreSearch: true })) ?? fetch(r);
  })());
});
