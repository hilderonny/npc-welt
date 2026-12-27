// Draws the world on a canvas: from tiles (normal), one dot per tile (chunk overview), as a map.
// What is drawn where is decided by ground.mjs, scene.mjs and worldmap.mjs.
//
// Two canvases on top of each other: the lower one (scene) has one pixel per sprite pixel and is
// enlarged by the browser in one piece. So tiles always fit together without gaps, also at a
// fractional devicePixelRatio, and little has to be drawn. The upper one has the resolution of the
// screen: bubbles, names and the chunk overview.
import { CHUNK_SIZE, GROUND, OBJECTS, chunkBiome } from '../world/generator.mjs';
import { REGION_SIZE, VILLAGE_RADIUS } from '../world/village.mjs';
import { LAYER_ORDER } from '../world/character.mjs';
import { QUARTERS } from './autotile.mjs';
import { pxPerTile, toScreen, visibleTiles } from './camera.mjs';
import { DIRECTIONS, STEPS, figureOf, paintFigure } from './figure.mjs';
import { groundLayers, tileView } from './ground.mjs';
import { byFoot, houseStyle, objectsIn } from './scene.mjs';
import { freeLabels, mapItems, mapLayers, villageItems } from './worldmap.mjs';

const T = 16; // sprite pixels per tile
const BLOCK = 16; // tiles per side of a cached piece of ground
const MAX_PICTURES = 96; // of cached ground, 256 KB each; an animated block has up to 4
const FEET = 15; // sprite pixels from the top of the tile to the lower edge of a figure
const TALLEST = 8 * T; // no object is higher (house with chimney)
const MAX_LOOKS = 200; // cached figures, 25 KB each
const PORTRAIT_ROWS = 16; // sprite pixels
const SMOKE_STEPS = 24; // animation steps a puff of smoke lives

