// Simulation loop: fixed ticks, only NPCs in the live area (the chunk under the screen centre and
// its 8 neighbours) act, all others are frozen. Residents of a village are created as soon as
// their village is live for the first time; their state goes into the save.
import { Rng, hash32 } from '../core/rng.mjs';
import { CHUNK_SIZE, isWalkable } from '../world/tiles.mjs';
import { appearanceFromSeed } from '../world/character.mjs';
import { REGION_CHUNKS } from '../world/village.mjs';
import { initialState, log, step } from './brain.mjs';
import { deliver } from './events.mjs';
import { Food, plantOf } from './food.mjs';
import { initialMemory, recognise } from './memory.mjs';
import { placeOf } from './places.mjs';
import { residents } from './residents.mjs';
import { speechTicks } from './speech.mjs';

export const TICK_MS = 250; // 4 ticks per second
const THINK_TICKS = 6; // how long the thinking bubble stays after a decision
const RECENT_MAX = 20; // how many speech events the display remembers

const chunkKey = (cx, cy) => `${cx},${cy}`;
const chunkOfTile = (x, y) => chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE));

// Live area around a tile (e.g. the screen centre), sorted for a fixed order
export function liveArea(x, y) {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cy = Math.floor(y / CHUNK_SIZE);
  const keys = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) keys.push(chunkKey(cx + dx, cy + dy));
  return new Set(keys);
}

export class Simulation {
  // saved: { tick, npcs, food } from the save; npcOverrides from app/config/npcs.json
  // talkiness in percent (app/config/world.json → speech.talkiness)
  // characterLayers from tiles.json: NPCs recognise each other by their look
  constructor(world, { saved = null, npcOverrides = {}, talkiness = 100, characterLayers }) {
    this.world = world;
    this.characterLayers = characterLayers;
    this.looks = new Map(); // id → layers of the figure
    this.talkiness = talkiness;
    this.recentSpeech = []; // latest speech events (display only, not in the save)
    this.spoke = new Map(); // id → { tick, volume, ticks } of the last speech act (speaker bubble)
    this.overrides = npcOverrides;
    this.tickCount = saved?.tick ?? 0;
    this.food = new Food(world, saved?.food);
    this.people = new Map(); // id → fixed traits
    this.states = new Map(); // id → mutable state
    this.rngs = new Map();
    this.activeVillages = new Set();
    this.thoughts = new Map(); // id → tick of the last decision (thinking bubble)
    this.moves = new Map(); // last movement per NPC {fx, fy, tick} (only for smooth drawing)
    // All villages first: a conversation may cross the border of a village
    for (const s of saved?.npcs || []) {
      const [rx, ry] = s.id.split(':').slice(1, 3).map(Number);
      this.activateVillage(rx, ry, false);
    }
    for (const s of saved?.npcs || []) {
      if (!this.people.has(s.id)) continue; // removed (configuration) → dropped
      const state = structuredClone(s);
      this.states.set(s.id, state);
      // Whoever was removed (configuration) can no longer be a partner or be heard
      if (state.goal?.partner && !this.people.has(state.goal.partner)) state.goal = null;
      state.heard = state.heard.filter((h) => this.people.has(h.speaker));
      if (!state.memory) {
        // Save from before M5a: the NPC knows only its household again
        state.memory = this.firstMemory(this.people.get(s.id));
        const g = state.goal;
        if (g?.partner)
          g.partnerName = recognise(state.memory, this.lookOf(g.partner))?.name ?? null;
      }
      this.rngs.set(s.id, Rng.fromState(s.rng));
    }
  }

