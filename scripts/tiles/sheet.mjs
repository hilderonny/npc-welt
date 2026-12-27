// Collects painted tiles in one sheet. A tile that looks the same is stored once.
import { C, COLOR_NAMES } from './palette.mjs';

export const TILE = 16;
const COLUMNS = 24;

// Math.hypot may round differently between engine versions, this does not
export const hypot = (a, b) => Math.sqrt(a * a + b * b);

// Draws rows of characters; '.' = transparent, map: character → colour name
export function art(p, rows, map, ox = 0, oy = 0) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch !== '.') p(ox + i, oy + j, map[ch]);
    }),
  );
}

// Dark line around everything painted so far
export function outline(p, color = 'k') {
  const edge = [];
  for (let y = 0; y < p.H; y++)
    for (let x = 0; x < p.W; x++)
      if (
        !p.get(x, y) &&
        (p.get(x - 1, y) || p.get(x + 1, y) || p.get(x, y - 1) || p.get(x, y + 1))
      )
        edge.push([x, y]);
  for (const [x, y] of edge) p(x, y, color);
}

const INDEX = new Map(COLOR_NAMES.map((name, i) => [name, i + 1]));

// Pixel array with a paint function p(x, y, colour name); coordinates are cut to integers
function pixels(w, h) {
  const W = w * TILE;
  const H = h * TILE;
  const data = new Uint8Array(W * H);
  const p = (x, y, color) => {
    x |= 0;
    y |= 0;
    if (!color || x < 0 || y < 0 || x >= W || y >= H) return;
    if (!INDEX.has(color)) throw new Error(`unknown colour ${color}`);
    data[y * W + x] = INDEX.get(color);
  };
  p.r = (x, y, rw, rh, color) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) p(x + i, y + j, color);
  };
  p.get = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[y * W + x] > 0;
  p.W = W;
  p.H = H;
  return { p, data, W };
}

export class TileSheet {
  constructor() {
    this.cells = []; // pixel arrays of the tiles, each one once
    this.known = new Map(); // pixels as text → [column, row]
    this.tiles = {};
  }

  // Adds an entry of w × h tiles; paint(p, frame) draws one frame
  def(name, w, h, paint, frames = 1) {
    if (this.tiles[name]) throw new Error(`tile ${name} defined twice`);
    const list = [];
    for (let f = 0; f < frames; f++) {
      const { p, data, W } = pixels(w, h);
      paint(p, f);
      const cells = [];
      for (let ty = 0; ty < h; ty++)
        for (let tx = 0; tx < w; tx++) {
          const cell = new Uint8Array(TILE * TILE);
          for (let y = 0; y < TILE; y++) {
            const from = (ty * TILE + y) * W + tx * TILE;
            cell.set(data.subarray(from, from + TILE), y * TILE);
          }
          cells.push(this.place(cell));
        }
      list.push(cells);
    }
    this.tiles[name] = { w, h, frames: list };
  }

  place(cell) {
    if (cell.every((v) => v === 0)) return null;
    const key = cell.join();
    if (!this.known.has(key)) {
      const i = this.cells.length;
      this.known.set(key, [i % COLUMNS, Math.floor(i / COLUMNS)]);
      this.cells.push(cell);
    }
    return this.known.get(key);
  }

  // Whole sheet as palette indices
  image() {
    const width = COLUMNS * TILE;
    const height = Math.ceil(this.cells.length / COLUMNS) * TILE;
    const data = new Uint8Array(width * height);
    this.cells.forEach((cell, i) => {
      const x = (i % COLUMNS) * TILE;
      const y = Math.floor(i / COLUMNS) * TILE;
      for (let r = 0; r < TILE; r++)
        data.set(cell.subarray(r * TILE, (r + 1) * TILE), (y + r) * width + x);
    });
    return { width, height, data };
  }
}

// RGBA of every palette index
export const PALETTE = [
  [0, 0, 0, 0],
  ...COLOR_NAMES.map((n) =>
    [1, 3, 5, 7].map((i) => (i < C[n].length ? parseInt(C[n].slice(i, i + 2), 16) : 255)),
  ),
];
