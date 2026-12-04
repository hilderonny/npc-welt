import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startApp } from './helpers.mjs';

test('Welt wird angezeigt, Zoomen und Verschieben funktionieren', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    const position = page.locator('[data-test="position"]');
    assert.match(await position.textContent(), /Normal/);
    // Erster Start: Kamera steht im nächsten Dorf, dessen Name wird angezeigt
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

test('Spielstand wird exportiert und bleibt nach Neuladen erhalten', async () => {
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
    await page.waitForTimeout(800); // einige Simulationsschritte
    await page.click('text=Menü');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('text=Spielstand exportieren'),
    ]);
    assert.match(download.suggestedFilename(), /\.npcwelt\.json$/);
    const save = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(save.format, 'npc-welt-save');
    assert.equal(save.camera.level, 1);
    // Bewohner des Startdorfs sind aktiv und haben ein Log
    assert.equal(save.version, 2);
    assert.ok(save.npcs.length > 0);
    assert.ok(save.tick > 0 && save.npcs.every((n) => n.log.length > 0));
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
