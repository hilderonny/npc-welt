/* global document */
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
.dots { display: flex; gap: 4px; }
.dots i { width: 8px; height: 8px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--ink-soft); }
.dots i.on { background: var(--ink-soft); }
.log.bullets li { grid-template-columns: 1ch 1fr; }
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

// tab: Zustand | Erinnerungen | Gedanken; top: scroll position
async function draw(tab, top = 0) {
  await page.evaluate(
    ([active, scroll]) => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const all = [...vm.sim.people.values()];
      const me = vm.sim.people.get(vm.follow);
      const mate = all.find((p) => p.id !== me.id && p.home === me.home);
      const [known, faded, stranger] = all.filter(
        (p) => p.home !== me.home && p.village === me.village && vm.looks.get(p.id)?.hat,
      );
      const dots = (n) =>
        `<span class="dots" role="img" aria-label="Erinnerung: Stärke ${n} von 5">${[1, 2, 3, 4, 5]
          .map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`)
          .join('')}</span>`;
      const person = (p, title, text, n) =>
        `<li><canvas class="portrait" width="64" height="40" data-look="${p.id}"></canvas>
         <span>${title}<span class="muted">${text}</span></span>${dots(n)}</li>`;
      const plain = (title, text, n) =>
        `<li><span>${title}<span class="muted">${text}</span></span>${dots(n)}</li>`;
      const bullets = (list) =>
        `<ul class="log bullets">${list.map((t) => `<li><span class="tick">•</span><span>${t}</span></li>`).join('')}</ul>`;
      const body = document.querySelector('.detail-body');
      body.dataset.needs ??= body.querySelector('.needs').outerHTML;
      body.dataset.traits ??= body.querySelector('.traits').outerHTML;
      const content = {
        Zustand: `${body.dataset.needs}${body.dataset.traits}`,
        Erinnerungen: `
          <h2>Personen (4)</h2><ul class="memory">
          ${person(mate, mate.name, 'wohnt im selben Haus · gerade eben', 5)}
          ${person(known, known.name, 'am Brunnen · vor 6 min', 4)}
          ${person(stranger, 'Unbekannt', 'auf dem Feld · vor 9 min', 2)}
          ${person(faded, `${faded.name}?`, 'am Brunnen · vor 2 h', 1)}</ul>
          <h2>Orte (3)</h2><ul class="memory plain">
          ${plain('Zuhause', 'gerade eben', 5)}
          ${plain('Brunnen', 'vor 6 min', 5)}
          ${plain('Feld im Osten', 'vor 9 min', 3)}</ul>
          <h2>Noch nicht verarbeitet</h2>
          <div class="fill"><span class="bar-track"><span class="bar-fill" style="width:20%"></span></span><span>4 von 20</span></div>
          ${bullets([`Mit ${known.name} am Brunnen geredet`, 'Am Brunnen getrunken', 'Jemand Unbekanntes auf dem Feld gesehen', 'Auf dem Feld gearbeitet'])}`,
        Gedanken: bullets(vm.detail.log.map((e) => e.text)),
      };
      document.querySelector('.tabs')?.remove();
      const tabs = document.createElement('div');
      tabs.className = 'tabs';
      tabs.innerHTML = Object.keys(content)
        .map((t) => `<button aria-selected="${t === active}">${t}</button>`)
        .join('');
      body.before(tabs);
      body.innerHTML = content[active];
      for (const c of body.querySelectorAll('[data-look]'))
        vm.renderer.drawPortrait(c, vm.looks.get(c.dataset.look));
      body.scrollTop = scroll;
    },
    [tab, top],
  );
  await page.waitForTimeout(150);
  const clip = { x: 0, y: 418, width: 390, height: 426 };
  return (await page.screenshot({ clip })).toString('base64');
}

const shots = [
  await draw('Zustand'),
  await draw('Erinnerungen'),
  await draw('Erinnerungen', 9999),
  await draw('Gedanken'),
];
await page.setViewportSize({ width: 870, height: 922 });
await page.setContent(`<body style="margin:0;background:#1b2a33;display:grid;grid-template-columns:390px 390px;gap:30px;padding:20px 30px">
  ${shots.map((b) => `<img style="display:block" width="390" src="data:image/png;base64,${b}">`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/detailansicht.png`, fullPage: true });
await close();
