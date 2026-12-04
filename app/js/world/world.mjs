// Welt im Speicher: erzeugte Chunks werden zwischengespeichert (begrenzte Anzahl).
import { CHUNK_SIZE, GROUND, OBJECTS, generateChunk } from './generator.mjs';

export class World {
  constructor(seed, { maxChunks = 64 } = {}) {
    this.seed = seed >>> 0;
    this.maxChunks = maxChunks;
    this.chunks = new Map();
  }

  chunk(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.chunks.get(key);
    if (c) {
      this.chunks.delete(key);
    } else {
      c = generateChunk(this.seed, cx, cy);
      if (this.chunks.size >= this.maxChunks) this.chunks.delete(this.chunks.keys().next().value);
    }
    this.chunks.set(key, c);
    return c;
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
          const t = this.tile(x + dx, y + dy);
          if (t.ground !== 'water' && !t.object) return { x: x + dx, y: y + dy };
        }
      }
    }
    return null;
  }
}
