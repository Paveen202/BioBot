const BASE = new URL(".", self.location).pathname;
const CACHE = "biobot-shell-v46";
const SHELL = [
  BASE,
  BASE + "index.html",
  BASE + "play.html",
  BASE + "conservation.html",
  BASE + "floaunapedia.html",
  BASE + "animalpedia.html",
  BASE + "plantpedia.html",
  BASE + "plantpedia.js",
  BASE + "iucn-plants-1000.js",
  BASE + "minigames.html",
  BASE + "bio-city.html",
  BASE + "merchandise.html",
  BASE + "settings.html",
  BASE + "tips.html",
  BASE + "disaster-risk.html",
  BASE + "pollution.html",
  BASE + "merch-catalog.js",
  BASE + "merch-catalog.js?v=wardrobe-1",
  BASE + "merchandise.js",
  BASE + "merchandise.js?v=wardrobe-1",
  BASE + "custom-background.js",
  BASE + "conservation-toolkit.js",
  BASE + "conservation-toolkit.js?v=sitewide-conservation-1",
  BASE + "settings.js",
  BASE + "battle.html",
  BASE + "styles.css",
  BASE + "styles.css?v=sitewide-conservation-1",
  BASE + "animalpedia.js",
  BASE + "plantpedia.js",
  BASE + "minigames.js",
  BASE + "minigames.js?v=minigames-collection-1",
  BASE + "minigames.js?v=sitewide-conservation-1",
  BASE + "eco-builder.js?v=eco-builder-7",
  BASE + "minigames.js?v=rescue-round-v3",
  BASE + "bio-city.js",
  BASE + "battle-3d.js",
  BASE + "profile.js",
  BASE + "supabase-config.js",
  BASE + "bio-city-catalog.json",
  BASE + "bio-city-catalog.js",
  BASE + "iucn-animals-1000.js",
  BASE + "manifest.webmanifest",
  BASE + "icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  if (new URL(request.url).pathname.endsWith("/styles.css")) {
    event.respondWith(fetch(request, { cache: "no-cache" }).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request)));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy));
      return response;
    }).catch(() => caches.match(request).then(cached => cached || caches.match(BASE + "index.html"))));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(request, copy)); }
    return response;
  })));
});
