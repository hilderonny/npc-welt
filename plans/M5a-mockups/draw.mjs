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
.scale { margin-right: 2px; display: flex; align-items: flex-end; gap: 3px; }
.scale i { display: block; box-shadow: 0 0 0 2px var(--frame); background: var(--frame-light); }
.scale i.on { background: #4f8a3a; }
.scale.segments i { width: 9px; height: 12px; margin-left: 2px; }
.scale.steps i { width: 6px; margin-left: 2px; }
.scale.dots i { width: 8px; height: 8px; margin-left: 3px; background: none; border-radius: 50%; }
.scale.dots i.on { background: var(--ink); }
.scale.meter { display: block; width: 64px; height: 10px; background: var(--frame-light); box-shadow: 0 0 0 2px var(--frame); }
.scale.meter b { display: block; height: 100%; background: repeating-linear-gradient(90deg, #6aa84f 0 6px, #4f8a3a 6px 8px); }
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

// scale: segments | steps | dots | meter; list: bullets | numbers; top: scroll position
async function draw(scale, list = 'bullets', top = 0) {
  await page.evaluate(
    ([kind, listKind, scroll]) => {
      const vm = document.querySelector('#app')._vnode.component.proxy;
      const all = [...vm.sim.people.values()];
      const me = vm.sim.people.get(vm.follow);
      const mate = all.find((p) => p.id !== me.id && p.home === me.home);
      const hatted = all.filter(
        (p) => p.home !== me.home && p.village === me.village && vm.looks.get(p.id)?.hat,
      );
      const [known, faded, stranger] = hatted;
      const strength = (n) => {
        const label = `role="img" aria-label="Erinnerung: Stärke ${n} von 5"`;
        if (kind === 'meter')
          return `<span class="scale meter" ${label}><b style="width:${n * 20}%"></b></span>`;
        const parts = [1, 2, 3, 4, 5].map((i) => {
          const h = kind === 'steps' ? ` style="height:${2 + i * 4}px"` : '';
          return `<i class="${i <= n ? 'on' : ''}"${h}></i>`;
        });
        return `<span class="scale ${kind}" ${label}>${parts.join('')}</span>`;
      };
      const person = (p, title, text, n) =>
        `<li><canvas class="portrait" width="64" height="40" data-look="${p.id}"></canvas>
         <span>${title}<span class="muted">${text}</span></span>${strength(n)}</li>`;
      const plain = (title, text, n) =>
        `<li><span>${title}<span class="muted">${text}</span></span>${strength(n)}</li>`;
      const events = [
        `${known.name} am Brunnen getroffen`,
        'Am Brunnen getrunken',
        'Jemand Unbekanntes auf dem Feld gesehen',
        'Auf dem Feld gearbeitet',
      ];
      const entries = events
        .map(
          (t, i) =>
            `<li><span class="tick">${listKind === 'bullets' ? '•' : 12 - i}</span><span>${t}</span></li>`,
        )
        .join('');
      const body = document.querySelector('.detail-body');
      document.querySelector('.tabs')?.remove();
      const tabs = document.createElement('div');
      tabs.className = 'tabs';
      tabs.innerHTML = ['Zustand', 'Erinnerungen', 'Gedanken']
        .map((t) => `<button aria-selected="${t === 'Erinnerungen'}">${t}</button>`)
        .join('');
      body.before(tabs);
      body.innerHTML = `
        <h2>Personen (4)</h2><ul class="memory">
        ${person(mate, mate.name, 'wohnt im selben Haus · gerade eben', 5)}
        ${person(known, known.name, 'am Brunnen · vor 6 min', 4)}
        ${person(stranger, 'Unbekannt', 'auf dem Feld · vor 9 min', 2)}
        ${person(faded, `${faded.name}?`, 'am Brunnen · vor 2 h', 1)}</ul>
        <h2>Orte (3)</h2><ul class="memory plain">
        ${plain('Zuhause', 'gerade eben', 5)}
        ${plain('Brunnen', 'getrunken · vor 6 min', 5)}
        ${plain('Feld im Osten', 'gearbeitet · vor 9 min', 3)}</ul>
        <h2>Noch nicht verarbeitet</h2>
        <div class="fill"><span class="bar-track"><span class="bar-fill" style="width:60%"></span></span><span>12 von 20</span></div>
        <ol class="log ${listKind}">${entries}</ol>`;
      for (const c of body.querySelectorAll('[data-look]'))
        vm.renderer.drawPortrait(c, vm.looks.get(c.dataset.look));
      body.scrollTop = scroll;
    },
    [scale, list, top],
  );
  await page.waitForTimeout(150);
  const clip = { x: 0, y: 418, width: 390, height: 426 };
  return (await page.screenshot({ clip })).toString('base64');
}

const shots = [
  ['Skala 1: Kästchen', await draw('segments')],
  ['Skala 2: Stufen', await draw('steps')],
  ['Skala 3: Punkte', await draw('dots')],
  ['Skala 4: Balken', await draw('meter')],
  ['Liste 1: Stichpunkte', await draw('segments', 'bullets', 9999)],
  ['Liste 2: fortlaufend nummeriert', await draw('segments', 'numbers', 9999)],
];
await page.setViewportSize({ width: 870, height: 1500 });
await page.setContent(`<body style="margin:0;background:#1b2a33;color:#f4e6c4;font:22px sans-serif;display:grid;grid-template-columns:390px 390px;gap:20px 30px;padding:16px 30px">
  ${shots.map(([t, b]) => `<div><div style="height:36px">${t}</div><img style="display:block" width="390" src="data:image/png;base64,${b}"></div>`).join('')}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/skalen.png`, fullPage: true });
await close();
