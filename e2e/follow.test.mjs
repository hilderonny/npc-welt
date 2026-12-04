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
    assert.match(await follow.textContent(), /Folgt:\s*\S+/);
    // Der NPC steht in der Bildschirmmitte
    const centered = await page.evaluate(() => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const f = vm.lastFigures.find((n) => n.id === vm.follow);
      // mit Detailansicht: Mitte der oberen Bildschirmhälfte
      const shift = document.querySelector('canvas').clientHeight / 4 / 32;
      return Math.abs(f.x + 0.5 - vm.cam.x) < 0.01 && Math.abs(f.y + 0.5 + shift - vm.cam.y) < 0.01;
    });
    assert.ok(centered);
    // Detailansicht mit Name, Bedürfnissen und Gedanken
    const detail = page.locator('[data-test="detail"]');
    const name = (await follow.textContent()).replace('Folgt:', '').trim();
    assert.equal((await page.locator('[data-test="detail-name"]').textContent()).trim(), name);
    assert.match(await detail.textContent(), /Durst.*%/s);
    assert.ok((await page.locator('[data-test="log"] li').count()) > 0);
    // Schließen gibt frei
    await page.click('button[aria-label="Detailansicht schließen"]');
    assert.equal(await detail.count(), 0);
    assert.equal(await follow.count(), 0);
    // erneut wählen, dann daneben tippen (obere Hälfte) gibt ebenfalls frei
    await page.waitForTimeout(200);
    const q = await visibleNpc(page);
    if (q) {
      await page.mouse.click(q.x, q.y);
      await page.waitForTimeout(200);
      assert.equal(await detail.count(), 1);
      await page.mouse.click(30, 120);
      assert.equal(await detail.count(), 0);
    }
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
