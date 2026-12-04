import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Bildschirmposition eines sichtbaren NPC (über die Vue-Instanz, nur für den Test)
function visibleNpc(page) {
  return page.evaluate(() => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    const c = document.querySelector('canvas');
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

test('NPC antippen: Kamera folgt, Antippen daneben gibt frei', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    let p = null;
    for (let i = 0; i < 40 && !p; i++) {
      await page.waitForTimeout(250);
      p = await visibleNpc(page);
    }
    assert.ok(p, 'kein NPC sichtbar');
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(200); // nächstes Bild: Kamera nachgeführt
    const follow = page.locator('[data-test="follow"]');
    assert.match(await follow.textContent(), /Folgt: \S+/);
    // Der NPC steht in der Bildschirmmitte
    const centered = await page.evaluate(() => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const f = vm.lastFigures.find((n) => n.id === vm.follow);
      return Math.abs(f.x + 0.5 - vm.cam.x) < 0.01 && Math.abs(f.y + 0.5 - vm.cam.y) < 0.01;
    });
    assert.ok(centered);
    await page.mouse.click(30, 600);
    assert.equal(await follow.count(), 0);
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
