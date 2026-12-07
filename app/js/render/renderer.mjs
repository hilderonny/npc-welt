// Zeichnet die Welt auf ein Canvas, je nach Zoomstufe als Kacheln, Pixel je Kachel oder Pixel je Chunk.
import { CHUNK_SIZE, GROUND, OBJECTS, chunkBiome } from '../world/generator.mjs';
import { REGION_SIZE, VILLAGE_RADIUS } from '../world/village.mjs';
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
    else if (cam.level === 1) this.drawChunkPixels(cam, figures);
    else this.drawGlobal(cam);
  }

  // Katalogeintrag: eine Zelle (cell) oder übereinanderliegende Zellen (cells)
  terrainSprite(name, dx, dy, size) {
    const e = this.tiles.terrain[name];
    for (const cell of e.cells || [e.cell]) this.sprite(this.terrain, cell, dx, dy, size);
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
        if (t.object) this.terrainSprite(t.object, px, py, s);
      }
    }
    for (const f of figures) {
      const p = toScreen(cam, f.x, f.y, this.width, this.height);
      if (p.x < -s || p.y < -s || p.x > this.width || p.y > this.height) continue;
      if (f.selected) this.marker(p.x, p.y, s);
      for (const layer of LAYER_ORDER) {
        if (f.look[layer])
          this.sprite(this.characters, f.look[layer], Math.floor(p.x), Math.floor(p.y), s);
      }
      if (f.speaking) this.speakerBubble(p.x + s * 0.5, p.y - s * 0.15, s, f.speaking);
      else if (f.thinking) this.bubble(p.x + s * 0.5, p.y - s * 0.15, s);
    }
  }

  // Denkblase „…“ über dem Kopf (x/y = Unterkante Mitte)
  bubble(x, y, s) {
    const ctx = this.ctx;
    const w = s * 0.8;
    const h = s * 0.42;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, h / 2);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#14202a';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#14202a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * w * 0.22, y - h / 2, s * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sprechblase mit Lautsprechersymbol; Größe und Schallbögen nach Lautstärke (1–3)
  speakerBubble(x, y, s, volume) {
    const ctx = this.ctx;
    const k = 0.75 + volume * 0.15;
    const w = s * 0.8 * k;
    const h = s * 0.46 * k;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, h / 3);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#14202a';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    // Lautsprecher: Kästchen + Trichter, rechts davon Schallbögen
    const u = h / 6;
    const cx = x - w * 0.22;
    const cy = y - h / 2;
    ctx.fillStyle = '#14202a';
    ctx.fillRect(cx - u * 1.6, cy - u * 0.8, u * 1.2, u * 1.6);
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.4, cy - u * 0.8);
    ctx.lineTo(cx + u * 0.9, cy - u * 2);
    ctx.lineTo(cx + u * 0.9, cy + u * 2);
    ctx.lineTo(cx - u * 0.4, cy + u * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1, u * 0.55);
    for (let i = 1; i <= volume; i++) {
      ctx.beginPath();
      ctx.arc(cx + u * 0.9, cy, u * (0.9 + i * 1.1), -Math.PI / 4, Math.PI / 4);
      ctx.stroke();
    }
  }

  // Porträt: oberer Teil (Kopf) des zusammengesetzten Sprites auf ein eigenes Canvas
  drawPortrait(canvas, look, rows = 10) {
    const g = canvas.getContext('2d');
    const k = canvas.width / this.tiles.tileSize;
    const step = this.tiles.tileSize + this.tiles.spacing;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const layer of LAYER_ORDER) {
      const cell = look[layer];
      if (!cell) continue;
      g.drawImage(
        this.characters,
        cell[0] * step,
        cell[1] * step,
        this.tiles.tileSize,
        rows,
        0,
        0,
        this.tiles.tileSize * k,
        rows * k,
      );
    }
  }

  // Auswahlring unter den Füßen (Form, nicht nur Farbe)
  marker(x, y, s) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.ellipse(x + s / 2, y + s * 0.92, s * 0.42, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20, 30, 40, 0.8)';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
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

  drawChunkPixels(cam, figures = []) {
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
    // NPCs als Punkte, der verfolgte größer mit Ring
    const ctx = this.ctx;
    for (const f of figures) {
      const p = toScreen(cam, f.x + 0.5, f.y + 0.5, this.width, this.height);
      if (p.x < -8 || p.y < -8 || p.x > this.width + 8 || p.y > this.height + 8) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, f.selected ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#14202a';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      if (f.selected) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    this.ctx.font = '18px VT323, monospace';
    this.ctx.textAlign = 'center';
    for (const site of this.visibleVillages(v)) {
      const p = toScreen(cam, site.x + 0.5, site.y - VILLAGE_RADIUS - 1, this.width, this.height);
      this.label(site.name, p.x, p.y);
    }
  }

  // Dorfnamen gut lesbar: heller Text mit dunklem Rand
  label(text, x, y) {
    const ctx = this.ctx;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 30, 40, 0.85)';
    ctx.fillStyle = '#fff';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }

  visibleVillages(v) {
    const list = [];
    const r0 = (c) => Math.floor((c - VILLAGE_RADIUS) / REGION_SIZE);
    const r1 = (c) => Math.floor((c + VILLAGE_RADIUS) / REGION_SIZE);
    for (let ry = r0(v.y0); ry <= r1(v.y1); ry++)
      for (let rx = r0(v.x0); rx <= r1(v.x1); rx++) {
        const site = this.world.villageSite(rx, ry);
        if (site) list.push(site);
      }
    return list;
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
    // Dörfer als kleine Häuschen (Form statt nur Farbe)
    for (const site of this.visibleVillages(v)) {
      const p = toScreen(cam, site.x, site.y, this.width, this.height);
      this.house(Math.round(p.x), Math.round(p.y));
    }
  }

  house(x, y) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y - 5);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x + 4, y);
    ctx.lineTo(x + 4, y + 5);
    ctx.lineTo(x - 4, y + 5);
    ctx.lineTo(x - 4, y);
    ctx.closePath();
    ctx.fillStyle = '#c4874f';
    ctx.strokeStyle = '#2a1d14';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }
}
