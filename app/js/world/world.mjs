// Welt im Speicher: erzeugte Chunks und Dörfer werden zwischengespeichert (begrenzte Anzahl).
import { CHUNK_SIZE, GROUND, OBJECTS, generateChunk } from './generator.mjs';
import { isWalkable } from './tiles.mjs';
import { VILLAGE_RADIUS, regionOf, villageLayout, villageSite } from './village.mjs';

// Map mit Obergrenze: älteste Einträge fliegen zuerst raus
function remember(map, key, max, make) {
  if (map.has(key)) return map.get(key);
  const value = make();
  if (map.size >= max) map.delete(map.keys().next().value);
  map.set(key, value);
  return value;
}

export class World {
  // villages: Überschreibungen aus app/config/villages.json
  constructor(seed, { maxChunks = 64, villages = {} } = {}) {
    this.seed = seed >>> 0;
    this.maxChunks = maxChunks;
    this.overrides = villages;
    this.chunks = new Map();
    this.layouts = new Map();
    this.sites = new Map();
  }

  chunk(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.chunks.get(key);
    if (c) {
      this.chunks.delete(key);
    } else {
      c = generateChunk(this.seed, cx, cy, (rx, ry) => this.village(rx, ry));
      if (this.chunks.size >= this.maxChunks) this.chunks.delete(this.chunks.keys().next().value);
    }
    this.chunks.set(key, c);
    return c;
  }

  // Dorf einer Region mit Raster und Gebäuden (oder null)
  village(rx, ry) {
    return remember(this.layouts, `${rx},${ry}`, 32, () =>
      villageLayout(this.seed, rx, ry, this.overrides),
    );
  }

  // Nur Lage und Name (günstig, für Übersichten)
  villageSite(rx, ry) {
    return remember(this.sites, `${rx},${ry}`, 20000, () =>
      villageSite(this.seed, rx, ry, this.overrides),
    );
  }

  // Dorf, in dessen Gebiet die Kachel liegt
  villageAt(x, y) {
    const s = this.villageSite(regionOf(x), regionOf(y));
    if (!s || Math.abs(s.x - x) > VILLAGE_RADIUS || Math.abs(s.y - y) > VILLAGE_RADIUS) return null;
    return s;
  }

  // Nächstes Dorf (Suche über Regionen in wachsenden Ringen)
  nearestVillage(x, y, maxRings = 8) {
    const rx = regionOf(x);
    const ry = regionOf(y);
    let best = null;
    let bestD = Infinity;
    for (let r = 0; r <= maxRings; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const s = this.villageSite(rx + dx, ry + dy);
          const d = s ? (s.x - x) ** 2 + (s.y - y) ** 2 : Infinity;
          if (d < bestD) [best, bestD] = [s, d];
        }
      }
      if (best && r > 0) return best; // ein Ring mehr als nötig, da Regionen nicht rund sind
    }
    return best;
  }

  tile(x, y) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cy = Math.floor(y / CHUNK_SIZE);
    const c = this.chunk(cx, cy);
    const i = (y - cy * CHUNK_SIZE) * CHUNK_SIZE + (x - cx * CHUNK_SIZE);
    return { ground: GROUND[c.ground[i]], object: OBJECTS[c.objects[i]] };
  }

  // Nächste begehbare Kachel (Spirale um x/y), z. B. für Startpositionen
  findWalkable(x, y, maxRadius = 512) {
    for (let r = 0; r <= maxRadius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (isWalkable(this.tile(x + dx, y + dy))) return { x: x + dx, y: y + dy };
        }
      }
    }
    return null;
  }
}
