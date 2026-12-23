import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.mjs';

// Fast-forward the simulation through the Vue instance (for the test only)
function fastForward(page, steps) {
  return page.evaluate(async (n) => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    const { liveArea } = await import('./js/sim/simulation.mjs');
    const live = liveArea(vm.cam.x, vm.cam.y);
    for (let i = 0; i < n; i++) vm.sim.step(live);
    return [...vm.sim.npcs()].some((x) => x.state.log.some((l) => l.text.startsWith('Sage')));
  }, steps);
}

test('NPCs speak: log contains the speech, dialogue bar appears', async () => {
  const app = await startApp();
  const { page } = app;
  try {
    const dialog = page.locator('[data-test="dialog"]');
    let said = false;
    for (let i = 0; i < 200 && !(said && (await dialog.count())); i++) {
      said = (await fastForward(page, 10)) || said;
      await page.waitForTimeout(50);
    }
    assert.ok(said, 'niemand hat etwas gesagt');
    assert.equal(await dialog.count(), 1, 'keine Dialogleiste');
    assert.match(await dialog.textContent(), /\S+.*:\s*\S+/s);
    assert.equal(await dialog.getAttribute('role'), 'status');
    assert.deepEqual(app.errors, []);
  } finally {
    await app.close();
  }
});
