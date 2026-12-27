// Memory of an NPC (pure, integers only): short-term entries with a weight, long-term persons and
// places with a strength, recognition by look, consolidation in sleep. Persons carry no NPC id.
import { LAYER_ORDER } from '../world/character.mjs';
import { isFoodPlace } from './food.mjs';

export const SHORT_MAX = 20;
const PERSONS_MAX = 20;
const PLACES_MAX = 12;
export const STRENGTH_MAX = 10000;
const START_STRENGTH = 8000;
const REPEAT_MAX = 5; // the same experience counts at most this often
const FADE = 700; // what was not refreshed keeps this much (of 1000) per sleep
const FORGET = 300; // weaker entries are dropped
export const FADED = 2000; // below this a person can be mixed up with a similar one
const SIMILAR = 5; // from this similarity (0..10) on
const WEIGHT = {
  seen: 200,
  empty: 200, // food place without anything ripe
  noise: 400,
  found: 400, // food place seen
  did: 600,
  named: 800,
  told: 800, // food place heard of
  talked: 1500,
};
// Only these make a place known as food: whoever just stands on a field has not noticed anything
const FOOD_KINDS = new Set(['found', 'told', 'did']);
const FOOD_SLOTS = 8; // of the short-term memory
const isFoodEntry = (e) => FOOD_KINDS.has(e.kind) && isFoodPlace(e.place);
const LAYER_WEIGHT = { body: 3, hair: 3, hat: 2, torso: 1, legs: 1 };

const sameCell = (a, b) => (a && b ? a[0] === b[0] && a[1] === b[1] : !a && !b);

// 0..10; 10 = looks exactly the same (a layer missing in both counts as equal)
export const similarity = (a, b) =>
  LAYER_ORDER.reduce((sum, k) => sum + (sameCell(a[k], b[k]) ? LAYER_WEIGHT[k] : 0), 0);

export const sameLook = (a, b) => (a && b ? similarity(a, b) === 10 : a === b);

// housemates: [{ look, name }]; places: ids known from the start (own home, well)
export function initialMemory({ tick, home, housemates, places }) {
  const known = { seen: tick, strength: START_STRENGTH, from: 'self' };
  return {
    short: [],
    persons: housemates.map(({ look, name }) => ({
      look,
      name,
      household: true,
      place: home,
      ...known,
    })),
    places: places.map((place) => ({ place, ...known })),
  };
}

// New experience { t, kind, place, look?, name?, action?, from? }; from = { look, name } of whoever
// told it. `short` stays in chronological order.
export function remember(memory, { t, kind, place, look = null, name = null, action, from }) {
  const list = memory.short;
  const i = list.findIndex(
    (e) => e.kind === kind && e.place === place && e.action === action && sameLook(e.look, look),
  );
  if (i >= 0) {
    const [e] = list.splice(i, 1);
    list.push({
      ...e,
      t,
      name: name ?? e.name,
      n: Math.min(REPEAT_MAX, e.n + 1),
      ...(from && { from }),
    });
    return;
  }
  const extra = { ...(action && { action }), ...(from && { from }) };
  list.push({ t, kind, look, name, place, w: WEIGHT[kind], n: 1, ...extra });
  if (list.length <= SHORT_MAX) return;
  // Full: the least important goes, the oldest first. Food places keep up to FOOD_SLOTS entries, a
  // hungry NPC must not forget at once what it has just found
  const known = list.filter(isFoodEntry);
  const pool = known.length > FOOD_SLOTS ? known.slice(0, -1) : list.filter((e) => !isFoodEntry(e));
  const least = pool.reduce((a, b) => (b.w * b.n < a.w * a.n ? b : a));
  list.splice(list.indexOf(least), 1);
}

// Who is this? → { look, name } as remembered (name null = face without a name) or null = stranger.
// Exact look with a name first, then mix-ups (look and name of the person it is mistaken for), so a
// face without a name can still be mixed up (decision 0033).
export function recognise(memory, look) {
  const recent = memory.short.filter((e) => e.look && sameLook(e.look, look));
  const person = memory.persons.find((p) => sameLook(p.look, look));
  const name = recent.findLast((e) => e.name)?.name ?? person?.name;
  if (name) return { look, name };
  let best = null;
  let bestS = 0;
  for (const p of memory.persons) {
    if (!p.name || p.strength >= FADED) continue;
    const s = similarity(p.look, look);
    if (s < SIMILAR || s < bestS || (s === bestS && p.strength <= best.strength)) continue;
    [best, bestS] = [p, s];
  }
  if (best) return { look: best.look, name: best.name };
  return recent.length || person ? { look, name: null } : null;
}

// Consolidation in sleep: strengthen what was experienced, fade the rest, forget the weak.
// Returns how many entries were strengthened and forgotten.
export function consolidate(memory) {
  const fresh = new Set();
  const strengthen = (list, found, e, extra) => {
    let item = found;
    if (!item) {
      item = { ...extra, place: e.place, seen: e.t, strength: 0, from: 'self' };
      list.push(item);
    }
    item.strength = Math.min(STRENGTH_MAX, item.strength + e.w * e.n);
    item.place = e.place;
    item.seen = e.t;
    fresh.add(item);
    return item;
  };
  for (const e of memory.short) {
    if (e.kind === 'empty') continue; // nothing to strengthen there
    if (e.look) {
      const found = memory.persons.find((p) => sameLook(p.look, e.look));
      const extra = { look: e.look, name: null, household: false };
      const item = strengthen(memory.persons, found, e, extra);
      item.name = e.name ?? item.name;
    } else {
      const found = memory.places.find((p) => p.place === e.place);
      const item = strengthen(memory.places, found, e, {});
      // Hearsay stays hearsay until the NPC has been there or seen it
      if (e.kind !== 'told') item.from = 'self';
      else if (!found) item.from = e.from;
    }
  }
  const before = memory.persons.length + memory.places.length;
  for (const p of [...memory.persons, ...memory.places])
    if (!fresh.has(p)) p.strength = Math.trunc((p.strength * FADE) / 1000);
  memory.persons = keep(memory.persons, PERSONS_MAX);
  memory.places = keep(memory.places, PLACES_MAX);
  memory.short = [];
  const left = [...memory.persons, ...memory.places];
  return {
    strengthened: left.filter((p) => fresh.has(p)).length,
    forgotten: before - left.length,
  };
}

// Drop what is too weak, then the weakest above the capacity; the own household always stays
function keep(list, max) {
  const rest = list.filter((p) => p.household || p.strength >= FORGET);
  const weakest = rest
    .filter((p) => !p.household)
    .sort((a, b) => a.strength - b.strength || a.seen - b.seen);
  const drop = new Set(weakest.slice(0, Math.max(0, rest.length - max)));
  return rest.filter((p) => !drop.has(p));
}

// Known food places, from the short-term and the long-term memory: Map place → strength
export function foodStrengths(memory) {
  const known = new Map();
  const add = (place, s) => isFoodPlace(place) && known.set(place, (known.get(place) ?? 0) + s);
  for (const p of memory.places) add(p.place, p.strength);
  for (const e of memory.short) if (isFoodEntry(e)) add(e.place, e.w * e.n);
  return known;
}

// Strength as 1..5 dots
export const dots = (strength) => Math.max(1, Math.min(5, Math.ceil(strength / 2000)));
