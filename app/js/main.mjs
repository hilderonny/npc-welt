// Start: Konfiguration und Grafiken laden, Spielstand fortsetzen, Welt anzeigen.
import { World } from './world/world.mjs';
import { appearanceFromSeed } from './world/character.mjs';
import { hash32 } from './core/rng.mjs';
import { ZOOM_LEVELS, createCamera, pan, zoom } from './render/camera.mjs';
import { Renderer, loadImage } from './render/renderer.mjs';
import { createSave, parseSave, serializeSave } from './core/savegame.mjs';
import { loadCurrent, saveCurrent } from './core/storage.mjs';

const { createApp, markRaw } = Vue;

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
      const [config, villages, tiles, terrainImage, characterImage] = await Promise.all([
        loadJson('config/world.json'),
        loadJson('config/villages.json'),
        loadJson('assets/tiles.json'),
        loadImage('assets/kenney/terrain.png'),
        loadImage('assets/kenney/characters.png'),
      ]);
      this.config = config;
      this.villages = villages;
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
      this.world = markRaw(new World(save.seed, { villages: this.villages }));
      this.renderer = markRaw(new Renderer(this.$refs.canvas, this.world, assets));
      this.figures = markRaw(this.demoFigures());
      this.cam = { ...save.camera };
      if (fresh) {
        const p = this.figures[0] || { x: 0, y: 0 };
        this.cam = createCamera(p.x, p.y, 0);
      }
      this.ready++;
      this.resize();
    },
    // Platzhalter bis zur Simulation: einige Figuren am Platz des Dorfs nahe dem Ursprung
    demoFigures() {
      const list = [];
      const v = this.world.nearestVillage(0, 0);
      const origin = this.world.findWalkable(v ? v.x + 2 : 0, v ? v.y + 2 : 0) || { x: 0, y: 0 };
      for (let i = 0; i < (this.config.demoFigures || 0); i++) {
        const p = this.world.findWalkable(
          origin.x + (i % 3) * 2,
          origin.y + Math.floor(i / 3) * 2,
          8,
        );
        if (p)
          list.push({
            ...p,
            look: appearanceFromSeed(hash32(this.seed, i), this.tiles.characterLayers),
          });
      }
      return list;
    },
    resize() {
      const c = this.$refs.canvas;
      this.renderer.resize(c.clientWidth, c.clientHeight, window.devicePixelRatio || 1);
      this.redraw();
    },
    redraw() {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.renderer?.draw(this.cam, this.figures);
      });
    },
    setZoom(step) {
      this.cam = zoom(this.cam, step);
      this.redraw();
      this.persist();
    },
    down(e) {
      this.drag = { x: e.clientX, y: e.clientY };
      e.target.setPointerCapture?.(e.pointerId);
    },
    move(e) {
      if (!this.drag) return;
      this.cam = pan(this.cam, e.clientX - this.drag.x, e.clientY - this.drag.y);
      this.drag = { x: e.clientX, y: e.clientY };
      this.redraw();
    },
    up() {
      if (this.drag) this.persist();
      this.drag = null;
    },
    currentSave() {
      return createSave({ seed: this.seed, camera: { ...this.cam } });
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
