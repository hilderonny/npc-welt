/* global document */
// Draws the mockups for food in the world: starts the real app, stops the simulation and replaces
// single tiles around a field. Usage: node plans/M13-mockups/draw.mjs [folder]
import { fileURLToPath } from 'node:url';
import { startApp } from '../../tests/e2e/helpers.mjs';

const out = process.argv[2] || fileURLToPath(new URL('.', import.meta.url));
const { page, close } = await startApp({
  viewport: { width: 640, height: 576 },
  deviceScaleFactor: 2,
});
await page.waitForTimeout(12000);

// state: 'ripe' = everything ripe, 'eaten' = partly harvested
const draw = async (biome, state) => {
  await page.evaluate(
    ([biome, mode]) => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      vm.halted = true;
      vm.updateDialog = () => {};
      vm.dialog = null;
      Object.assign(vm.tiles.terrain, {
        bush: { cell: [19, 9] },
        bush_red: { cell: [24, 9] },
        bush_blue: { cell: [24, 10] },
        crop_a_ripe: { cell: [25, 10] },
        crop_b_ripe: { cell: [26, 10] },
        herb_violet: { cell: [30, 9] },
        herb_white: { cell: [31, 9] },
      });
      const world = vm.world;
      world.realTile ??= world.tile.bind(world);
      // Nearest village to the start whose surroundings are mostly the wanted ground
      const ground = biome === 'meadow' ? 'grass' : 'sand';
      let site;
      let bestD = Infinity;
      for (let ry = -4; ry <= 4; ry++)
        for (let rx = -4; rx <= 4; rx++) {
          const v = world.villageSite(rx, ry);
          if (!v || v.x ** 2 + v.y ** 2 >= bestD) continue;
          const around = [-25, 0, 25].flatMap((dy) => [-25, 25].map((dx) => [v.x + dx, v.y + dy]));
          const trees = [...Array(900).keys()].filter(
            (i) => world.realTile(v.x - 15 + (i % 30), v.y + 32 + ((i / 30) | 0)).object,
          );
          if (around.filter(([x, y]) => world.realTile(x, y).ground === ground).length < 5)
            continue;
          if (trees.length > 90) continue;
          [site, bestD] = [v, v.x ** 2 + v.y ** 2];
        }
      const { buildings } = world.village(site.rx, site.ry);
      const field = buildings
        .filter((b) => b.type === 'field')
        .sort((a, b) => b.w * b.h - a.w * a.h)[0];
      const mid = { x: field.x + field.w / 2, y: field.y + field.h / 2 };
      const noise = (x, y, k) =>
        (Math.imul((x * 73856093) ^ (y * 19349663) ^ (k * 83492791), 2654435761) >>> 8) % 1000;
      const eaten = (x, y, share) => mode === 'eaten' && noise(x, y, 5) < share;
      world.tile = (x, y) => {
        const t = world.realTile(x, y);
        if (t.object?.startsWith('crop_')) {
          if (!eaten(x, y, 700)) return { ...t, object: `${t.object}_ripe` };
          return noise(x, y, 7) < 500 ? t : { ...t, object: null };
        }
        if (t.object || t.ground !== ground) return t;
        // Bushes in groups, herbs scattered
        const group = noise(x >> 2, y >> 2, 1) < (ground === 'sand' ? 120 : 220);
        if (group && noise(x, y, 2) < 380) {
          const kind = noise(x >> 2, y >> 2, 3) < 500 ? 'bush_red' : 'bush_blue';
          return { ...t, object: eaten(x, y, 550) ? 'bush' : kind };
        }
        if (ground === 'grass' && noise(x, y, 4) < 28)
          return {
            ...t,
            object: eaten(x, y, 500) ? null : noise(x, y, 6) < 500 ? 'herb_violet' : 'herb_white',
          };
        return t;
      };
      vm.follow = null;
      vm.cam = { x: mid.x, y: mid.y, level: 0 };
      document.querySelector('header')?.remove();
      document.querySelector('.zoom')?.remove();
      vm.dirty = true;
    },
    [biome, state],
  );
  await page.waitForTimeout(400);
  return (await page.screenshot()).toString('base64');
};

const shots = {};
for (const biome of ['meadow', 'desert'])
  shots[biome] = [await draw(biome, 'ripe'), await draw(biome, 'eaten')];
await page.setViewportSize({ width: 1340, height: 660 });
for (const [biome, pair] of Object.entries(shots)) {
  const col = (b, text) =>
    `<div><p style="margin:0 0 8px;color:#f4e6c3;font:26px VT323">${text}</p><img style="display:block" width="640" src="data:image/png;base64,${b}"></div>`;
  await page.setContent(`<body style="margin:0;background:#1b2a33;display:flex;gap:20px;padding:20px">
    ${col(pair[0], 'Alles reif')}${col(pair[1], 'Teilweise abgeerntet')}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${biome}.png` });
}
await close();
