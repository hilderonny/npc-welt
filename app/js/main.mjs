// Start: load configuration and graphics, resume the save, show the world.
import { World } from './world/world.mjs';
import { Simulation, TICK_MS, liveArea } from './sim/simulation.mjs';
import { WALK_TICKS } from './sim/brain.mjs';
import { currentLine } from './sim/dialog.mjs';
import {
  ZOOM_LEVELS,
  createCamera,
  freeCentreShift,
  pan,
  pickFigure,
  pxPerTile,
  toScreen,
  toWorld,
  zoom,
} from './render/camera.mjs';
import { describeNpc, describeResidents } from './sim/describe.mjs';
import { directionOf, walkStep } from './render/figure.mjs';
import { Renderer, loadImage } from './render/renderer.mjs';
import { createSave, parseSave, serializeSave } from './core/savegame.mjs';
import { loadCurrent, saveCurrent } from './core/storage.mjs';

const { createApp, markRaw } = Vue;

const ANIMATION_MS = 100; // one animation step (renderer: water changes every 2, flowers every 4)
const TAP_SLOP = 8; // CSS pixels: below this a touch counts as a tap

async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

const TABS = [
  { id: 'state', label: 'Zustand' },
  { id: 'memory', label: 'Erinnerungen' },
];

// Strength of a memory: five dots, filled = strong
const StrengthDots = {
  props: { value: { type: Number, required: true } },
  template: /*html*/ `
    <span class="dots" role="img" :aria-label="'Erinnerung: Stärke ' + value + ' von 5'">
      <i v-for="i in 5" :key="i" :class="{ on: i <= value }"></i>
    </span>`,
};

