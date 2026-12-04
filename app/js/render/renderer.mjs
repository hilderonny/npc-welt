// Zeichnet die Welt auf ein Canvas, je nach Zoomstufe als Kacheln, Pixel je Kachel oder Pixel je Chunk.
import { CHUNK_SIZE, GROUND, OBJECTS, chunkBiome } from '../world/generator.mjs';
import { LAYER_ORDER } from '../world/character.mjs';
import { pxPerTile, toScreen, visibleTiles } from './camera.mjs';

const BIOME_COLORS = {
  ocean: '#3f8fb5',
  beach: '#e4d8bd',
  meadow: '#8cc334',
  forest: '#4c935c',
  desert: '#d9c48f',
  mountains: '#a8b6b7',
};

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Bild nicht geladen: ${src}`));
    img.src = src;
  });
}

export class Renderer {
  constructor(canvas, world, { terrainImage, characterImage, tiles }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.terrain = terrainImage;
    this.characters = characterImage;
    this.tiles = tiles;
    this.chunkPixels = new Map(); // Chunk → kleines Canvas, 1 Pixel je Kachel
    this.biomeCache = new Map();
  }

  resize(widthCss, heightCss, dpr) {
    this.width = widthCss;
    this.height = heightCss;
    this.canvas.width = Math.round(widthCss * dpr);
    this.canvas.height = Math.round(heightCss * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  draw(cam, figures = []) {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#1b2a33';
    ctx.fillRect(0, 0, this.width, this.height);
    if (cam.level === 0) this.drawTiles(cam, figures);
    else if (cam.level === 1) this.drawChunkPixels(cam);
    else this.drawGlobal(cam);
  }

  sprite(img, [col, row], dx, dy, size) {
    const step = this.tiles.tileSize + this.tiles.spacing;
    const t = this.tiles.tileSize;
    this.ctx.drawImage(img, col * step, row * step, t, t, dx, dy, size, size);
  }

  drawTiles(cam, figures) {
    const s = pxPerTile(cam);
    const v = visibleTiles(cam, this.width, this.height);
    const terrain = this.tiles.terrain;
    for (let y = v.y0; y <= v.y1; y++) {
      for (let x = v.x0; x <= v.x1; x++) {
        const t = this.world.tile(x, y);
        const p = toScreen(cam, x, y, this.width, this.height);
        const px = Math.floor(p.x);
        const py = Math.floor(p.y);
        this.sprite(this.terrain, terrain[t.ground].cell, px, py, s + 1);
        if (t.object) this.sprite(this.terrain, terrain[t.object].cell, px, py, s);
      }
    }
    for (const f of figures) {
      const p = toScreen(cam, f.x, f.y, this.width, this.height);
      if (p.x < -s || p.y < -s || p.x > this.width || p.y > this.height) continue;
      for (const layer of LAYER_ORDER) {
        if (f.look[layer])
          this.sprite(this.characters, f.look[layer], Math.floor(p.x), Math.floor(p.y), s);
      }
    }
  }

  chunkCanvas(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.chunkPixels.get(key);
    if (c) return c;
    const chunk = this.world.chunk(cx, cy);
    c = document.createElement('canvas');
    c.width = c.height = CHUNK_SIZE;
    const g = c.getContext('2d');
    const img = g.createImageData(CHUNK_SIZE, CHUNK_SIZE);
    const rgb = (name) => {
      const hex = this.tiles.terrain[name].color;
      return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    };
    const ground = GROUND.map(rgb);
    const objects = OBJECTS.map((o) => (o ? rgb(o) : null));
    for (let i = 0; i < chunk.ground.length; i++) {
      const col = objects[chunk.objects[i]] || ground[chunk.ground[i]];
      img.data.set([...col, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    if (this.chunkPixels.size > 64) this.chunkPixels.delete(this.chunkPixels.keys().next().value);
    this.chunkPixels.set(key, c);
    return c;
  }

  drawChunkPixels(cam) {
    const s = pxPerTile(cam);
    const v = visibleTiles(cam, this.width, this.height);
    for (let cy = Math.floor(v.y0 / CHUNK_SIZE); cy <= Math.floor(v.y1 / CHUNK_SIZE); cy++) {
      for (let cx = Math.floor(v.x0 / CHUNK_SIZE); cx <= Math.floor(v.x1 / CHUNK_SIZE); cx++) {
        const p = toScreen(cam, cx * CHUNK_SIZE, cy * CHUNK_SIZE, this.width, this.height);
        this.ctx.drawImage(
          this.chunkCanvas(cx, cy),
          Math.floor(p.x),
          Math.floor(p.y),
          CHUNK_SIZE * s,
          CHUNK_SIZE * s,
        );
      }
    }
  }

  drawGlobal(cam) {
    const s = pxPerTile(cam) * CHUNK_SIZE;
    const v = visibleTiles(cam, this.width, this.height);
    for (let cy = Math.floor(v.y0 / CHUNK_SIZE); cy <= Math.floor(v.y1 / CHUNK_SIZE); cy++) {
      for (let cx = Math.floor(v.x0 / CHUNK_SIZE); cx <= Math.floor(v.x1 / CHUNK_SIZE); cx++) {
        const key = `${cx},${cy}`;
        let biome = this.biomeCache.get(key);
        if (!biome) {
          biome = chunkBiome(this.world.seed, cx, cy);
          if (this.biomeCache.size > 20000) this.biomeCache.clear();
          this.biomeCache.set(key, biome);
        }
        const p = toScreen(cam, cx * CHUNK_SIZE, cy * CHUNK_SIZE, this.width, this.height);
        this.ctx.fillStyle = BIOME_COLORS[biome];
        this.ctx.fillRect(Math.floor(p.x), Math.floor(p.y), Math.ceil(s), Math.ceil(s));
      }
    }
  }
}
