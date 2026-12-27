import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Moves the camera so that the signpost of the start village stands free, returns its screen position
function showSign(page) {
  return page.evaluate(() => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    const site = vm.world.nearestVillage(vm.cam.x, vm.cam.y);
    const { sign } = vm.world.village(site.rx, site.ry);
    vm.halted = true; // nobody walks in front of the signpost
    vm.cam = { x: sign.x + 0.5, y: sign.y + 4.5, level: 0 };
    const c = document.querySelector('canvas.world');
    return { x: c.clientWidth / 2, y: c.clientHeight / 2 - 4 * 32, name: site.name, id: site.id };
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`${viewport.width}×${viewport.height}: signpost lists the residents, choosing one focuses it`, async () => {
    const app = await startApp({ viewport });
    const { page } = app;
    try {
      await page.waitForFunction(
        () => document.querySelector('#app')._vnode.component.proxy.lastFigures?.length,
      );
      const p = await showSign(page);
      await page.waitForTimeout(200);
      await page.mouse.click(p.x, p.y);
      const panel = page.locator('[data-test="sign"]');
      assert.match(await panel.textContent(), new RegExp(p.name));
      const rows = page.locator('[data-test="residents"] button');
      const total = await page.evaluate(
        (id) =>
          [...document.querySelector('#app')._vnode.component.proxy.sim.people.values()].filter(
            (n) => n.village === id,
          ).length,
        p.id,
      );
      assert.ok(total > 0);
      assert.equal(await rows.count(), total);
      // Close and open again
      await page.click('button[aria-label="Dorfschild schließen"]');
      assert.equal(await panel.count(), 0);
      await page.mouse.click(p.x, p.y);
      // The last one, also from the overview: normal view, camera on the NPC, detail view
      await page.click('button[aria-label="Weiter weg"]');
      const name = await rows
        .last()
        .locator('span')
        .first()
        .evaluate((el) => el.firstChild.data);
      await rows.last().click();
      await page.waitForTimeout(200);
      assert.equal(await panel.count(), 0);
      assert.equal(await page.locator('[data-test="detail-name"]').textContent(), name);
      const seen = await page.evaluate(() => {
        const vm = document.querySelector('#app')._vnode.component.proxy;
        const f = vm.lastFigures.find((n) => n.id === vm.follow);
        const d = Math.hypot(f.x + 0.5 - vm.cam.x, f.y + 0.5 - vm.cam.y);
        return { level: vm.cam.level, d };
      });
      assert.equal(seen.level, 0);
      assert.ok(seen.d < 9, `distance ${seen.d}`);
      assert.deepEqual(app.errors, []);
    } finally {
      await app.close();
    }
  });
}