  // Create the residents of a village; create = also generate initial states
  activateVillage(rx, ry, create = true) {
    const key = `${rx},${ry}`;
    const village = this.world.village(rx, ry);
    if (!village) return;
    if (!this.activeVillages.has(key)) {
      this.activeVillages.add(key);
      for (const p of residents(this.world.seed, village, this.overrides)) {
        this.people.set(p.id, p);
        this.looks.set(p.id, appearanceFromSeed(p.lookSeed, this.characterLayers));
      }
    }
    if (!create) return;
    for (const p of this.people.values()) {
      if (p.village !== village.id || this.states.has(p.id)) continue;
      const home = village.buildings.find((b) => b.id === p.home);
      const rng = new Rng(hash32(this.world.seed, 809, ...p.id.split(':').slice(1).map(Number)));
      const start = { x: home.door.x, y: home.door.y + 1 };
      const state = initialState(p, start, rng);
      state.memory = this.firstMemory(p);
      log(state, this.tickCount, `Wache in ${village.name} auf.`);
      this.states.set(p.id, state);
      this.rngs.set(p.id, rng);
    }
  }

  // An NPC starts out knowing its housemates, its home and the well
  firstMemory(person) {
    const housemates = [...this.people.values()]
      .filter((o) => o.home === person.home && o.id !== person.id)
      .map((o) => ({ look: this.lookOf(o.id), name: o.name }));
    const places = [person.home, `${person.village}:well`];
    return initialMemory({ tick: this.tickCount, home: person.home, housemates, places });
  }

  lookOf(id) {
    return this.looks.get(id);
  }

  get tick() {
    return this.tickCount;
  }

  // One tick. live = set of chunk keys "cx,cy" (liveArea)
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
    this.food.grow(live);
    const isFree = (x, y) => isWalkable(this.world.tile(x, y));
    const isClear = (x, y) => isFree(x, y) || plantOf(this.world.tile(x, y).object) !== null;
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
        isClear,
        canEnter,
        village,
        home: village.buildings.find((b) => b.id === person.home),
        food: this.food,
        talkiness: this.talkiness,
        emit,
        peer,
        nearby,
        lookOf: (other) => this.lookOf(other),
        placeOf: (s) => placeOf(person, s, village),
      });
      if (state.x !== fx || state.y !== fy) this.moves.set(id, { fx, fy, tick: this.tickCount });
      if (state.goal?.started === this.tickCount) this.thoughts.set(id, this.tickCount);
    }
    // Deliver events at the end of the tick (only to NPCs in the live area)
    const listeners = ids
      .filter((id) => isLive(this.states.get(id)))
      .map((id) => ({ ...this.peerInfo(id, this.states.get(id)), state: this.states.get(id) }));
    deliver(events, listeners, { isFree, rngOf: (id) => this.rngs.get(id) });
    for (const ev of events) {
      this.spoke.set(ev.speaker, { tick: ev.tick, volume: ev.volume, ticks: speechTicks(ev.text) });
      this.recentSpeech.push(ev);
    }
    if (this.recentSpeech.length > RECENT_MAX)
      this.recentSpeech.splice(0, this.recentSpeech.length - RECENT_MAX);
  }

  // What others can perceive about an NPC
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

  // Volume of the speech act if the NPC is speaking right now (speaker bubble), else 0
  speaking(id) {
    const s = this.spoke.get(id);
    return s && this.tickCount - s.tick < s.ticks ? s.volume : 0;
  }

  // Everything that is drawn: fixed traits + state
  *npcs() {
    for (const [id, state] of this.states) yield { person: this.people.get(id), state };
  }

  // Is the NPC thinking right now? (shortly after every decision, display only)
  isThinking(id, ticks = THINK_TICKS) {
    const t = this.thoughts.get(id);
    return t !== undefined && this.tickCount - t < ticks;
  }

  // For the save (random states updated)
  toSave() {
    const npcs = [];
    for (const id of [...this.states.keys()].sort()) {
      const s = this.states.get(id);
      npcs.push(structuredClone({ ...s, rng: this.rngs.get(id).state() }));
    }
    return { tick: this.tickCount, npcs, food: this.food.toSave() };
  }
}
