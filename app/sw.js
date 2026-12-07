// Automatisch erzeugt von scripts/gen-sw.mjs – nicht von Hand ändern.
// Hält alle Dateien der App vorrätig (offline nutzbar). Spielstände liegen in IndexedDB, nicht hier.
const CACHE = 'npc-welt-7c55f8fe5eed';
const FILES = [
  "./",
  "./assets/fonts/LICENSE-vt323.txt",
  "./assets/fonts/vt323.woff2",
  "./assets/kenney/LICENSE-roguelike-characters.txt",
  "./assets/kenney/LICENSE-roguelike-pack.txt",
  "./assets/kenney/characters.png",
  "./assets/kenney/terrain.png",
  "./assets/tiles.json",
  "./config/npcs.json",
  "./config/villages.json",
  "./config/world.json",
  "./css/app.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./index.html",
  "./js/core/rng.mjs",
  "./js/core/savegame.mjs",
  "./js/core/storage.mjs",
  "./js/main.mjs",
  "./js/render/camera.mjs",
  "./js/render/renderer.mjs",
  "./js/sim/brain.mjs",
  "./js/sim/describe.mjs",
  "./js/sim/events.mjs",
  "./js/sim/path.mjs",
  "./js/sim/residents.mjs",
  "./js/sim/simulation.mjs",
  "./js/sim/speech.mjs",
  "./js/world/biome.mjs",
  "./js/world/character.mjs",
  "./js/world/generator.mjs",
  "./js/world/noise.mjs",
  "./js/world/tiles.mjs",
  "./js/world/village.mjs",
  "./js/world/world.mjs",
  "./manifest.webmanifest",
  "./vendor/vue.global.prod.js"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)),
  );
});
