// Draws the approved mockups for M20a and M20b: tile set, two villages, detail view, world map.
// The villages and the map come from the real generator. examples.json holds example NPCs.
// Usage: node plans/M20-mockups/draw.mjs [folder] [frames]; "frames" also writes 48 animation frames
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { World } from '../../app/js/world/world.mjs';
import { chunkBiome } from '../../app/js/world/generator.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = process.argv[2] || here;
const world = new World(20261204, { maxChunks: 400 });

// Village as grid around its centre
const grid = (rx, ry, R = 34) => {
  const v = world.village(rx, ry);
  const span = Array.from({ length: 2 * R + 1 }, (_, i) => i - R);
  return {
    name: v.name,
    R,
    tiles: span.map((y) =>
      span.map((x) => {
        const t = world.tile(v.x + x, v.y + y);
        return [t.ground, t.object];
      }),
    ),
    buildings: v.buildings.map((b) => ({
      ...b,
      x: b.x - v.x,
      y: b.y - v.y,
      door: b.door && b.door.x - b.x,
    })),
    sign: { x: v.sign.x - v.x, y: v.sign.y - v.y },
  };
};
// World map: one letter per chunk
const [cx0, cy0, N] = [179, -125, 60];
const LETTER = { ocean: 'o', beach: 'b', meadow: 'g', forest: 'f', desert: 'd', mountains: 'm' };
const cells = [...Array(N).keys()];
const bio = cells.map((j) =>
  cells.map((i) => LETTER[chunkBiome(world.seed, cx0 + i, cy0 + j)]).join(''),
);
const sites = [];
for (let ry = Math.floor(cy0 / 3) - 1; ry < (cy0 + N) / 3; ry++)
  for (let rx = Math.floor(cx0 / 3) - 1; rx < (cx0 + N) / 3; rx++) {
    const s = world.villageSite(rx, ry);
    if (s) sites.push({ x: s.x / 64 - cx0, y: s.y / 64 - cy0, name: s.name });
  }
const beach = world.nearestVillage(12628, -7002);
const data = {
  bio,
  sites,
  V: { hero: grid(-20, -8), beach: grid(beach.rx, beach.ry) },
  ...JSON.parse(readFileSync(`${here}/examples.json`, 'utf8')),
};

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path.endsWith('data.js')) {
    res.writeHead(200, { 'Content-Type': 'text/javascript' });
    return res.end(`const Z = ${JSON.stringify(data)};`);
  }
  try {
    const type = path.endsWith('.html') ? 'text/html' : 'font/woff2';
    const body = readFileSync(root + path);
    res.writeHead(200, { 'Content-Type': type });
    return res.end(body);
  } catch {
    return res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/plans/M20-mockups/mockup.html`;
const browser = await chromium.launch();
const wide = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const shots = [
  ['weidenheim', 'view=hero', wide],
  ['weidenfurt', 'view=beach', wide],
  ['detailansicht', 'view=detail', phone],
  ['weltkarte', 'view=map', phone],
  ['kachelsatz', 'view=sheet', { width: 768, height: 448 }],
];
for (const [name, query, viewport] of shots) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.goto(`${url}?${query}`);
  await page.evaluate(() => globalThis.document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${name}.png` });
}
if (process.argv[3] === 'frames') {
  const page = await browser.newPage();
  await page.goto(`${url}?view=anim&w=368&h=224&cx=0.5&cy=0.3`);
  mkdirSync(`${out}/frames`, { recursive: true });
  for (let i = 0; i < 48; i++) {
    const png = await page.evaluate((n) => globalThis.frame(n), i);
    const file = `${out}/frames/${String(i).padStart(2, '0')}.png`;
    writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
  }
}
await browser.close();
server.close();
