import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

test('a harvested plant looks different; searching for food appears in the detail view', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    // Look at a bush, with the simulation and all animations stopped
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const bush = await page.evaluate(() => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      vm.halted = true;
      const { x, y } = vm.world.nearestVillage(0, 0);
      for (let dy = -30; dy <= 30; dy++)
        for (let dx = -30; dx <= 30; dx++) {
          const plant = vm.sim.food.at(x + dx, y + dy);
          if (plant?.kind !== 'bush') continue;
          vm.cam = { x: plant.x + 0.5, y: plant.y + 0.5, level: 0 };
          return plant;
        }
      return null;
    });
    assert.ok(bush?.ripe);
    // Pixels of the tile in the middle of the scene
    const picture = async () => {
      await page.waitForTimeout(200);
      return page.evaluate(() => {
        const c = document.querySelector('canvas.scene');
        const g = c.getContext('2d');
        return g.getImageData(c.width / 2 - 8, c.height / 2 - 8, 16, 16).data.join();
      });
    };
    const ripe = await picture();
    assert.equal(await picture(), ripe, 'the picture stands still');
    await page.evaluate(({ x, y }) => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      vm.sim.food.harvest(x, y);
    }, bush);
    assert.notEqual(await picture(), ripe);

    // Nobody knows food at the start: whoever gets hungry searches
    const id = await page.evaluate(async () => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const { liveArea } = await import('./js/sim/simulation.mjs');
      const live = liveArea(vm.cam.x, vm.cam.y);
      const searching = () =>
        [...vm.sim.npcs()].find((n) => n.state.goal?.action === 'search' && !n.state.wait);
      for (let i = 0; i < 3000 && !searching(); i++) vm.sim.step(live);
      const found = searching()?.person.id;
      if (found) vm.setFollow(found);
      return found;
    });
    assert.ok(id, 'nobody searches');
    assert.match(await page.locator('[data-test="activity"]').textContent(), /Essen suchen/);
    assert.match(await page.locator('[data-test="log"]').textContent(), /Weiß nicht, wo es Essen/);
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
