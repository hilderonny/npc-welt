// Simulationsschleife: feste Schritte, nur NPCs im Live-Bereich (Chunk unter der Bildschirmmitte
// und seine 8 Nachbarn) handeln, alle anderen sind eingefroren. Bewohner eines Dorfs entstehen,
// sobald ihr Dorf zum ersten Mal live ist; ihr Zustand kommt in den Spielstand.
import { Rng, hash32 } from '../core/rng.mjs';
import { CHUNK_SIZE, isWalkable } from '../world/tiles.mjs';
import { REGION_CHUNKS } from '../world/village.mjs';
import { initialState, log, step } from './brain.mjs';
import { residents } from './residents.mjs';

export const TICK_MS = 250; // 4 Schritte je Sekunde
const THINK_TICKS = 6; // so lange steht die Denkblase nach einer Entscheidung

const chunkKey = (cx, cy) => `${cx},${cy}`;
const chunkOfTile = (x, y) => chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE));

// Live-Bereich rund um eine Kachel (z. B. Bildschirmmitte), sortiert für feste Reihenfolge
export function liveArea(x, y) {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cy = Math.floor(y / CHUNK_SIZE);
  const keys = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) keys.push(chunkKey(cx + dx, cy + dy));
  return new Set(keys);
}

export class Simulation {
  // saved: { tick, npcs } aus dem Spielstand; npcOverrides aus app/config/npcs.json
  constructor(world, { saved = null, npcOverrides = {} } = {}) {
    this.world = world;
    this.overrides = npcOverrides;
    this.tickCount = saved?.tick ?? 0;
    this.people = new Map(); // Id → feste Eigenschaften
    this.states = new Map(); // Id → veränderlicher Zustand
    this.rngs = new Map();
    this.activeVillages = new Set();
    this.thoughts = new Map(); // Id → Schritt der letzten Entscheidung (Denkblase)
    this.moves = new Map(); // letzte Bewegung je NPC {fx, fy, tick} (nur für weiche Darstellung)
    const villageOf = (id) => id.split(':').slice(1, 3).map(Number);
    for (const s of saved?.npcs || []) {
      const [rx, ry] = villageOf(s.id);
      this.activateVillage(rx, ry, false);
      if (!this.people.has(s.id)) continue; // entfernt (Konfiguration) → fällt weg
      this.states.set(s.id, structuredClone(s));
      this.rngs.set(s.id, Rng.fromState(s.rng));
    }
  }

  // Bewohner eines Dorfs anlegen; create = auch Anfangszustände erzeugen
  activateVillage(rx, ry, create = true) {
    const key = `${rx},${ry}`;
    const village = this.world.village(rx, ry);
    if (!village) return;
    if (!this.activeVillages.has(key)) {
      this.activeVillages.add(key);
      for (const p of residents(this.world.seed, village, this.overrides)) this.people.set(p.id, p);
    }
    if (!create) return;
    for (const p of this.people.values()) {
      if (p.village !== village.id || this.states.has(p.id)) continue;
      const home = village.buildings.find((b) => b.id === p.home);
      const rng = new Rng(hash32(this.world.seed, 809, ...p.id.split(':').slice(1).map(Number)));
      const start = { x: home.door.x, y: home.door.y + 1 };
      const state = initialState(p, start, rng);
      log(state, this.tickCount, `Wache in ${village.name} auf.`);
      this.states.set(p.id, state);
      this.rngs.set(p.id, rng);
    }
  }

  get tick() {
    return this.tickCount;
  }

  // Ein Schritt. live = Menge von Chunk-Schlüsseln „cx,cy“ (liveArea)
  step(live) {
    this.tickCount++;
    const regions = new Set();
    for (const key of live) {
      const [cx, cy] = key.split(',').map(Number);
      regions.add(`${Math.floor(cx / REGION_CHUNKS)},${Math.floor(cy / REGION_CHUNKS)}`);
    }
    for (const r of [...regions].sort()) {
      const [rx, ry] = r.split(',').map(Number);
      this.activateVillage(rx, ry);
    }
    const isFree = (x, y) => isWalkable(this.world.tile(x, y));
    const canEnter = (x, y) => live.has(chunkOfTile(x, y));
    for (const id of [...this.states.keys()].sort()) {
      const state = this.states.get(id);
      if (!live.has(chunkOfTile(state.x, state.y))) continue;
      const person = this.people.get(id);
      const [, rx, ry] = person.village.split(':').map(Number);
      const village = this.world.village(rx, ry);
      const [fx, fy] = [state.x, state.y];
      step(person, state, {
        tick: this.tickCount,
        rng: this.rngs.get(id),
        isFree,
        canEnter,
        village,
        home: village.buildings.find((b) => b.id === person.home),
        fields: village.buildings.filter((b) => b.type === 'field'),
      });
      if (state.x !== fx || state.y !== fy) this.moves.set(id, { fx, fy, tick: this.tickCount });
      if (state.goal?.started === this.tickCount) this.thoughts.set(id, this.tickCount);
    }
  }

  // Alles, was gezeichnet wird: feste Eigenschaften + Zustand
  *npcs() {
    for (const [id, state] of this.states) yield { person: this.people.get(id), state };
  }

  // Denkt der NPC gerade nach? (kurz nach jeder Entscheidung, nur Anzeige)
  isThinking(id, ticks = THINK_TICKS) {
    const t = this.thoughts.get(id);
    return t !== undefined && this.tickCount - t < ticks;
  }

  // Für den Spielstand (Zufallszustände aktualisiert)
  toSave() {
    const npcs = [];
    for (const id of [...this.states.keys()].sort()) {
      const s = this.states.get(id);
      npcs.push(structuredClone({ ...s, rng: this.rngs.get(id).state() }));
    }
    return { tick: this.tickCount, npcs };
  }
}