const INK = '#3b2536';
const PAPER = '#fbe9c6';
const LIGHT = '#fff6df';

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Bild nicht geladen: ${src}`));
    img.src = src;
  });
}

function smallCanvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

// Puts the cells of the tile set together again: every tile and frame in one piece, so that a tree
// or a well is a single copy. Result: { image, tiles: name → { w, h, frames: [[x, y], …] } }
function assemble(image, { tiles }) {
  const WIDTH = 32 * T;
  const placed = {};
  let [x, y, row] = [0, 0, 0];
  for (const [name, t] of Object.entries(tiles)) {
    const w = t.w * T;
    const h = t.h * T;
    const frames = t.frames.map(() => {
      if (x + w > WIDTH) [x, y, row] = [0, y + row, 0];
      const at = [x, y];
      x += w;
      row = Math.max(row, h);
      return at;
    });
    placed[name] = { w, h, frames };
  }
  const canvas = smallCanvas(WIDTH, y + row);
  const g = canvas.getContext('2d');
  for (const [name, t] of Object.entries(tiles))
    t.frames.forEach((cells, f) => {
      const [ox, oy] = placed[name].frames[f];
      cells.forEach((cell, i) => {
        if (!cell) return;
        const dx = ox + (i % t.w) * T;
        const dy = oy + Math.floor(i / t.w) * T;
        g.drawImage(image, cell[0] * T, cell[1] * T, T, T, dx, dy, T, T);
      });
    });
  return { image: canvas, tiles: placed };
}

export class Renderer {
  // stageAt(object, x, y): how far a plant has grown (sim/food.mjs)
  constructor(canvas, scene, world, { tilesetImage, tileset, tiles, stageAt }) {
    this.stageAt = stageAt;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    const tileAt = tileView(world);
    this.ground = {
      name: 'world',
      layersAt: (x, y) => groundLayers(tileAt, x, y),
      stillIn: (area) => objectsIn(world, area, true),
    };
    const biomeAt = (cx, cy) => this.biome(cx, cy);
    this.map = {
      name: 'map',
      layersAt: (cx, cy) => mapLayers(biomeAt, cx, cy),
      stillIn: (area) => this.itemsOnMap(area),
    };
    this.atlas = assemble(tilesetImage, tileset);
    this.colors = tileset.colors;
    this.templates = tileset.figures;
    this.figureColors = tiles.figureColors;
    this.scene = scene;
    this.g = scene.getContext('2d', { alpha: false }); // always fully covered
    this.blocks = new Map(); // piece of ground → canvas and its animated tiles
    this.looks = new Map(); // look → pictures of the figure
    this.chunkPixels = new Map(); // chunk → small canvas, 1 pixel per tile
    this.biomeCache = new Map();
  }

  resize(widthCss, heightCss, dpr) {
    this.width = widthCss;
    this.height = heightCss;
    this.dpr = dpr;
    this.canvas.width = Math.round(widthCss * dpr);
    this.canvas.height = Math.round(heightCss * dpr);
    // Even size: the camera is exactly in the middle. One pixel more on each side for rounding
    this.scene.width = 2 * Math.ceil(widthCss / 4) + 2;
    this.scene.height = 2 * Math.ceil(heightCss / 4) + 2;
    // Centre of the scene = centre of the screen, see onScreen()
    const { style, width, height } = this.scene;
    style.width = `${width * 2}px`;
    style.height = `${height * 2}px`;
    style.left = `${widthCss / 2 - width}px`;
    style.top = `${heightCss / 2 - height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // step: animation clock, one step per 100 ms; always 0 = everything stands still
  draw(cam, figures = [], step = 0) {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.width, this.height);
    this.scene.hidden = cam.level === 1;
    this.step = step;
    if (cam.level === 0) this.drawTiles(cam, figures);
    else if (cam.level === 1) this.drawChunkPixels(cam, figures);
    else this.drawMap(cam);
  }

  // ---------- tiles ----------

  // Number of the picture for a tile with n pictures: water has 4, everything else 2
  frame(n, phase = 0) {
    if (n === 1) return 0;
    return n === 4 ? (this.step >> 1) & 3 : ((this.step >> 2) + phase) & 1;
  }

  // clip { x, y, w, h }: draw only this part of the canvas
  put(g, tile, x, y, frame = 0, clip = null) {
    const { w, h, frames } = this.atlas.tiles[tile];
    const [sx, sy] = frames[frame];
    if (!clip) return g.drawImage(this.atlas.image, sx, sy, w, h, x, y, w, h);
    const x0 = Math.max(x, clip.x);
    const y0 = Math.max(y, clip.y);
    const cw = Math.min(x + w, clip.x + clip.w) - x0;
    const ch = Math.min(y + h, clip.y + clip.h) - y0;
    if (cw <= 0 || ch <= 0) return;
    g.drawImage(this.atlas.image, sx + x0 - x, sy + y0 - y, cw, ch, x0, y0, cw, ch);
  }

  // Layer from ground.mjs or worldmap.mjs: whole tile or four quarters
  putLayer(g, layer, x, y, frame = 0) {
    if (!layer.cases) return this.put(g, layer.tile, x, y, frame);
    const q = T / 2;
    layer.cases.forEach((name, i) => {
      const [sx, sy] = this.atlas.tiles[`${layer.tile}_${name}`].frames[frame];
      const dx = QUARTERS[i][0] * q;
      const dy = QUARTERS[i][1] * q;
      g.drawImage(this.atlas.image, sx + dx, sy + dy, q, q, x + dx, y + dy, q, q);
    });
  }

  layerFrames = (layer) =>
    this.atlas.tiles[layer.cases ? `${layer.tile}_full` : layer.tile].frames.length;

  // Origin and size of the scene in sprite pixels of the world (or of the map)
  view(centreX, centreY) {
    const { width: w, height: h } = this.scene;
    return { x: Math.round(centreX) - w / 2, y: Math.round(centreY) - h / 2, w, h };
  }

  // Position on the scene → CSS pixels
  onScreen(x, y) {
    return {
      x: this.width / 2 + (x - this.scene.width / 2) * 2,
      y: this.height / 2 + (y - this.scene.height / 2) * 2,
    };
  }

  // ---------- ground in blocks ----------

  // source { name, layersAt(x, y), stillIn(area) }: what the world or the map consists of.
  // A block is a picture of BLOCK × BLOCK tiles with ground, shadows and everything that never
  // changes. It is drawn once per animation frame and reused.
  block(source, bx, by) {
    const key = `${source.name},${bx},${by}`;
    let b = this.blocks.get(key);
    if (b)
      this.blocks.delete(key); // used last → evicted last
    else b = this.newBlock(source, bx, by);
    this.blocks.set(key, b);
    const f = this.frame(b.n);
    if (!b.pictures[f]) {
      const g = this.newPicture(b, f);
      g.drawImage(b.pictures[b.first], 0, 0);
      for (const cell of b.animated) this.paint(g, b, [cell], { ...cell, w: T, h: T });
    }
    return b.pictures[f];
  }

  newBlock(source, bx, by) {
    const cells = [];
    for (let ty = 0; ty < BLOCK; ty++)
      for (let tx = 0; tx < BLOCK; tx++) {
        const layers = source.layersAt(bx * BLOCK + tx, by * BLOCK + ty);
        cells.push({ layers, x: tx * T, y: ty * T, n: Math.max(...layers.map(this.layerFrames)) });
      }
    const [x0, y0] = [bx * BLOCK, by * BLOCK];
    const b = {
      n: Math.max(...cells.map((c) => c.n)), // number of animation frames
      animated: cells.filter((c) => c.n > 1),
      still: source.stillIn({ x0, y0, x1: x0 + BLOCK - 1, y1: y0 + BLOCK - 1 }),
      x: x0 * T,
      y: y0 * T,
      pictures: [],
    };
    b.first = this.frame(b.n);
    const g = this.newPicture(b, b.first);
    this.paint(g, b, cells, { x: 0, y: 0, w: BLOCK * T, h: BLOCK * T });
    return b;
  }

  newPicture(b, f) {
    b.pictures[f] = smallCanvas(BLOCK * T, BLOCK * T);
    return b.pictures[f].getContext('2d');
  }

  // Paints some cells of a block and everything that stands on them, only inside clip
  paint(g, b, cells, clip) {
    for (const c of cells)
      for (const layer of c.layers)
        this.putLayer(g, layer, c.x, c.y, this.frame(this.layerFrames(layer)));
    for (const item of b.still)
      for (const s of item.shadows || []) this.put(g, s.tile, s.x - b.x, s.y - b.y, 0, clip);
    for (const item of b.still) this.drawItem(g, item, b, clip);
  }

  drawBlocks(source, v) {
    const size = BLOCK * T;
    let visible = 0;
    for (let by = Math.floor(v.y / size); by * size < v.y + v.h; by++)
      for (let bx = Math.floor(v.x / size); bx * size < v.x + v.w; bx++) {
        this.g.drawImage(this.block(source, bx, by), bx * size - v.x, by * size - v.y);
        visible++;
      }
    // Oldest blocks go first; what is on the screen always stays
    let pictures = 0;
    for (const b of this.blocks.values()) pictures += b.n;
    for (const [key, b] of this.blocks) {
      if (pictures <= MAX_PICTURES || this.blocks.size <= visible) break;
      this.blocks.delete(key);
      pictures -= b.n;
    }
  }

  // ---------- normal view ----------

  drawTiles(cam, figures) {
    const g = this.g;
    const v = this.view(cam.x * T, cam.y * T);
    this.drawBlocks(this.ground, v);
    const area = {
      x0: Math.floor(v.x / T),
      y0: Math.floor(v.y / T),
      x1: Math.floor((v.x + v.w - 1) / T),
      y1: Math.floor((v.y + v.h - 1) / T),
    };
    const key = Object.values(area).join();
    if (this.still?.key !== key) this.still = { key, list: objectsIn(this.world, area, true) };
    const still = this.still.list;
    const people = [];
    for (const f of figures) {
      const x = Math.round(f.x * T);
      const y = Math.round(f.y * T);
      if (x <= v.x - 2 * T || y <= v.y - 2 * T || x >= v.x + v.w + T || y >= v.y + v.h + 2 * T)
        continue;
      const { width: w, height: h } = this.templates;
      // The feet stand on the tile, the head reaches into the one above
      const top = y + FEET - h;
      people.push({ figure: f, x, y: top, tileY: y, foot: y + 14, box: { x, y: top, w, h } });
    }
    for (const p of people) {
      const [tile, dx, dy] = p.figure.selected ? ['ring', -8, 3] : ['shadow_fig', 0, 0];
      this.put(g, tile, p.x + dx - v.x, p.tileY + dy - v.y);
      this.cover(p.foot, { x: p.x + dx, y: p.tileY + dy, ...this.size(tile) }, still, v);
    }
    // The still objects are already there. Whatever moves is drawn over them, then what stands in
    // front of it once more, cut to its box
    for (const item of [...objectsIn(this.world, area, false, this.stageAt), ...people].sort(
      byFoot,
    )) {
      this.drawItem(g, item, v);
      this.cover(item.foot, this.boxOf(item), still, v);
    }
    // Front half of the ring once more: shows where the followed figure is behind a house
    const followed = people.find((p) => p.figure.selected);
    if (followed) {
      this.ringFront(followed.x - v.x - 8, followed.tileY - v.y + 3);
      // but not over the head of somebody who stands in front
      for (const p of people.sort(byFoot))
        if (
          p.foot > followed.foot &&
          Math.abs(p.x - followed.x) < 2 * T &&
          p.y < followed.foot + T
        ) {
          this.drawItem(g, p, v);
          this.cover(p.foot, p.box, still, v);
        }
    }
    for (const p of people) {
      if (!p.figure.speaking && !p.figure.thinking) continue;
      const { top } = this.figurePictures(p.figure.look);
      const s = this.onScreen(p.x - v.x + T / 2, p.y - v.y + top - 2);
      if (p.figure.speaking) this.speakerBubble(s.x, s.y, p.figure.speaking);
      else this.bubble(s.x, s.y);
    }
  }

  size(tile) {
    const { w, h } = this.atlas.tiles[tile];
    return { w, h };
  }

  boxOf(item) {
    if (item.box) return item.box;
    // Smoke rises 30 pixels and drifts to the right
    if (item.tile === 'smoke') return { x: item.x - 2, y: item.y - 30, w: T + 12, h: T + 30 };
    return { x: item.x, y: item.y, ...this.size(item.tile) };
  }

  // Draws the still objects (sorted by foot line) that stand in front of foot over the box
  cover(foot, box, still, v) {
    let i = 0;
    let end = still.length;
    while (i < end) {
      const mid = (i + end) >> 1;
      if (still[mid].foot > foot) end = mid;
      else i = mid + 1;
    }
    let clip = null;
    for (; i < still.length && still[i].foot < box.y + box.h + TALLEST; i++) {
      const b = this.boxOf(still[i]);
      const apart =
        b.x >= box.x + box.w || b.x + b.w <= box.x || b.y >= box.y + box.h || b.y + b.h <= box.y;
      if (apart) continue;
      clip ??= { ...box, x: box.x - v.x, y: box.y - v.y };
      this.drawItem(this.g, still[i], v, clip);
    }
  }

  // o: origin of the canvas in sprite pixels of the world
  drawItem(g, item, o, clip = null) {
    const x = item.x - o.x;
    const y = item.y - o.y;
    if (item.figure) this.drawFigure(g, item.figure, x, y);
    else if (item.tile === 'smoke') this.drawSmoke(g, x, y);
    else if (item.parts) {
      for (const p of item.parts) this.put(g, p.tile, p.x - o.x, p.y - o.y, 0, clip);
    } else {
      const n = this.atlas.tiles[item.tile].frames.length;
      this.put(g, item.tile, x, y, this.frame(n, item.phase), clip);
    }
  }

  drawFigure(g, { look, direction, step }, x, y) {
    const { width: w, height: h } = this.templates;
    const column = DIRECTIONS.indexOf(direction) * STEPS + step;
    g.drawImage(this.figurePictures(look).image, column * w, 0, w, h, x, y, w, h);
  }

  // All directions and steps of a look side by side, painted once; top = first row with pixels
  figurePictures(look) {
    const key = LAYER_ORDER.map((layer) => look[layer]).join(';');
    let entry = this.looks.get(key);
    if (entry)
      this.looks.delete(key); // used last → dropped last
    else {
      const { width: w, height: h } = this.templates;
      const figure = figureOf(look, this.figureColors);
      const image = smallCanvas(w * STEPS * DIRECTIONS.length, h);
      const g = image.getContext('2d');
      DIRECTIONS.forEach((direction, d) => {
        for (let step = 0; step < STEPS; step++) {
          const pixels = new ImageData(paintFigure(this.templates, figure, direction, step), w, h);
          g.putImageData(pixels, (d * STEPS + step) * w, 0);
        }
      });
      const front = paintFigure(this.templates, figure, 'down', 0);
      entry = { image, top: Math.floor(front.findIndex((v) => v > 0) / 4 / w) };
      if (this.looks.size >= MAX_LOOKS) this.looks.delete(this.looks.keys().next().value);
    }
    this.looks.set(key, entry);
    return entry;
  }

  // Three puffs that rise and grow
  drawSmoke(g, x, y) {
    for (let k = 0; k < 3; k++) {
      const t = ((this.step + k * 8) % SMOKE_STEPS) / SMOKE_STEPS;
      const dx = Math.round(Math.sin(t * 6) * 2 + t * 7);
      this.put(g, 'smoke', x + dx, y - Math.round(t * 30), Math.floor(t * 3));
    }
  }

  ringFront(x, y) {
    const t = this.atlas.tiles.ring;
    const [sx, sy] = t.frames[0];
    const h = 7;
    const from = t.h - h;
    this.g.drawImage(this.atlas.image, sx, sy + from, t.w, h, x, y + from, t.w, h);
  }

  // Paper note above the head (x/y = bottom centre, CSS pixels)
  note(x, y, w, h) {
    const ctx = this.ctx;
    const left = Math.round(x - w / 2);
    const top = Math.round(y - h);
    ctx.fillStyle = 'rgba(59, 37, 54, 0.45)';
    ctx.fillRect(left - 2, top + h, w + 4, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(left - 2, top - 2, w + 4, h + 4);
    ctx.fillStyle = PAPER;
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = INK;
  }

  // Thinking bubble "…"
  bubble(x, y) {
    this.note(x, y, 26, 14);
    for (let i = -1; i <= 1; i++) this.ctx.fillRect(Math.round(x) + i * 7 - 2, y - 9, 4, 4);
  }

  // Speech bubble with speaker symbol; size and sound arcs by volume (1–3)
  speakerBubble(x, y, volume) {
    const ctx = this.ctx;
    const w = 24 + volume * 6;
    const h = 16 + volume * 4;
    this.note(x, y, w, h);
    // Speaker: box + cone, sound arcs to the right of it
    const u = h / 9;
    const cx = x - w * 0.18;
    const cy = y - h / 2;
    ctx.fillRect(cx - u * 1.6, cy - u * 0.8, u * 1.2, u * 1.6);
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.4, cy - u * 0.8);
    ctx.lineTo(cx + u * 0.9, cy - u * 2);
    ctx.lineTo(cx + u * 0.9, cy + u * 2);
    ctx.lineTo(cx - u * 0.4, cy + u * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, u * 0.7);
    for (let i = 1; i <= volume; i++) {
      ctx.beginPath();
      ctx.arc(cx + u * 0.9, cy, u * (0.6 + i * 1.2), -Math.PI / 4, Math.PI / 4);
      ctx.stroke();
    }
  }

  // Portrait: head and shoulders from the front; the tip of a tall hat is cut off
  drawPortrait(canvas, look) {
    const g = canvas.getContext('2d');
    const k = canvas.height / PORTRAIT_ROWS;
    const { width: w, headY } = this.templates;
    const left = Math.round((canvas.width - w * k) / 2);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(
      this.figurePictures(look).image,
      0,
      headY,
      w,
      PORTRAIT_ROWS,
      left,
      0,
      w * k,
      PORTRAIT_ROWS * k,
    );
  }

  // ---------- chunk overview ----------

  chunkCanvas(cx, cy) {
    const key = `${cx},${cy}`;
    let c = this.chunkPixels.get(key);
    if (c) return c;
    const chunk = this.world.chunk(cx, cy);
    c = smallCanvas(CHUNK_SIZE, CHUNK_SIZE);
    const g = c.getContext('2d');
    const img = g.createImageData(CHUNK_SIZE, CHUNK_SIZE);
    const rgb = (name) => {
      const hex = this.colors[name];
      return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    };
    const ground = GROUND.map(rgb);
    const objects = OBJECTS.map((o) => (o ? rgb(o) : null));
    for (let i = 0; i < chunk.ground.length; i++) {
      const col = objects[chunk.objects[i]] || ground[chunk.ground[i]];
      img.data.set([...col, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
    // Roofs in the same colour as in the normal view
    if (chunk.village) {
      const [, rx, ry] = chunk.village.split(':').map(Number);
      for (const b of this.world.village(rx, ry).buildings) {
        if (b.type !== 'house') continue;
        g.fillStyle = this.colors[`roof_${houseStyle(b.id).roof}`];
        g.fillRect(b.x - cx * CHUNK_SIZE, b.y - cy * CHUNK_SIZE, b.w, b.h - 1);
      }
    }
    if (this.chunkPixels.size > 64) this.chunkPixels.delete(this.chunkPixels.keys().next().value);
    this.chunkPixels.set(key, c);
    return c;
  }

  drawChunkPixels(cam, figures = []) {
    const v = visibleTiles(cam, this.width, this.height);
    // Edges on whole device pixels, neighbours share them
    const edge = (c, centre, size) =>
      Math.round((size / 2 + (c * CHUNK_SIZE - centre) * pxPerTile(cam)) * this.dpr);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let cy = Math.floor(v.y0 / CHUNK_SIZE); cy <= Math.floor(v.y1 / CHUNK_SIZE); cy++) {
      for (let cx = Math.floor(v.x0 / CHUNK_SIZE); cx <= Math.floor(v.x1 / CHUNK_SIZE); cx++) {
        const x = edge(cx, cam.x, this.width);
        const y = edge(cy, cam.y, this.height);
        const w = edge(cx + 1, cam.x, this.width) - x;
        const h = edge(cy + 1, cam.y, this.height) - y;
        ctx.drawImage(this.chunkCanvas(cx, cy), x, y, w, h);
      }
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // NPCs as dots, the followed one larger with a ring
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
    ctx.font = '18px VT323, monospace';
    for (const site of this.visibleVillages(v)) {
      const p = toScreen(cam, site.x + 0.5, site.y - VILLAGE_RADIUS - 1, this.width, this.height);
      this.label(site.name, p.x, p.y);
    }
  }

  // Village names easy to read: light text with dark outline
  label(text, x, y) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.fillStyle = LIGHT;
    ctx.strokeText(text, Math.round(x), Math.round(y));
    ctx.fillText(text, Math.round(x), Math.round(y));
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

  // ---------- world map ----------

  biome(cx, cy) {
    const key = `${cx},${cy}`;
    let biome = this.biomeCache.get(key);
    if (!biome) {
      biome = chunkBiome(this.world.seed, cx, cy);
      if (this.biomeCache.size > 20000) this.biomeCache.clear();
      this.biomeCache.set(key, biome);
    }
    return biome;
  }

  // Mountains and villages that can be seen in an area of chunks
  itemsOnMap({ x0, y0, x1, y1 }) {
    // Larger than their tile, and mountains keep away from villages
    const near = { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 };
    return mapItems((cx, cy) => this.biome(cx, cy), this.villagesOnMap(near, 3), near);
  }

  villagesOnMap(area, margin) {
    return this.visibleVillages({
      x0: (area.x0 - margin) * CHUNK_SIZE,
      y0: (area.y0 - margin) * CHUNK_SIZE,
      x1: (area.x1 + margin) * CHUNK_SIZE,
      y1: (area.y1 + margin) * CHUNK_SIZE,
    });
  }

  drawMap(cam) {
    const v = this.view((cam.x / CHUNK_SIZE) * T, (cam.y / CHUNK_SIZE) * T);
    this.drawBlocks(this.map, v);
    for (const l of this.labelsOnMap(v)) {
      const p = this.onScreen(l.x - v.x, l.y - v.y);
      this.label(l.name, p.x, p.y);
    }
  }

  // Names on the map that do not cover each other, positions in map pixels. Villages around the
  // screen take part in the choice, so that it does not change while panning. Kept until the view
  // reaches other chunks.
  labelsOnMap(v) {
    const area = {
      x0: Math.floor(v.x / T),
      y0: Math.floor(v.y / T),
      x1: Math.floor((v.x + v.w) / T),
      y1: Math.floor((v.y + v.h) / T),
    };
    this.ctx.font = '14px VT323, monospace';
    const key = Object.values(area).join();
    if (this.labels?.key !== key) {
      const boxes = villageItems(this.villagesOnMap(area, 6)).map((i) => ({
        name: i.name,
        x: i.x + T,
        y: i.y - 1,
        w: this.ctx.measureText(i.name).width / 2 + 4,
        h: 7,
      }));
      this.labels = { key, list: freeLabels(boxes) };
    }
    return this.labels.list;
  }
}
