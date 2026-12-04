// Start: Konfiguration und Grafiken laden, Spielstand fortsetzen, Welt anzeigen.
import { World } from './world/world.mjs';
import { appearanceFromSeed } from './world/character.mjs';
import { Simulation, TICK_MS, liveArea } from './sim/simulation.mjs';
import { WALK_TICKS } from './sim/brain.mjs';
import { ZOOM_LEVELS, createCamera, pan, pickFigure, toWorld, zoom } from './render/camera.mjs';
import { Renderer, loadImage } from './render/renderer.mjs';
import { createSave, parseSave, serializeSave } from './core/savegame.mjs';
import { loadCurrent, saveCurrent } from './core/storage.mjs';

const { createApp, markRaw } = Vue;

const TAP_SLOP = 8; // CSS-Pixel: darunter gilt eine Berührung als Antippen

async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

const App = {
  template: /*html*/ `
    <canvas ref="canvas" class="world" aria-label="Spielwelt"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up"></canvas>
    <div class="ui">
      <header class="bar">
        <strong>NPC-Welt</strong>
        <span class="info" data-test="position">{{ levelLabel }} · {{ Math.round(cam.x) }} / {{ Math.round(cam.y) }}</span>
        <span v-if="village" class="info" data-test="village" :title="village.id">{{ village.name }}</span>
        <span v-if="followName" class="info follow" data-test="follow" role="status">Folgt: {{ followName }}</span>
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
      <div class="zoom">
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
      follow: null, // Id des NPC, dem die Kamera folgt
      followName: '',
    };
  },
  computed: {
    // Dorf unter der Bildschirmmitte (Name für Änderungswünsche, Id als Tooltip)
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
      const [config, villages, npcOverrides, tiles, terrainImage, characterImage] =
        await Promise.all([
          loadJson('config/world.json'),
          loadJson('config/villages.json'),
          loadJson('config/npcs.json'),
          loadJson('assets/tiles.json'),
          loadImage('assets/kenney/terrain.png'),
          loadImage('assets/kenney/characters.png'),
        ]);
      this.config = config;
      this.villages = villages;
      this.npcOverrides = npcOverrides;
      this.tiles = tiles;
      const saved = await loadCurrent().catch(() => null);
      this.start(
        saved || createSave({ seed: config.seed }),
        { terrainImage, characterImage, tiles },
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
      this.world = markRaw(new World(save.seed, { villages: this.villages }));
      this.renderer = markRaw(new Renderer(this.$refs.canvas, this.world, assets));
      this.sim = markRaw(
        new Simulation(this.world, { saved: save, npcOverrides: this.npcOverrides }),
      );
      this.looks = new Map();
      this.cam = { ...save.camera };
      if (fresh) {
        const v = this.world.nearestVillage(0, 0) || { x: 0, y: 0 };
        this.cam = createCamera(v.x + 0.5, v.y + 3.5, 0);
      }
      this.ready++;
      this.resize();
      this.loop();
    },
    // Dauerschleife: Simulationsschritte im festen Takt, Zeichnen mit weicher Bewegung
    loop() {
      if (this.looping) return;
      this.looping = true;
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
          for (let n = 0; acc >= TICK_MS && n < 8; n++) {
            this.sim.step(live);
            acc -= TICK_MS;
          }
          acc = Math.min(acc, TICK_MS);
          if (sinceSave > 10000) {
            sinceSave = 0;
            this.persist();
          }
        }
        const figures = this.figures(acc / TICK_MS);
        this.lastFigures = figures;
        // Kamera folgt dem angetippten NPC (auch wenn er im Haus ist: dann an der Tür)
        const followed = this.follow && figures.find((f) => f.id === this.follow);
        if (followed && (followed.x + 0.5 !== this.cam.x || followed.y + 0.5 !== this.cam.y)) {
          this.cam = { ...this.cam, x: followed.x + 0.5, y: followed.y + 0.5 };
          this.dirty = true;
        }
        // Normalansicht jedes Bild (Bewegung), sonst nur nach Änderungen
        if (this.cam.level === 0 || this.dirty) {
          this.dirty = false;
          const visible = figures.filter((f) => !f.inside);
          this.renderer.draw(this.cam, this.cam.level === 0 ? visible : []);
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    // Sichtbare NPCs mit Zwischenposition (frac = Anteil des laufenden Schritts)
    figures(frac) {
      const list = [];
      for (const { person, state } of this.sim.npcs()) {
        // Bewegung verteilt sich weich über WALK_TICKS Schritte
        const m = this.sim.moves.get(person.id);
        const t = m ? Math.min(1, (this.sim.tick - m.tick + frac) / WALK_TICKS) : 1;
        const [px, py] = m
          ? [m.fx + (state.x - m.fx) * t, m.fy + (state.y - m.fy) * t]
          : [state.x, state.y];
        let look = this.looks.get(person.id);
        if (!look) {
          look = appearanceFromSeed(person.lookSeed, this.tiles.characterLayers);
          this.looks.set(person.id, look);
        }
        list.push({
          id: person.id,
          x: px,
          y: py,
          look,
          inside: state.inside,
          selected: person.id === this.follow,
        });
      }
      return list;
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
    // Antippen (kaum bewegt) wählt einen NPC oder gibt ihn frei; Wischen verschiebt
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
        this.setFollow(null); // Verschieben löst die Verfolgung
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
      const hit =
        this.cam.level === 0
          ? pickFigure(
              (this.lastFigures || []).filter((f) => !f.inside),
              w.x,
              w.y,
            )
          : null;
      this.setFollow(hit ? hit.id : null);
    },
    setFollow(id) {
      this.follow = id;
      this.followName = id ? this.sim.people.get(id)?.name || '' : '';
      this.dirty = true;
    },
    currentSave() {
      return createSave({ seed: this.seed, camera: { ...this.cam }, ...this.sim.toSave() });
    },
    persist() {
      if (this.world) saveCurrent(this.currentSave()).catch(() => {});
    },
    exportSave() {
      const blob = new Blob([serializeSave(this.currentSave())], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `spielstand-${new Date().toISOString().slice(0, 10)}.npcwelt.json`;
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
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
