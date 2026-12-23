import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Opens the detail view of a living NPC and shows a sentence; returns the boxes of the controls
async function boxes(page) {
  await page.waitForFunction(
    () => document.querySelector('#app')._vnode.component.proxy.lastFigures?.length,
  );
  await page.evaluate(() => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    vm.updateDialog = () => {};
    vm.dialog = { key: 'test', who: 'Test:', text: 'Ein Satz. '.repeat(20), volume: 2 };
    vm.setFollow(vm.lastFigures[0].id);
  });
  await page.waitForTimeout(200);
  const box = (selector) => page.locator(selector).boundingBox();
  return {
    bar: await box('.bar'),
    detail: await box('.detail'),
    dialog: await box('.dialog'),
    zoom: await box('.zoom'),
  };
}

const right = (b) => b.x + b.width;

for (const [width, height] of [
  [1920, 1080],
  [1024, 768],
  [960, 600],
]) {
  test(`landscape ${width}×${height}: header top left, detail view on the right in full height`, async () => {
    const app = await startApp({ viewport: { width, height } });
    try {
      const b = await boxes(app.page);
      assert.ok(b.bar.x <= 16 && b.bar.y <= 16);
      assert.ok(b.detail.y <= 4 && b.detail.height >= height - 8);
      assert.ok(right(b.detail) >= width - 4);
      assert.equal(b.detail.width, 472);
      // Nothing overlaps
      assert.ok(right(b.bar) < b.detail.x);
      assert.ok(right(b.dialog) < b.zoom.x);
      assert.ok(right(b.zoom) < b.detail.x);
      // The followed NPC stands in the middle of the free area
      const x = await app.page.evaluate(() => {
        const vm = document.querySelector('#app')._vnode.component.proxy;
        const f = vm.lastFigures.find((n) => n.id === vm.follow);
        return (f.x + 0.5 - vm.cam.x) * 32 + innerWidth / 2;
      });
      assert.ok(Math.abs(x - b.detail.x / 2) < 8, `NPC at ${x}`);
      assert.deepEqual(app.errors, []);
    } finally {
      await app.close();
    }
  });
}

test('tablet in portrait: centred column, detail view in the lower half', async () => {
  const app = await startApp({ viewport: { width: 820, height: 1180 } });
  try {
    const b = await boxes(app.page);
    assert.equal(b.bar.x + b.bar.width / 2, 410);
    assert.ok(b.detail.y > 1180 / 2 - 8);
  } finally {
    await app.close();
  }
});
