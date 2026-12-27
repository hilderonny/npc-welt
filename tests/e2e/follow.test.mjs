import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Screen position of a visible NPC (through the Vue instance, for the test only)
function visibleNpc(page) {
  return page.evaluate(() => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    const c = document.querySelector('canvas.world');
    const s = 32;
    for (const f of vm.lastFigures || []) {
      if (f.inside) continue;
      const x = (f.x + 0.5 - vm.cam.x) * s + c.clientWidth / 2;
      const y = (f.y + 0.5 - vm.cam.y) * s + c.clientHeight / 2;
      if (x > 20 && y > 80 && x < c.clientWidth - 80 && y < c.clientHeight - 140) return { x, y };
    }
    return null;
  });
}

test('tapping an NPC: camera follows, tapping beside it releases it', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    let p = null;
    for (let i = 0; i < 40 && !p; i++) {
      await page.waitForTimeout(250);
      p = await visibleNpc(page);
    }
    assert.ok(p, 'no NPC visible');
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(200); // next frame: camera has followed
    const follow = page.locator('[data-test="follow"]');
    assert.match(await follow.textContent(), /Folgt:\s*\S+/);
    // The NPC stands in the screen centre
    const centered = await page.evaluate(() => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const f = vm.lastFigures.find((n) => n.id === vm.follow);
      // with detail view: middle of the upper half of the screen
      const shift = document.querySelector('canvas.world').clientHeight / 4 / 32;
      // (rounded to whole sprite pixels, 1/16 tile)
      return (
        Math.abs(f.x + 0.5 - vm.cam.x) < 0.01 && Math.abs(f.y + 0.5 + shift - vm.cam.y) <= 1 / 32
      );
    });
    assert.ok(centered);
    // Detail view with name, needs and thoughts
    const detail = page.locator('[data-test="detail"]');
    const name = (await follow.textContent()).replace('Folgt:', '').trim();
    assert.equal((await page.locator('[data-test="detail-name"]').textContent()).trim(), name);
    assert.match(await detail.textContent(), /Durst.*%/s);
    // The portrait shows a face, not only the background
    const colors = await page.locator('[data-test="detail"] canvas.portrait').evaluate((c) => {
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      return new Set(new Uint32Array(data.buffer)).size;
    });
    assert.ok(colors > 5, `${colors} colours`);
    // Two tabs: state with thoughts below, memories; arrow keys switch, the lists have bullets instead of numbers
    const tab = (label) => page.getByRole('tab', { name: label });
    assert.equal(await tab('Zustand').getAttribute('aria-selected'), 'true');
    assert.equal(await page.getByRole('tab').count(), 2);
    const log = page.locator('[data-test="log"] li');
    assert.ok((await log.count()) > 0);
    assert.match(await log.first().textContent(), /^•\D/);
    await tab('Erinnerungen').click();
    const places = page.locator('[data-test="places"]');
    assert.match(await places.textContent(), /Zuhause.*Brunnen|Brunnen.*Zuhause/s);
    assert.match(
      await places.getByRole('img').first().getAttribute('aria-label'),
      /^Erinnerung: Stärke [1-5] von 5$/,
    );
    assert.match(await detail.textContent(), /\d+ von 20/);
    assert.equal(await log.count(), 0);
    await page.keyboard.press('ArrowRight');
    assert.equal(await tab('Zustand').getAttribute('aria-selected'), 'true');
    assert.equal(await tab('Zustand').evaluate((el) => el === document.activeElement), true);
    await tab('Erinnerungen').click();
    // Closing releases the NPC
    await page.click('button[aria-label="Detailansicht schließen"]');
    assert.equal(await detail.count(), 0);
    assert.equal(await follow.count(), 0);
    // select again, then tapping beside it (upper half) releases it too
    await page.waitForTimeout(200);
    const q = await visibleNpc(page);
    if (q) {
      await page.mouse.click(q.x, q.y);
      await page.waitForTimeout(200);
      assert.equal(await detail.count(), 1);
      // The chosen tab stays
      assert.equal(
        await page.getByRole('tab', { name: 'Erinnerungen' }).getAttribute('aria-selected'),
        'true',
      );
      await page.mouse.click(30, 120);
      assert.equal(await detail.count(), 0);
    }
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
