// Simulationsschleife: feste Schritte, nur NPCs im Live-Bereich (Chunk unter der Bildschirmmitte
// und seine 8 Nachbarn) handeln, alle anderen sind eingefroren. Bewohner eines Dorfs entstehen,
// sobald ihr Dorf zum ersten Mal live ist; ihr Zustand kommt in den Spielstand.
import { Rng, hash32 } from '../core/rng.mjs';
import { CHUNK_SIZE, isWalkable } from '../world/tiles.mjs';
import { REGION_CHUNKS } from '../world/village.mjs';
import { initialState, log, step } from './brain.mjs';
import { deliver } from './events.mjs';
import { residents } from './residents.mjs';

export const TICK_MS = 250; // 4 Schritte je Sekunde
const THINK_TICKS = 6; // so lange steht die Denkblase nach einer Entscheidung
const SPEAK_TICKS = 8; // so lange steht die Lautsprecherblase nach einem Sprechakt
const RECENT_MAX = 20; // so viele Sprechereignisse merkt sich die Anzeige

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
  // talkiness: Gesprächigkeit in Prozent (app/config/world.json → speech.talkiness)
  constructor(world, { saved = null, npcOverrides = {}, talkiness = 100 } = {}) {
    this.world = world;
    this.talkiness = talkiness;
    this.recentSpeech = []; // letzte Sprechereignisse (nur Anzeige, nicht im Spielstand)
    this.spoke = new Map(); // Id → { tick, volume } des letzten Sprechakts (Lautsprecherblase)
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
    const isLive = (state) => live.has(chunkOfTile(state.x, state.y));
    const ids = [...this.states.keys()].sort();
    const events = [];
    const emit = (ev) => events.push({ ...ev, seq: events.length, tick: this.tickCount });
    const peer = (id) => {
      const state = this.states.get(id);
      return state && isLive(state) ? this.peerInfo(id, state) : null;
    };
    const nearby = (x, y, r) => {
      const list = [];
      for (const id of ids) {
        const s = this.states.get(id);
        if ((s.x - x) ** 2 + (s.y - y) ** 2 <= r * r && isLive(s)) list.push(this.peerInfo(id, s));
      }
      return list;
    };
    const nameOf = (id) => this.people.get(id)?.name || '?';
    for (const id of ids) {
      const state = this.states.get(id);
      if (!isLive(state)) continue;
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
        talkiness: this.talkiness,
        emit,
        peer,
        nearby,
        nameOf,
      });
      if (state.x !== fx || state.y !== fy) this.moves.set(id, { fx, fy, tick: this.tickCount });
      if (state.goal?.started === this.tickCount) this.thoughts.set(id, this.tickCount);
    }
    // Ereignisse am Ende des Schritts zustellen (nur an NPCs im Live-Bereich)
    const listeners = ids
      .filter((id) => isLive(this.states.get(id)))
      .map((id) => ({ ...this.peerInfo(id, this.states.get(id)), state: this.states.get(id) }));
    deliver(events, listeners, { isFree, rngOf: (id) => this.rngs.get(id) });
    for (const ev of events) {
      this.spoke.set(ev.speaker, { tick: ev.tick, volume: ev.volume });
      this.recentSpeech.push(ev);
    }
    if (this.recentSpeech.length > RECENT_MAX)
      this.recentSpeech.splice(0, this.recentSpeech.length - RECENT_MAX);
  }

  // Was andere über einen NPC wahrnehmen können
  peerInfo(id, state) {
    const g = state.goal;
    return {
      id,
      name: this.people.get(id).name,
      x: state.x,
      y: state.y,
      inside: state.inside,
      home: this.people.get(id).home,
      asleep: g?.action === 'sleep' && g.phase === 'act',
      talkingWith: g && (g.action === 'talk' || g.action === 'reply') ? g.partner : null,
      partner: g && (g.action === 'talk' || g.action === 'reply') ? g.partner : null,
    };
  }

  // Lautstärke des Sprechakts, falls der NPC gerade spricht (Lautsprecherblase), sonst 0
  speaking(id, ticks = SPEAK_TICKS) {
    const s = this.spoke.get(id);
    return s && this.tickCount - s.tick < ticks ? s.volume : 0;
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
