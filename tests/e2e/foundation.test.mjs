import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SAVE_VERSION } from '../../app/js/core/savegame.mjs';
import { startApp } from './helpers.mjs';

test('world is shown, zooming and panning work', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    const position = page.locator('[data-test="position"]');
    assert.match(await position.textContent(), /Normal/);
    // First start: camera is in the nearest village, its name is shown
    assert.match(
      await page.locator('[data-test="village"]').textContent(),
      /^\s*[A-ZÄÖÜ][a-zäöüß]+\s*$/,
    );
    const before = await position.textContent();
    await page.mouse.move(200, 400);
    await page.mouse.down();
    await page.mouse.move(40, 400, { steps: 5 });
    await page.mouse.up();
    assert.notEqual(await position.textContent(), before);
    await page.click('button[aria-label="Weiter weg"]');
    assert.match(await position.textContent(), /Chunkübersicht/);
    await page.click('button[aria-label="Weiter weg"]');
    assert.match(await position.textContent(), /Global/);
    assert.ok(await page.locator('button[aria-label="Weiter weg"]').isDisabled());
    await page.screenshot({ path: 'test-results/global.png' });
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});

test('all levels are drawn; with reduced motion two frames are equal', async () => {
  const app = await startApp();
  const { page } = app;
  // Both canvases as text, 900 ms apart (water, flowers and smoke would have changed)
  const pictures = async () => {
    const list = [];
    for (let i = 0; i < 2; i++) {
      list.push(
        await page.evaluate(() =>
          ['.scene', '.world'].map((c) => document.querySelector(c).toDataURL()).join(),
        ),
      );
      await page.waitForTimeout(900);
    }
    return list;
  };
  try {
    await page.waitForFunction(
      () => document.querySelector('#app')._vnode.component.proxy.lastFigures?.length,
    );
    await page.evaluate(() => {
      document.querySelector('#app')._vnode.component.proxy.halted = true;
    });
    const [a, b] = await pictures();
    assert.notEqual(a, b, 'nothing moves');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const seen = new Set();
    for (let level = 0; level < 3; level++) {
      await page.waitForTimeout(200);
      const [first, second] = await pictures();
      assert.equal(first, second, `level ${level} moves`);
      seen.add(first);
      if (level < 2) await page.click('button[aria-label="Weiter weg"]');
    }
    assert.equal(seen.size, 3);
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});

test('save is exported and survives a reload', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    await page.click('button[aria-label="Weiter weg"]');
    await page.waitForTimeout(100);
    await page.reload();
    await page.waitForSelector('[data-test="position"]');
    await page.waitForFunction(() =>
      document.querySelector('[data-test="position"]').textContent.includes('Chunk'),
    );
    await page.waitForTimeout(800); // a few simulation ticks
    await page.click('text=Menü');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('text=Spielstand exportieren'),
    ]);
    assert.match(download.suggestedFilename(), /\.npcwelt\.json$/);
    const save = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(save.format, 'npc-welt-save');
    assert.equal(save.camera.level, 1);
    // Residents of the start village are active and have a log
    assert.equal(save.version, SAVE_VERSION);
    assert.ok(save.npcs.length > 0);
    assert.ok(save.tick > 0 && save.npcs.every((n) => n.log.length > 0));
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});

test('an old save on the device is migrated on start, the world keeps running', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    // Put a version 2 save (before M4) into IndexedDB, then reload
    await page.waitForTimeout(500);
    await page.evaluate(async () => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const save = vm.currentSave();
      save.version = 2;
      for (const n of save.npcs) {
        for (const k of ['noise', 'noiseAt', 'heard', 'said', 'hushed']) delete n[k];
        delete n.needs.social;
        delete n.needs.quiet;
      }
      const { saveCurrent } = await import('./js/core/storage.mjs');
      await saveCurrent(save);
    });
    await page.reload();
    await page.waitForSelector('[data-test="position"]');
    const tick = () =>
      page.evaluate(() => document.querySelector('#app')._vnode.component.proxy.sim.tick);
    const t0 = await tick();
    await page.waitForTimeout(800);
    assert.ok((await tick()) > t0, 'simulation stands still');
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
