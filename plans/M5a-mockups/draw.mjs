/* global document, window */
// Draws the mockups for the "Erinnerungen" part of the detail view: starts the real app, stops the
// simulation, replaces the body of the detail view. Usage: node plans/M5a-mockups/draw.mjs [folder]
import { fileURLToPath } from 'node:url';
import { startApp } from '../../tests/e2e/helpers.mjs';

const out = process.argv[2] || fileURLToPath(new URL('.', import.meta.url));

const CSS = `
.tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px; }
.tabs button { padding: 7px 2px; }
.tabs button[aria-selected='true'] { background: var(--paper); box-shadow: 0 -4px 0 var(--frame),
  -2px 0 0 var(--frame), 2px 0 0 var(--frame); text-decoration: underline; text-underline-offset: 4px; }
.memory { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.memory li { display: grid; grid-template-columns: 52px 1fr auto; gap: 10px; align-items: center; line-height: 1; }
.memory.plain li { grid-template-columns: 1fr auto; }
.memory .portrait { width: 48px; height: 30px; }
.memory .muted { display: block; }
.strength { text-align: right; color: var(--ink-soft); }
.fill { display: grid; grid-template-columns: 1fr auto; gap: 10px; align-items: center; margin: 4px 0 8px; }
`;

const { page, close } = await startApp({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
await page.waitForTimeout(25000);
await page.addStyleTag({ content: CSS });
await page.evaluate(() => {
  const vm = document.querySelector('#app')._vnode.component.proxy;
  vm.halted = true;
  vm.updateDialog = () => {};
  vm.dialog = null;
  // Follow an NPC that is outside, shares its house, stands alone on its tile and has others nearby
  const all = [...vm.sim.people.values()];
  const at = (p) => vm.sim.states.get(p.id);
  const near = (p, r) =>
    all.filter(
      (o) =>
        o.id !== p.id &&
        at(o) &&
        !at(o).inside &&
        Math.max(Math.abs(at(o).x - at(p).x), Math.abs(at(o).y - at(p).y)) <= r,
    ).length;
  const me = all
    .filter((p) => at(p) && !at(p).inside && at(p).goal && !near(p, 1))
    .filter((p) => all.some((o) => o.id !== p.id && o.home === p.home))
    .sort((a, b) => near(b, 5) - near(a, 5))[0];
  vm.setFollow(me.id);
});
await page.waitForTimeout(500);

async function draw(name, variant) {
  await page.evaluate((v) => {
    const vm = document.querySelector('#app')._vnode.component.proxy;
    const all = [...vm.sim.people.values()];
    const me = vm.sim.people.get(vm.follow);
    const mate = all.find((p) => p.id !== me.id && p.home === me.home);
    const others = all.filter((p) => p.home !== me.home && p.village === me.village);
    const hatted = others.filter((p) => vm.looks.get(p.id)?.hat);
    const [known, faded, stranger] = [hatted[0], hatted[1], hatted[2]];
    const person = (p, title, text, strength) =>
      `<li><canvas class="portrait" width="64" height="40" data-look="${p.id}"></canvas>
       <span>${title}<span class="muted">${text}</span></span>
       <span class="strength">${strength}</span></li>`;
    const plain = (title, text, strength) =>
      `<li><span>${title}<span class="muted">${text}</span></span><span class="strength">${strength}</span></li>`;
    const memories = `
      <h2>Personen (4)</h2><ul class="memory">
      ${person(mate, mate.name, 'wohnt im selben Haus · gerade eben', 'fest')}
      ${person(known, known.name, 'am Brunnen · vor 6 min', 'deutlich')}
      ${person(stranger, 'Unbekannt', 'nur gesehen · auf dem Feld · vor 9 min', 'schwach')}
      ${person(faded, `${faded.name}?`, 'am Brunnen · vor 2 h', 'verblasst')}</ul>
      <h2>Orte (3)</h2><ul class="memory plain">
      ${plain('Zuhause', 'gerade eben', 'fest')}
      ${plain('Brunnen', 'getrunken · vor 6 min', 'fest')}
      ${plain('Feld im Osten', 'gearbeitet · vor 9 min', 'deutlich')}</ul>
      <h2>Noch nicht verarbeitet</h2>
      <div class="fill"><span class="bar-track"><span class="bar-fill" style="width:60%"></span></span><span>12 von 20</span></div>
      <ol class="log"><li><span class="tick">1</span><span>${known.name} am Brunnen getroffen</span></li>
      <li><span class="tick">2</span><span>Am Brunnen getrunken</span></li>
      <li><span class="tick">3</span><span>Jemand Unbekanntes auf dem Feld gesehen</span></li></ol>`;
    const body = document.querySelector('.detail-body');
    window.original ??= body.innerHTML;
    document.querySelector('.tabs')?.remove();
    if (v.startsWith('tabs')) {
      const tabs = document.createElement('div');
      tabs.className = 'tabs';
      tabs.innerHTML = ['Zustand', 'Erinnerungen', 'Gedanken']
        .map((t) => `<button aria-selected="${t === 'Erinnerungen'}">${t}</button>`)
        .join('');
      body.before(tabs);
      body.innerHTML = memories;
    } else
      body.innerHTML = window.original.replace('<h2>Gedanken</h2>', `${memories}<h2>Gedanken</h2>`);
    for (const c of body.querySelectorAll('[data-look]'))
      vm.renderer.drawPortrait(c, vm.looks.get(c.dataset.look));
    body.scrollTop = v === 'tabs-end' ? 9999 : v === 'list' ? 150 : 0;
  }, variant);
  await page.waitForTimeout(150);
  return (await page.screenshot({ path: `${out}/${name}.png` })).toString('base64');
}

const shots = [
  ['Variante A: eigener Reiter', await draw('a-reiter', 'tabs')],
  ['Variante A: weiter gescrollt', await draw('a-reiter-unten', 'tabs-end')],
  ['Variante B: alles in einer Liste', await draw('b-liste', 'list')],
];
await page.setViewportSize({ width: 1290, height: 930 });
await page.setContent(`<body style="margin:0;background:#1b2a33;color:#f4e6c4;font:24px sans-serif;display:flex;gap:30px;padding:20px 30px">
  ${shots.map(([t, b]) => `<div><div style="height:44px">${t}</div><img width="390" src="data:image/png;base64,${b}"></div>`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/uebersicht.png` });
await close();