const App = {
  components: { StrengthDots },
  directives: {
    // v-portrait="look" draws a figure into the canvas (the list key contains the look)
    portrait: (el, { value, instance }) => instance.renderer.drawPortrait(el, value),
  },
  template: /*html*/ `
    <canvas ref="scene" class="scene" aria-hidden="true"></canvas>
    <canvas ref="canvas" class="world" aria-label="Spielwelt"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up"></canvas>
    <div class="ui">
      <header class="bar">
        <strong>NPC-Welt</strong>
        <span class="info" data-test="position" :title="levelLabel">{{ levelLabel }}<br />{{ Math.round(cam.x) }} / {{ Math.round(cam.y) }}</span>
        <span v-if="village" class="info" data-test="village" :title="village.id">{{ village.name }}</span>
        <span v-if="followName" class="info follow" data-test="follow" role="status">Folgt:<br />{{ followName }}</span>
        <button type="button" @click="menu = !menu" :aria-expanded="menu">Menü</button>
      </header>
      <nav v-if="menu" class="menu">
        <button type="button" @click="exportSave">Spielstand exportieren</button>
        <label class="button">Spielstand importieren
          <input type="file" accept=".json,application/json" @change="importSave" hidden />
        </label>
        <p v-if="message" class="message" role="status">{{ message }}</p>
      </nav>
      <p v-if="error" class="message error" role="alert">{{ error }}</p>
      <section v-if="detail" ref="detail" class="detail" aria-label="Detailansicht" data-test="detail">
        <header class="detail-head">
          <canvas ref="portrait" class="portrait" width="128" height="80" aria-hidden="true"></canvas>
          <div class="detail-title">
            <strong data-test="detail-name">{{ detail.name }}</strong>
            <span class="muted">{{ detail.village }} · {{ detail.id }}</span>
            <span data-test="activity">{{ detail.activity }}</span>
          </div>
          <button type="button" class="close" aria-label="Detailansicht schließen" title="Schließen" @click="setFollow(null)">×</button>
        </header>
        <div class="tabs" role="tablist" aria-label="Bereiche der Detailansicht" @keydown="tabKey">
          <button v-for="t in tabs" :key="t.id" :id="'tab-' + t.id" type="button" role="tab"
            :aria-selected="tab === t.id" :tabindex="tab === t.id ? 0 : -1" aria-controls="tabpanel"
            @click="tab = t.id">{{ t.label }}</button>
        </div>
        <div :key="tab + detail.id" id="tabpanel" class="detail-body" role="tabpanel" tabindex="0" :aria-labelledby="'tab-' + tab">
          <template v-if="tab === 'state'">
          <ul class="needs" aria-label="Bedürfnisse">
            <li v-for="n in detail.needs" :key="n.key">
              <span class="need-label">{{ n.label }}</span>
              <span class="bar-track" aria-hidden="true"><span class="bar-fill" :class="{ high: n.percent >= 70 }" :style="{ width: n.percent + '%' }"></span></span>
              <span class="need-value">{{ n.percent }} %{{ n.percent >= 70 ? ' !' : '' }}</span>
            </li>
          </ul>
          <p class="traits">
            <span v-for="t in detail.traits" :key="t.key">{{ t.label }} {{ t.value }}</span>
            <span v-for="s in detail.skills" :key="s.key">Fähigkeit {{ s.label }} {{ s.value }}</span>
          </p>
          <h2>Gedanken</h2>
          <ul class="log" data-test="log">
            <li v-for="(e, i) in detail.log" :key="detail.log.length - i + ':' + e.t"><span class="tick" aria-hidden="true">•</span><span>{{ e.text }}</span></li>
          </ul>
          </template>
          <template v-else>
            <h2>Personen ({{ detail.memory.persons.length }})</h2>
            <ul class="memory" data-test="persons">
              <li v-for="p in detail.memory.persons" :key="p.key">
                <canvas v-portrait="p.look" class="portrait" width="128" height="80" aria-hidden="true"></canvas>
                <span>{{ p.name }}<span class="muted">{{ p.text }}</span></span>
                <strength-dots :value="p.dots"></strength-dots>
              </li>
            </ul>
            <h2>Orte ({{ detail.memory.places.length }})</h2>
            <ul class="memory plain" data-test="places">
              <li v-for="p in detail.memory.places" :key="p.key">
                <span>{{ p.name }}<span class="muted">{{ p.text }}</span></span>
                <strength-dots :value="p.dots"></strength-dots>
              </li>
            </ul>
            <h2>Noch nicht verarbeitet</h2>
            <div class="fill">
              <span class="bar-track" aria-hidden="true"><span class="bar-fill" :style="{ width: (detail.memory.short.length * 100) / detail.memory.shortMax + '%' }"></span></span>
              <span>{{ detail.memory.short.length }} von {{ detail.memory.shortMax }}</span>
            </div>
            <ul v-if="detail.memory.short.length" class="log" data-test="short">
              <li v-for="(text, i) in detail.memory.short" :key="i"><span class="tick" aria-hidden="true">•</span><span>{{ text }}</span></li>
            </ul>
            <p v-else class="empty">Nichts Neues seit dem letzten Schlaf.</p>
          </template>
        </div>
      </section>
      <section v-else-if="sign" class="detail" aria-label="Dorfschild" data-test="sign">
        <header class="detail-head">
          <div class="detail-title">
            <strong>{{ sign.name }}</strong>
            <span class="muted">{{ sign.id }}</span>
          </div>
          <button type="button" class="close" aria-label="Dorfschild schließen" title="Schließen" @click="setSign(null)">×</button>
        </header>
        <div class="detail-body" tabindex="0" role="region" aria-label="Einwohner">
          <h2>Einwohner ({{ sign.residents.length }})</h2>
          <ul class="memory residents" data-test="residents">
            <li v-for="p in sign.residents" :key="p.id">
              <button type="button" @click="focusNpc(p.id)">
                <canvas v-portrait="p.look" class="portrait" width="128" height="80" aria-hidden="true"></canvas>
                <span>{{ p.name }}<span class="muted">{{ p.activity }}</span></span>
              </button>
            </li>
          </ul>
        </div>
      </section>
      <section v-if="dialog" class="dialog" :class="{ raised: detail || sign }" role="status" aria-live="polite" aria-label="Dialog" data-test="dialog">
        <canvas ref="dialogPortrait" class="portrait" width="128" height="80" aria-hidden="true"></canvas>
        <div class="dialog-body">
          <strong class="dialog-who">{{ dialog.who }}</strong>
          <span class="dialog-text" :class="{ loud: dialog.volume >= 3, soft: dialog.volume <= 1 }">{{ dialog.text }}</span>
        </div>
      </section>
      <div class="zoom" :class="{ raised: detail || sign, 'over-dialog': dialog }">
        <button type="button" aria-label="Näher heran" title="Näher heran" :disabled="cam.level === 0" @click="setZoom(-1)">+</button>
        <button type="button" aria-label="Weiter weg" title="Weiter weg" :disabled="cam.level === levels.length - 1" @click="setZoom(1)">−</button>
      </div>
    </div>`,
  data() {
    return {
      cam: createCamera(),
      levels: ZOOM_LEVELS,
      menu: false,
      message: '',
      error: '',
      seed: 0,
      ready: 0,
      detail: null, // content of the detail view (describeNpc) of the followed NPC
      sign: null, // tapped signpost: village with its residents, never together with detail
      tabs: TABS,
      tab: TABS[0].id, // stays when another NPC is selected
      follow: null, // id of the NPC the camera follows
      followName: '',
      dialog: null, // sentence of a visible NPC (dialogue bar)
    };
  },
  computed: {
    // Village under the screen centre (name for change requests, id as tooltip)
    village() {
      return this.ready
        ? this.world.villageAt(Math.floor(this.cam.x), Math.floor(this.cam.y))
        : null;
    },
    levelLabel() {
      return ZOOM_LEVELS[this.cam.level].label;
    },
  },
  async mounted() {
    try {
      const [config, villages, npcOverrides, tiles, tileset, tilesetImage] = await Promise.all([
        loadJson('config/world.json'),
        loadJson('config/villages.json'),
        loadJson('config/npcs.json'),
        loadJson('assets/tiles.json'),
        loadJson('assets/tileset.json'),
        loadImage('assets/tileset.png'),
      ]);
      this.config = config;
      this.villages = villages;
      this.npcOverrides = npcOverrides;
      this.tiles = tiles;
      const saved = await loadCurrent()
        .then((raw) => (raw ? parseSave(JSON.stringify(raw)) : null)) // migrate old versions
        .catch((e) => {
          this.message = `Gespeicherter Spielstand nicht lesbar, neue Welt: ${e.message}`;
          this.menu = true;
          return null;
        });
      this.start(
        saved || createSave({ seed: config.seed }),
        { tileset, tilesetImage, tiles },
        !saved,
      );
      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => document.hidden && this.persist());
    } catch (e) {
      this.error = `Start fehlgeschlagen: ${e.message}`;
    }
  },
  methods: {
    start(save, assets = this.assets, fresh = false) {
      this.assets = assets;
      this.seed = save.seed;
      this.follow = null;
      this.followName = '';
      this.detail = null;
      this.sign = null;
      this.dialog = null;
      this.facing = new Map(); // id → viewing direction (display only, not saved)
      this.halted = false;
      this.error = '';
      this.world = markRaw(new World(save.seed, { villages: this.villages }));
      this.sim = markRaw(
        new Simulation(this.world, {
          saved: save,
          npcOverrides: this.npcOverrides,
          talkiness: this.config.speech?.talkiness ?? 100,
          characterLayers: assets.tiles.characterLayers,
        }),
      );
      const { food } = this.sim;
      this.renderer = markRaw(
        new Renderer(this.$refs.canvas, this.$refs.scene, this.world, {
          ...assets,
          stageAt: (object, x, y) => food.stageAt(object, x, y),
        }),
      );
      this.cam = { ...save.camera };
      if (fresh) {
        const v = this.world.nearestVillage(0, 0) || { x: 0, y: 0 };
        this.cam = createCamera(v.x + 0.5, v.y + 3.5, 0);
      }
      this.ready++;
      this.resize();
      this.loop();
    },
    // Endless loop: simulation ticks at a fixed rate, drawing with smooth movement
    loop() {
      if (this.looping) return;
      this.looping = true;
      this.stillness = matchMedia('(prefers-reduced-motion: reduce)');
      let last = performance.now();
      let acc = 0;
      let sinceSave = 0;
      const frame = (now) => {
        const dt = Math.min(1000, now - last);
        last = now;
        if (!document.hidden && this.cam.level < 2) {
          acc += dt;
          sinceSave += dt;
          const live = liveArea(this.cam.x, this.cam.y);
          let stepped = false;
          try {
            for (let n = 0; !this.halted && acc >= TICK_MS && n < 8; n++) {
              this.sim.step(live);
              acc -= TICK_MS;
              stepped = true;
            }
          } catch (e) {
            // Stop the simulation, controls and drawing keep running
            this.halted = true;
            this.error = `Simulation angehalten: ${e.message}`;
            console.error(e);
          }
          if (stepped) {
            this.updateDetail();
            this.updateSign();
          }
          acc = Math.min(acc, TICK_MS);
          if (sinceSave > 10000) {
            sinceSave = 0;
            this.persist();
          }
        }
        const figures = this.figures(acc / TICK_MS);
        this.lastFigures = figures;
        this.updateDialog(figures);
        // Camera follows the tapped NPC (also when inside a house: then at the door)
        // With the detail view open the NPC stands in the middle of the area left free
        const followed = this.follow && figures.find((f) => f.id === this.follow);
        if (followed) {
          const panel = this.detail && this.$refs.detail;
          const shift = freeCentreShift(this.cam, this.renderer.height, panel);
          const x = followed.x + 0.5 + shift.x;
          const y = followed.y + 0.5 + shift.y;
          if (x !== this.cam.x || y !== this.cam.y) {
            this.cam = { ...this.cam, x, y };
            this.dirty = true;
          }
        }
        // Normal and chunk view every frame (movement), global only after changes and for the sea
        const step = this.stillness.matches ? 0 : Math.floor(now / ANIMATION_MS);
        if (this.cam.level < 2 || this.dirty || step >> 1 !== this.drawnStep >> 1) {
          this.dirty = false;
          this.drawnStep = step;
          this.renderer.draw(
            this.cam,
            figures.filter((f) => !f.inside),
            step,
          );
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    // Visible NPCs with interpolated position (frac = share of the current tick)
    figures(frac) {
      const list = [];
      for (const { person, state } of this.sim.npcs()) {
        // Movement is spread smoothly over WALK_TICKS ticks
        const m = this.sim.moves.get(person.id);
        const t = m ? Math.min(1, (this.sim.tick - m.tick + frac) / WALK_TICKS) : 1;
        const [px, py] = m
          ? [m.fx + (state.x - m.fx) * t, m.fy + (state.y - m.fy) * t]
          : [state.x, state.y];
        list.push({
          id: person.id,
          x: px,
          y: py,
          look: this.sim.lookOf(person.id),
          direction: this.directionFor(person.id, state, t < 1 && m),
          step: this.stillness.matches ? 0 : walkStep(t),
          rise: 0.5, // the head reaches into the tile above (tapping)
          inside: state.inside,
          selected: person.id === this.follow,
          thinking: this.sim.isThinking(person.id),
          speaking: this.sim.speaking(person.id),
        });
      }
      return list;
    },
    // Where an NPC looks: along its way, at the partner of a conversation or the bush it eats from,
    // otherwise as before
    directionFor(id, state, move) {
      const { partner, plant, phase } = state.goal ?? {};
      const [px, py] = plant ?? [];
      // A bush stands beside the NPC, everything else under its feet
      const bush = plant && (px !== state.x || py !== state.y) && { x: px, y: py };
      const other = phase === 'act' && (partner ? this.sim.states.get(partner) : bush);
      if (move) this.facing.set(id, directionOf(state.x - move.fx, state.y - move.fy));
      else if (other) this.facing.set(id, directionOf(other.x - state.x, other.y - state.y));
      return this.facing.get(id) ?? 'down';
    },
    // Dialogue bar: sentence of a conversation that can be seen (dialog.mjs)
    updateDialog(figures) {
      let line = null;
      if (this.cam.level === 0) {
        const r = this.renderer;
        const s = pxPerTile(this.cam);
        const visible = (id) => {
          const f = figures.find((g) => g.id === id);
          if (!f || f.inside) return false;
          const p = toScreen(this.cam, f.x, f.y, r.width, r.height);
          return p.x > -s && p.y > -s && p.x < r.width && p.y < r.height;
        };
        line = currentLine(
          this.dialog?.line ?? null,
          this.sim.recentSpeech,
          this.sim.tick,
          visible,
        );
      }
      if (line === (this.dialog?.line ?? null)) return;
      if (!line) {
        this.dialog = null;
        return;
      }
      const found = line.ev;
      const to = found.target ? ` zu ${this.sim.people.get(found.target)?.name || '?'}` : '';
      const how = found.volume >= 3 ? ' (laut)' : found.volume <= 1 ? ' (leise)' : '';
      this.dialog = {
        line: markRaw(line),
        id: found.speaker,
        who: `${found.name}${to}${how}:`,
        text: found.text,
        volume: found.volume,
      };
      this.$nextTick(() => {
        const c = this.$refs.dialogPortrait;
        const look = this.sim.lookOf(found.speaker);
        if (c && look) this.renderer.drawPortrait(c, look);
      });
    },
    resize() {
      const c = this.$refs.canvas;
      this.renderer.resize(c.clientWidth, c.clientHeight, window.devicePixelRatio || 1);
      this.dirty = true;
    },
    setZoom(step) {
      this.cam = zoom(this.cam, step);
      this.dirty = true;
      this.persist();
    },
    // Tapping (hardly moved) selects an NPC or a signpost or releases it; dragging pans
    down(e) {
      this.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      e.target.setPointerCapture?.(e.pointerId);
    },
    move(e) {
      const d = this.drag;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < TAP_SLOP) return;
      if (!d.moved) {
        d.moved = true;
        this.setFollow(null); // panning ends following
      }
      this.cam = pan(this.cam, e.clientX - d.x, e.clientY - d.y);
      this.dirty = true;
      d.x = e.clientX;
      d.y = e.clientY;
    },
    up(e) {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      if (!d.moved && e.type === 'pointerup') this.tap(e);
      this.persist();
    },
    tap(e) {
      const rect = this.$refs.canvas.getBoundingClientRect();
      const w = toWorld(
        this.cam,
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height,
      );
      if (this.cam.level !== 0) return this.setFollow(null);
      const targets = (this.lastFigures || []).filter((f) => !f.inside);
      const site = this.world.villageAt(Math.floor(w.x), Math.floor(w.y));
      const village = site && this.world.village(site.rx, site.ry);
      if (village) targets.push({ ...village.sign, rise: 0.5, village });
      const hit = pickFigure(targets, w.x, w.y);
      if (hit?.village) this.setSign(hit.village);
      else this.setFollow(hit ? hit.id : null);
    },
    // Open the list of residents of a village (null closes it)
    setSign(village) {
      this.setFollow(null);
      this.sign = village && { id: village.id, name: village.name, residents: [] };
      this.updateSign();
    },
    updateSign() {
      if (!this.sign) return;
      this.sign.residents = describeResidents(this.sign.id, this.sim.people, this.sim.states).map(
        (p) => ({ ...p, look: this.sim.lookOf(p.id) }),
      );
    },
    // Chosen in a list: show the NPC in the normal view, the camera follows
    focusNpc(id) {
      this.cam = { ...this.cam, level: 0 };
      this.setFollow(id);
    },
    setFollow(id) {
      this.sign = null;
      this.follow = id;
      this.followName = id ? this.sim.people.get(id)?.name || '' : '';
      this.dirty = true;
      this.updateDetail();
    },
    // Refill the detail view (after every simulation tick and on selection)
    updateDetail() {
      const person = this.follow && this.sim.people.get(this.follow);
      const state = this.follow && this.sim.states.get(this.follow);
      if (!person || !state) {
        this.detail = null;
        return;
      }
      const [, rx, ry] = person.village.split(':').map(Number);
      const isNew = this.detail?.id !== person.id;
      this.detail = describeNpc(person, state, {
        village: this.world.village(rx, ry),
        tick: this.sim.tick,
      });
      if (isNew) this.$nextTick(() => this.drawPortrait(person));
    },
    // Arrow keys switch the tab
    tabKey(e) {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = TABS.findIndex((t) => t.id === this.tab);
      this.tab = TABS[(i + step + TABS.length) % TABS.length].id;
      e.currentTarget.querySelector(`#tab-${this.tab}`).focus();
    },
    drawPortrait(person) {
      const c = this.$refs.portrait;
      const look = this.sim.lookOf(person.id);
      if (c && look) this.renderer.drawPortrait(c, look);
    },
    currentSave() {
      return createSave({ seed: this.seed, camera: { ...this.cam }, ...this.sim.toSave() });
    },
    persist() {
      if (this.world) saveCurrent(this.currentSave()).catch(() => {});
    },
    exportSave() {
      const now = new Date().toISOString();
      const blob = new Blob([serializeSave(this.currentSave(), now)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `spielstand-${now.slice(0, 10)}.npcwelt.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      this.message = 'Spielstand exportiert.';
    },
    async importSave(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const save = parseSave(await file.text());
        this.start(save);
        await saveCurrent(save);
        this.message = 'Spielstand importiert.';
      } catch (err) {
        this.message = err.message;
      }
    },
  },
};

createApp(App).mount('#app');

if ('serviceWorker' in navigator && location.hostname !== '127.0.0.1') {
  // A new app version takes over the page → reload once so that it runs immediately
  const updating = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => updating && location.reload());
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
