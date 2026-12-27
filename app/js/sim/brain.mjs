// Behaviour of an NPC per tick: needs rise, utility scoring with weighted randomness picks a goal
// (with a minimum duration), the goal is carried out (walk there, act). Integers only.
// Speaking (M4): heard speech arrives as state.heard from events.mjs, spoken goes out via ctx.emit.
// Memory (M5a): state.memory, see memory.mjs. Others are known only by what is remembered.
// Food (M13): NPCs eat ripe plants at places they remember; without one they search and ask.
import { findPath } from './path.mjs';
import { isqrt, obstacles } from './events.mjs';
import { consolidate, foodStrengths, recognise, remember } from './memory.mjs';
import { foodName, placePhrase, placeTitle, towards } from './places.mjs';
import { say, someone, toSomeone, upper, speechTicks } from './speech.mjs';

export const NEED_MAX = 10000;
export const NEEDS = ['thirst', 'hunger', 'fatigue', 'social', 'quiet'];
const BODY = ['thirst', 'hunger', 'fatigue'];
const LOG_MAX = 200;
export const WALK_TICKS = 2; // ticks per tile (at 4 ticks/s → 2 tiles/s)
const MIN_GOAL_TICKS = 20; // a goal is not aborted before this
const URGENT = 8500; // from here on an urgent need may interrupt
const TALK_RANGE = 12; // conversation partners within this radius (tiles)
const TALK_KEEP = 3; // whoever is further away ends the conversation
const TALK_WALK_MAX = 120; // longest walk to the partner
const PAUSE_TICKS = 3; // shortest pause between a heard sentence and the answer (time to read it)
const PAUSE_SPREAD = 3; // up to 2 ticks more
const REPLY_TIMEOUT = 12; // how long the initiator waits for an answer after its sentence
const ANSWER_WAIT = 20; // how long the answering NPC waits for the next sentence
const SAY_GAP = 6; // minimum ticks between two own speech acts
const HUSH_GAP = 20; // minimum ticks between two calls for quiet
const LOOK_TICKS = 20; // an NPC looks around this often
const SIGHT = 8; // how far it recognises others and food (tiles)
const NOISE_MEMORABLE = 5000; // need for quiet from which noise is remembered
const EAT_TICKS = 20; // per plant
const FULL = 300; // hunger at which a meal ends
const SKIP_TICKS = 600; // an empty or unreachable food place is not chosen for this long
const HUNGRY = 5000; // from here on hunger is the first topic of whoever knows no food
const ASK_RANGE = 6; // whoever searches food asks somebody this near …
const ASK_GAP = 200; // … at most this often
const INTERRUPTIBLE = new Set(['wander', 'rest', 'search']);
const CONVERSATION = new Set(['talk', 'reply']);

export const ACTIONS = {
  drink: { label: 'Trinken', place: 'well' },
  eat: { label: 'Essen', place: 'food' },
  search: { label: 'Essen suchen', place: 'around' },
  sleep: { label: 'Schlafen', place: 'home' },
  wander: { label: 'Umhergehen', place: 'village' },
  rest: { label: 'Ausruhen', place: 'here' },
  // M4: speaking
  talk: { label: 'Unterhalten', place: 'partner' },
  reply: { label: 'Antworten', place: 'here' },
  leave: { label: 'Weggehen', place: 'away' },
  hush: { label: 'Zur Ruhe mahnen', place: 'here' },
};

// Answer of the addressed NPC per speech act
const RESPONSE = {
  greet: 'greet_back',
  introduce: 'introduce_reply',
  correct_name: 'introduce_reply',
  ask_activity: 'answer_activity',
  tell_need: 'comment_need',
  smalltalk: 'smalltalk_reply',
};
const TOPIC = {
  ask_activity: 'activity',
  answer_activity: 'activity',
  tell_need: 'need', // about hunger: 'hunger'
  comment_need: 'need',
  tell_food: 'hunger',
  smalltalk: 'place',
  smalltalk_reply: 'place',
};
// What the NPC is doing, for „Ich bin {activity}.“
const DOING = {
  drink: 'auf dem Weg zum Brunnen',
  eat: 'beim Essen',
  sleep: 'eigentlich am Schlafen',
  search: 'auf der Suche nach etwas zu essen',
  wander: 'unterwegs im Dorf',
  rest: 'am Ausruhen',
  talk: 'am Plaudern',
  reply: 'am Plaudern',
  leave: 'auf der Suche nach Ruhe',
  hush: 'genervt vom Lärm',
};

// Initial state (mutable, goes into the save)
export function initialState(person, start, rng) {
  return {
    id: person.id,
    x: start.x,
    y: start.y,
    inside: false,
    needs: {
      thirst: rng.int(5000),
      hunger: rng.int(5000),
      fatigue: rng.int(4000),
      social: rng.int(4000),
      quiet: 0,
    },
    noise: 0, // noise 0..10000, smoothed (events.mjs)
    noiseAt: null, // noise centre [x, y]
    heard: [], // heard in the last tick, processed in the next one
    said: -100, // tick of the last own speech act
    hushed: -100, // tick of the last call for quiet
    asked: -ASK_GAP, // tick of the last question for food
    skip: [], // food places not worth going to: [place, until tick]
    memory: null, // set by the simulation, which knows the household
    goal: null,
    wait: 0,
    weights: Object.fromEntries(Object.keys(ACTIONS).map((a) => [a, 1000])),
    rng: rng.state(),
    log: [],
  };
}

export function log(state, tick, text) {
  state.log.push({ t: tick, text });
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
}

const pct = (v) => `${Math.round(v / 100)} %`;
const clamp = (v) => Math.max(0, Math.min(NEED_MAX, v));

// Score of all possible actions (0..10000, times learning weight/1000)
export function score(person, state, ctx) {
  const { thirst, hunger, fatigue, social, quiet } = state.needs;
  const p = person.personality;
  const sq = (v) => Math.trunc((v * v) / NEED_MAX);
  const talkiness = ctx.talkiness ?? 100;
  const food = nearestFood(state, ctx) !== null;
  const raw = {
    drink: Math.trunc((thirst * thirst) / NEED_MAX),
    eat: food ? sq(hunger) : 0,
    search: food ? 0 : sq(hunger),
    sleep: fatigue > 2500 ? Math.trunc((fatigue * fatigue) / NEED_MAX) : 0,
    wander: 600 + p.curiosity * 15,
    rest: 900,
    talk: talkCandidates(person, state, ctx).length
      ? Math.trunc((((sq(social) * (50 + p.sociability)) / 100) * talkiness) / 100)
      : 0,
    reply: 0, // only as a reaction to being addressed (perceive)
    leave: state.noiseAt ? Math.trunc((sq(quiet) * (100 - p.patience)) / 100) : 0,
    hush: ctx.tick - state.hushed >= HUSH_GAP ? Math.trunc((sq(quiet) * p.courage) / 100) : 0,
  };
  const out = {};
  for (const [a, v] of Object.entries(raw)) out[a] = Math.trunc((v * state.weights[a]) / 1000);
  return out;
}

// Weighted random choice among the good candidates (at least 60 % of the best score)
export function choose(scores, rng) {
  const entries = Object.entries(scores).filter(([, v]) => v > 0);
  const best = Math.max(...entries.map(([, v]) => v));
  const pool = entries.filter(([, v]) => v * 10 >= best * 6);
  let r = rng.int(pool.reduce((s, [, v]) => s + v, 0));
  for (const [a, v] of pool) {
    if (r < v) return a;
    r -= v;
  }
  return pool[pool.length - 1][0];
}

// Target location for an action
function targetFor(action, person, state, ctx) {
  const { rng } = ctx;
  switch (ACTIONS[action].place) {
    case 'well': {
      // Ring around the 3×3 well (distance 2 from the centre)
      const ring = [];
      for (let d = -2; d <= 2; d++) ring.push([d, -2], [d, 2], [-2, d], [2, d]);
      const [dx, dy] = ring[rng.int(ring.length)];
      return { x: ctx.village.x + dx, y: ctx.village.y + dy };
    }
    case 'home':
      return { x: ctx.home.door.x, y: ctx.home.door.y + 1 };
    case 'food':
      return nearestFood(state, ctx);
    case 'around': {
      for (let k = 0; k < 20; k++) {
        const dx = rng.int(57) - 28;
        const dy = rng.int(57) - 28;
        const d2 = dx * dx + dy * dy;
        const [x, y] = [ctx.village.x + dx, ctx.village.y + dy];
        if (d2 >= 100 && d2 <= 784 && ctx.canEnter(x, y) && ctx.isFree(x, y)) return { x, y };
      }
      return { x: state.x, y: state.y };
    }
    case 'village': {
      for (let k = 0; k < 10; k++) {
        const x = ctx.village.x - 20 + rng.int(41);
        const y = ctx.village.y - 20 + rng.int(41);
        if (ctx.isFree(x, y)) return { x, y };
      }
      return { x: state.x, y: state.y };
    }
    case 'away':
      return awayFromNoise(state, ctx);
    default:
      return { x: state.x, y: state.y };
  }
}

// Point 10–15 tiles away from the noise centre (walkable)
function awayFromNoise(state, ctx) {
  const { rng } = ctx;
  const [nx, ny] = state.noiseAt || [state.x, state.y];
  let dx = state.x - nx;
  let dy = state.y - ny;
  if (!dx && !dy) [dx, dy] = [rng.int(3) - 1 || 1, rng.int(3) - 1];
  const len = Math.max(1, isqrt(dx * dx + dy * dy));
  for (let k = 0; k < 10; k++) {
    const dist = 10 + rng.int(6);
    const x = state.x + Math.trunc((dx * dist) / len) + rng.int(5) - 2;
    const y = state.y + Math.trunc((dy * dist) / len) + rng.int(5) - 2;
    if (ctx.isFree(x, y)) return { x, y };
  }
  return { x: state.x, y: state.y };
}

// Possible partners: live, awake, not in a conversation, same place (outside or same house)
function talkCandidates(person, state, ctx, range = TALK_RANGE) {
  if (!ctx.nearby) return [];
  return ctx
    .nearby(state.x, state.y, range)
    .filter(
      (o) =>
        o.id !== person.id &&
        !o.asleep &&
        !o.talkingWith &&
        o.inside === state.inside &&
        (!o.inside || o.home === person.home),
    );
}

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

// Who does the NPC think this is? → name or null
const nameFor = (state, ctx, id) => recognise(state.memory, ctx.lookOf(id))?.name ?? null;

// Experience with another NPC, booked on whoever the NPC takes them for
function rememberPerson(state, ctx, kind, id) {
  const look = ctx.lookOf(id);
  const who = recognise(state.memory, look) ?? { look };
  remember(state.memory, { t: ctx.tick, kind, place: ctx.placeOf(state), ...who });
}

// Notice the awake NPCs in sight
function lookAround(person, state, ctx) {
  for (const o of ctx.nearby(state.x, state.y, SIGHT)) {
    if (o.id === person.id || o.asleep || o.inside !== state.inside) continue;
    if (o.inside ? o.home !== person.home : obstacles(ctx.isFree, state.x, state.y, o.x, o.y))
      continue;
    rememberPerson(state, ctx, 'seen', o.id);
  }
  if (!state.inside) noticeFood(person, state, ctx);
}

// ---------- food ----------

// Ripe plants in sight, nearest first. Bushes are low: one can look over them
const ripeInSight = (state, ctx) =>
  ctx.food
    .ripeNear(state.x, state.y, SIGHT)
    .filter((p) => !obstacles(ctx.isClear, state.x, state.y, p.x, p.y));

function noticeFood(person, state, ctx) {
  const known = foodStrengths(state.memory);
  const places = new Set(ripeInSight(state, ctx).map((p) => ctx.food.placeOf(p)));
  const titles = new Set(); // two places can have the same name
  for (const place of places) {
    remember(state.memory, { t: ctx.tick, kind: 'found', place });
    if (!known.has(place)) titles.add(placeTitle(place, person, ctx.village));
  }
  for (const title of titles) log(state, ctx.tick, `Entdecke ${title}.`);
}

const skips = (state, place, tick) => state.skip.some(([p, until]) => p === place && until > tick);

function skipPlace(state, ctx, place) {
  state.skip = state.skip.filter(([p, until]) => p !== place && until > ctx.tick);
  state.skip.push([place, ctx.tick + SKIP_TICKS]);
}

// Nearest food place the NPC knows and can go to: { x, y, place } or null. x/y = plant next to it
function nearestFood(state, ctx) {
  let best = null;
  let bestD = Infinity;
  for (const place of foodStrengths(state.memory).keys()) {
    if (skips(state, place, ctx.tick)) continue;
    for (const p of ctx.food.plantsOf(place)) {
      const d = dist2(p, state);
      if (d < bestD && ctx.canEnter(p.x, p.y)) [best, bestD] = [{ x: p.x, y: p.y, place }, d];
    }
  }
  return best;
}

// The food place an NPC tells others about: the one it remembers best
function bestFood(state, ctx) {
  let best = null;
  let bestS = 0;
  for (const [place, strength] of foodStrengths(state.memory))
    if (strength > bestS && !skips(state, place, ctx.tick) && ctx.food.area(place))
      [best, bestS] = [place, strength];
  return best;
}

// Only over tiles of the live area: at its border an NPC would stand and wait
const pathInside = (state, ctx, x, y) =>
  findPath((a, b) => ctx.canEnter(a, b) && ctx.isFree(a, b), state.x, state.y, x, y);

// Path to a plant: onto it, or beside it if it blocks (bush); null = unreachable
function pathToPlant(state, ctx, { x, y }) {
  const spots = ctx.isFree(x, y)
    ? [[x, y]]
    : [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ];
  const d = ([a, b]) => dist2({ x: a, y: b }, state);
  for (const [a, b] of spots.sort((p, q) => d(p) - d(q))) {
    const path = pathInside(state, ctx, a, b);
    if (path) return path;
  }
  return null;
}

// Go to the nearest ripe plant in sight; false = there is none
function nextPlant(state, ctx) {
  const g = state.goal;
  const reachable = ripeInSight(state, ctx).filter((p) => ctx.canEnter(p.x, p.y));
  for (const p of reachable.slice(0, 4)) {
    const path = pathToPlant(state, ctx, p);
    if (!path) continue;
    g.plant = [p.x, p.y];
    g.path = path;
    g.phase = 'walk';
    [g.tx, g.ty] = path.at(-1) ?? [state.x, state.y];
    return true;
  }
  return false;
}

// Arrived at a food place or at a plant
function arriveAtFood(state, ctx) {
  const g = state.goal;
  if (g.plant && ctx.food.at(...g.plant)?.ripe) {
    g.phase = 'act';
    g.until = ctx.tick + EAT_TICKS;
    return;
  }
  if (nextPlant(state, ctx)) return;
  endMeal(state, ctx);
}

function eatPlant(state, ctx) {
  const g = state.goal;
  const n = state.needs;
  const plant = ctx.food.at(...g.plant);
  const nourishes = ctx.food.harvest(...g.plant);
  if (nourishes) {
    n.hunger = clamp(n.hunger - nourishes);
    g.eaten++;
    const place = ctx.food.placeOf(plant);
    remember(state.memory, { t: ctx.tick, kind: 'did', place, action: 'eat' });
    log(state, ctx.tick, `Esse ${foodName(place)}. Hunger ${pct(n.hunger)}.`);
  }
  if (n.hunger <= FULL || !nextPlant(state, ctx)) endMeal(state, ctx);
}

function endMeal(state, ctx) {
  const g = state.goal;
  if (state.needs.hunger <= FULL) log(state, ctx.tick, 'Bin satt.');
  else {
    log(state, ctx.tick, 'Hier ist alles abgeerntet.');
    if (!g.eaten) remember(state.memory, { t: ctx.tick, kind: 'empty', place: g.place });
    skipPlace(state, ctx, g.place);
  }
  state.goal = null;
}

// Searching: stop when a food place is known, ask whoever is near. true = the goal has changed
function searchStep(person, state, ctx) {
  if (nearestFood(state, ctx)) {
    state.goal = null;
    return true;
  }
  if (ctx.tick - state.asked < ASK_GAP) return false;
  if (!talkCandidates(person, state, ctx, ASK_RANGE).length) return false;
  startTalk(person, state, ctx, true);
  return true;
}

// Fields of the goal that every conversation has (talk and reply)
const conversation = (partner, partnerName) => ({
  partner,
  partnerName, // what the NPC believes, null = unknown
  met: false, // the partner has said their name
  introduced: false, // I have said mine
  called: null, // wrong name I was called by
  remembered: false, // conversation is in the memory
  volume: 2,
  turn: 0,
  topics: [],
  expect: false,
  respond: null,
  respondAt: 0,
  last: null,
  retries: 0,
});

// Goal "talk": choose a partner weighted by proximity, walk to a neighbouring tile.
// ask = only to ask for food
function startTalk(person, state, ctx, ask = false) {
  const list = talkCandidates(person, state, ctx, ask ? ASK_RANGE : TALK_RANGE);
  const weights = list.map((o) => Math.max(1, TALK_RANGE * TALK_RANGE + 1 - dist2(o, state)));
  let r = ctx.rng.int(weights.reduce((a, b) => a + b, 0));
  let i = 0;
  while (r >= weights[i]) r -= weights[i++];
  const partner = list[i];
  const g = {
    ...conversation(partner.id, nameFor(state, ctx, partner.id)),
    action: 'talk',
    role: 'start',
    tx: partner.x,
    ty: partner.y,
    path: [],
    rest: 0,
    phase: 'walk',
    started: ctx.tick,
    until: 0,
    rounds: ask ? 1 : 1 + ctx.rng.int(person.personality.sociability >= 50 ? 3 : 2),
    waitUntil: 0,
    ask,
  };
  if (ask) state.asked = ctx.tick;
  state.goal = g;
  if (!approach(state, ctx, partner)) {
    log(state, ctx.tick, `Finde keinen Weg zu ${toSomeone(g.partnerName)}.`);
    state.goal = null;
    state.wait = 8;
    return;
  }
  log(
    state,
    ctx.tick,
    ask
      ? `Frage ${someone(g.partnerName)} nach Essen.`
      : `Möchte mit ${toSomeone(g.partnerName)} reden.`,
  );
}

// Path to a free tile next to the partner; false = unreachable
function approach(state, ctx, peer) {
  const g = state.goal;
  if (dist2(peer, state) <= 4) {
    g.path = [];
    return true;
  }
  // preferably to the side (so the bubbles above the heads do not overlap)
  const cost = ([x, y]) => dist2({ x, y }, state) + (y !== peer.y ? 6 : 0);
  const spots = [
    [peer.x + 1, peer.y],
    [peer.x - 1, peer.y],
    [peer.x, peer.y + 1],
    [peer.x, peer.y - 1],
  ]
    .filter(([x, y]) => ctx.isFree(x, y))
    .sort((a, b) => cost(a) - cost(b));
  for (const [x, y] of spots) {
    const path = findPath(ctx.isFree, state.x, state.y, x, y);
    if (path) {
      g.path = path;
      g.tx = x;
      g.ty = y;
      return true;
    }
  }
  return false;
}

function startGoal(person, state, ctx) {
  const scores = score(person, state, ctx);
  const action = choose(scores, ctx.rng);
  const list = Object.entries(scores)
    .filter(([, v]) => v >= 50)
    .sort((a, b) => b[1] - a[1])
    .map(([a, v]) => `${ACTIONS[a].label} ${Math.round(v / 100)}`)
    .join(' · ');
  log(state, ctx.tick, `Abwägen: ${list} → ${ACTIONS[action].label}`);
  if (action === 'talk') {
    startTalk(person, state, ctx);
    return;
  }
  const target = targetFor(action, person, state, ctx);
  const path =
    action === 'eat'
      ? pathToPlant(state, ctx, target)
      : action === 'search'
        ? pathInside(state, ctx, target.x, target.y)
        : findPath(ctx.isFree, state.x, state.y, target.x, target.y);
  if (!path) {
    if (action === 'eat') skipPlace(state, ctx, target.place);
    log(state, ctx.tick, `Finde keinen Weg (${ACTIONS[action].label}), warte kurz.`);
    state.wait = 8;
    return;
  }
  if (state.inside) {
    state.inside = false;
    log(state, ctx.tick, 'Gehe aus dem Haus.');
  }
  if (action === 'search') log(state, ctx.tick, 'Weiß nicht, wo es Essen gibt, suche.');
  state.goal = {
    action,
    tx: target.x,
    ty: target.y,
    path,
    rest: 0,
    phase: 'walk',
    started: ctx.tick,
    until: 0,
    ...(action === 'eat' && { place: target.place, plant: null, eaten: 0 }),
  };
}

// Duration and effect per action once the NPC has arrived
function arrive(person, state, ctx) {
  const g = state.goal;
  if (g.action === 'eat') {
    arriveAtFood(state, ctx);
    return;
  }
  g.phase = 'act';
  const { rng } = ctx;
  switch (g.action) {
    case 'drink':
      log(state, ctx.tick, `Am Brunnen. Durst ${pct(state.needs.thirst)}.`);
      break;
    case 'sleep':
      state.inside = true;
      log(state, ctx.tick, `Zu Hause, lege mich schlafen. Müdigkeit ${pct(state.needs.fatigue)}.`);
      break;
    case 'search':
      g.until = ctx.tick + 5; // look around before going on
      break;
    case 'wander':
      g.until = ctx.tick + 10 + rng.int(21);
      break;
    case 'hush':
      break;
    case 'leave':
      g.until = ctx.tick + 10 + rng.int(11);
      break;
    default:
      g.until = ctx.tick + 20 + rng.int(21);
  }
}

// One tick of acting; true = goal done
function act(person, state, ctx) {
  const g = state.goal;
  const n = state.needs;
  switch (g.action) {
    case 'hush':
      if (ctx.tick - state.said < SAY_GAP) return false;
      speak(person, state, ctx, 'hush', null, 3);
      state.hushed = ctx.tick;
      return true;
    case 'drink':
      n.thirst = clamp(n.thirst - 400);
      return n.thirst <= 200;
    case 'sleep':
      n.fatigue = clamp(n.fatigue - 40);
      return n.fatigue <= 100;
    default:
      return ctx.tick >= g.until;
  }
}

function finish(state, ctx) {
  const { memory } = state;
  const g = state.goal;
  const n = state.needs;
  const texts = {
    drink: `Getrunken, Durst ${pct(n.thirst)}.`,
    sleep: `Ausgeschlafen, Müdigkeit ${pct(n.fatigue)}.`,
    leave: `Hier ist es ruhiger (Lärm ${pct(state.noise)}).`,
  };
  if (texts[g.action]) log(state, ctx.tick, texts[g.action]);
  // Sleeping keeps the memory of the own home alive
  if (g.action === 'drink' || g.action === 'sleep')
    remember(memory, { t: ctx.tick, kind: 'did', place: ctx.placeOf(state), action: g.action });
  if (g.action === 'sleep') {
    const { strengthened, forgotten } = consolidate(memory);
    const what = strengthened === 1 ? 'Erinnerung' : 'Erinnerungen';
    log(
      state,
      ctx.tick,
      `Im Schlaf verarbeitet: ${strengthened} ${what} gefestigt, ${forgotten} vergessen.`,
    );
  }
  state.goal = null;
}

const mood = (state) =>
  NEEDS.reduce((a, k) => a + state.needs[k], 0) / NEEDS.length >= 6000 ? 'bad' : 'good';

// Largest physical need (for „Ich hab Durst“)
function topNeed(state) {
  return BODY.reduce((a, k) => (state.needs[k] > state.needs[a] ? k : a), BODY[0]);
}

function placeText(person, state, ctx) {
  const place = ctx.placeOf(state);
  const text = placePhrase(place, person, ctx.village.name);
  return place === ctx.village.id ? `hier ${text}` : text;
}

// Does this sentence contain the speaker's own name?
const isIntro = (act, g) =>
  act === 'introduce' ||
  act === 'correct_name' ||
  ((act === 'greet' || act === 'greet_back') && (!g.partnerName || g.met));

// Which need does the sentence speak of? Hunger when asking for food; a comment is about the partner
function needOf(state, act) {
  const g = state.goal;
  if (act === 'comment_need') return g.about ?? null;
  return act === 'tell_need' && g.hungry ? 'hunger' : topNeed(state);
}

// Direction in which the food place of the answer lies, seen from the speaker
function directionTold(state, ctx) {
  const area = state.goal?.tell && ctx.food.area(state.goal.tell);
  return area ? towards(area, state) : null;
}

// Emit a speech act as an event into the world (delivered at the end of the tick); returns the text
function speak(person, state, ctx, act, target, volume) {
  const need = needOf(state, act);
  const g = state.goal;
  const intro = Boolean(target) && isIntro(act, g);
  const vars = {
    name: person.name,
    target: target ? g.partnerName : null,
    intro,
    called: g.called,
    need: NEED_LABEL[need],
    needKey: need,
    activity: DOING[g?.prev] || 'einfach so unterwegs',
    place: placeText(person, state, ctx),
    direction: directionTold(state, ctx),
    village: ctx.village.name,
    mood: mood(state),
  };
  const { text, called } = say(act, vars, ctx.rng, person);
  ctx.emit({
    kind: 'speech',
    act,
    speaker: person.id,
    name: person.name,
    target,
    x: state.x,
    y: state.y,
    inside: state.inside,
    home: state.inside ? person.home : null,
    volume,
    text,
    topic: act === 'tell_need' && need === 'hunger' ? 'hunger' : TOPIC[act] || null,
    place: act === 'tell_food' ? g.tell : null, // food place for the listener
    intro,
    called,
  });
  if (intro) g.introduced = true;
  state.said = ctx.tick;
  state.needs.social = clamp(state.needs.social - 600);
  const loud = volume >= 3 ? ' (laut)' : volume <= 1 ? ' (leise)' : '';
  const to = toSomeone(vars.target);
  log(state, ctx.tick, target ? `Sage zu ${to}${loud}: „${text}“` : `Rufe: „${text}“`);
  return text;
}

// Answer to the heard sentence h: let the speaker finish, then a short pause
function schedule(g, act, ctx, h) {
  g.respond = act;
  g.respondAt = h.tick + speechTicks(h.text) + PAUSE_TICKS + ctx.rng.int(PAUSE_SPREAD);
}

// Next sentence of the initiator: topic or farewell
function nextTopic(state, ctx) {
  const g = state.goal;
  if (g.turn >= g.rounds) return 'farewell';
  g.turn++;
  if (!g.hungry && (g.ask || (state.needs.hunger >= HUNGRY && !nearestFood(state, ctx)))) {
    g.hungry = true;
    g.topics.push('tell_need');
    return 'tell_need';
  }
  const options = ['ask_activity', 'smalltalk'];
  if (state.needs[topNeed(state)] >= 5000) options.push('tell_need');
  const fresh = options.filter((a) => !g.topics.includes(a));
  const act = (fresh.length ? fresh : options)[
    ctx.rng.int((fresh.length ? fresh : options).length)
  ];
  g.topics.push(act);
  return act;
}

// Process what was heard in the last tick (perceive → react)
function perceive(person, state, ctx) {
  const heard = state.heard;
  if (!heard.length) return;
  state.heard = [];
  for (const h of heard) {
    const who = someone(nameFor(state, ctx, h.speaker)); // recognises voices like faces
    if (h.understood) {
      log(state, ctx.tick, `Höre ${who}: „${h.text}“`);
      if (h.target === person.id) state.needs.social = clamp(state.needs.social - 300);
    } else {
      log(state, ctx.tick, `Höre ${who} nur undeutlich (Lärm ${pct(state.noise)}).`);
    }
    react(person, state, ctx, h);
  }
}

function react(person, state, ctx, h) {
  const g = state.goal;
  const talking = g && CONVERSATION.has(g.action);
  if (h.act === 'hush') {
    if (!talking || g.phase !== 'act') return;
    if (person.personality.patience >= 50) {
      g.volume = Math.max(1, g.volume - 1);
      log(state, ctx.tick, 'Jemand mahnt zur Ruhe – rede leiser.');
    } else {
      log(
        state,
        ctx.tick,
        `Jemand mahnt zur Ruhe – Gespräch mit ${toSomeone(g.partnerName)} beendet.`,
      );
      state.goal = null;
    }
    return;
  }
  if (h.target !== person.id) return;
  if (h.understood && h.intro) learnName(state, ctx, h);
  if (talking && g.partner === h.speaker) {
    converse(person, state, ctx, h);
    return;
  }
  if (h.act !== 'greet') return; // leftover of an earlier conversation
  const name = nameFor(state, ctx, h.speaker);
  const who = someone(name);
  if (talking) {
    log(state, ctx.tick, `${upper(who)} spricht mich an, bin aber beschäftigt.`);
    return;
  }
  const urgent = BODY.find((k) => state.needs[k] >= URGENT);
  if (urgent) {
    const why = `${NEED_LABEL[urgent]} ${pct(state.needs[urgent])}`;
    log(state, ctx.tick, `${upper(who)} spricht mich an, keine Zeit (${why}).`);
    return;
  }
  if (g) log(state, ctx.tick, `${ACTIONS[g.action].label} unterbrochen: ${who} spricht mich an.`);
  state.wait = 0;
  state.goal = {
    ...conversation(h.speaker, name),
    met: h.understood && h.intro,
    action: 'reply',
    role: 'answer',
    tx: state.x,
    ty: state.y,
    path: [],
    rest: 0,
    phase: 'act',
    started: ctx.tick,
    until: 0,
    prev: g?.action ?? null,
    rounds: 0,
    waitUntil: ctx.tick + ANSWER_WAIT,
  };
  const wrong = h.understood && wrongName(person, state.goal, h);
  schedule(
    state.goal,
    !h.understood ? 'ask_repeat' : wrong ? 'correct_name' : 'greet_back',
    ctx,
    h,
  );
}

// Somebody told me their name
function learnName(state, ctx, h) {
  if (nameFor(state, ctx, h.speaker) !== h.name)
    log(state, ctx.tick, `Merke mir den Namen ${h.name}.`);
  const look = ctx.lookOf(h.speaker); // the true look, even after a mix-up
  const place = ctx.placeOf(state);
  remember(state.memory, { t: ctx.tick, kind: 'named', place, look, name: h.name });
  const g = state.goal;
  if (g?.partner !== h.speaker) return;
  g.partnerName = h.name;
  g.met = true;
}

// Somebody told me where food is
function learnFood(person, state, ctx, h) {
  const from = { look: ctx.lookOf(h.speaker), name: state.goal.partnerName };
  remember(state.memory, { t: ctx.tick, kind: 'told', place: h.place, from });
  log(state, ctx.tick, `Merke mir: ${placeTitle(h.place, person, ctx.village)}.`);
}

// Was I called by a wrong name? Then the goal keeps it for the correction
function wrongName(person, g, h) {
  if (!h.called || h.called === person.name) return false;
  g.called = h.called;
  return true;
}

// Once per conversation, after the first farewell
function rememberTalk(state, ctx) {
  const g = state.goal;
  if (g.remembered) return;
  g.remembered = true;
  rememberPerson(state, ctx, 'talked', g.partner);
}

// Sentence of my own conversation partner to me
function converse(person, state, ctx, h) {
  const g = state.goal;
  if (!h.understood) {
    schedule(g, 'ask_repeat', ctx, h);
    g.waitUntil = ctx.tick + ANSWER_WAIT;
    return;
  }
  if (h.act === 'ask_repeat') {
    if (!g.last) return;
    g.volume = Math.min(3, g.volume + 1);
    log(state, ctx.tick, `${upper(someone(g.partnerName))} versteht mich nicht – rede lauter.`);
    schedule(g, g.last, ctx, h);
    return;
  }
  if (h.act === 'farewell') {
    rememberTalk(state, ctx);
    schedule(g, 'farewell', ctx, h);
    return;
  }
  // What matters more than the topic: my name was wrong, or the partner does not know it yet
  const wrong = wrongName(person, g, h);
  const names = wrong ? 'correct_name' : g.met && !g.introduced ? 'introduce' : null;
  if (g.role === 'start' && h.act === 'greet') {
    // Mutual greeting: whoever has already greeted and has the smaller id leads
    if (!g.last || h.speaker < state.id) {
      g.action = 'reply';
      g.role = 'answer';
      g.phase = 'act';
      g.path = [];
      g.prev = null;
      g.expect = false;
      g.waitUntil = h.tick + speechTicks(h.text) + ANSWER_WAIT;
      const act = g.last ? names : wrong ? 'correct_name' : 'greet_back';
      if (act) schedule(g, act, ctx, h);
      return;
    }
  }
  if (g.role === 'start') {
    if (!g.expect) return;
    g.expect = false;
    if (h.act === 'tell_food' && h.place) {
      learnFood(person, state, ctx, h);
      g.turn = g.rounds; // that is all it wanted to know
    }
    schedule(g, names ?? nextTopic(state, ctx), ctx, h);
    return;
  }
  let answer = wrong ? 'correct_name' : RESPONSE[h.act];
  if (answer === 'comment_need') {
    g.about = h.topic === 'hunger' ? 'hunger' : null;
    g.tell = g.about && bestFood(state, ctx);
    if (g.tell) answer = 'tell_food';
  }
  if (answer) schedule(g, answer, ctx, h);
  g.waitUntil = h.tick + speechTicks(h.text) + ANSWER_WAIT;
}

const outOfReach = (person, state, peer) =>
  dist2(peer, state) > TALK_KEEP * TALK_KEEP ||
  peer.inside !== state.inside ||
  (peer.inside && peer.home !== person.home);

// Running conversation (phase "act"): speak when it is my turn, otherwise wait
function conversationStep(person, state, ctx) {
  const g = state.goal;
  const peer = ctx.peer(g.partner);
  if (peer && outOfReach(person, state, peer)) {
    log(state, ctx.tick, `${upper(someone(g.partnerName))} ist weg – Gespräch beendet.`);
    state.goal = null;
    return;
  }
  if (g.respond) {
    if (ctx.tick < g.respondAt || ctx.tick - state.said < SAY_GAP) return;
    // A field can disappear between save and load (configuration)
    const act = g.respond === 'tell_food' && !ctx.food.area(g.tell) ? 'comment_need' : g.respond;
    g.respond = null;
    const duration = speechTicks(speak(person, state, ctx, act, g.partner, g.volume));
    if (act !== 'ask_repeat') g.last = act;
    if (act === 'farewell') {
      rememberTalk(state, ctx);
      log(state, ctx.tick, `Gespräch mit ${toSomeone(g.partnerName)} beendet.`);
      state.goal = null;
      // Stay until the sentence is said; the initiator also waits for the farewell of the partner
      state.wait = duration + (g.role === 'start' ? PAUSE_TICKS + PAUSE_SPREAD : 0);
      return;
    }
    if (g.role === 'start') g.expect = true;
    g.waitUntil = ctx.tick + duration + (g.role === 'start' ? REPLY_TIMEOUT : ANSWER_WAIT);
    return;
  }
  if (ctx.tick > g.waitUntil) {
    log(state, ctx.tick, `${upper(someone(g.partnerName))} antwortet nicht.`);
    state.goal = null;
  }
}

// Initiator on the way to the partner
function talkWalkStep(person, state, ctx) {
  const g = state.goal;
  const peer = ctx.peer(g.partner);
  if (peer?.talkingWith && peer.talkingWith !== person.id) {
    log(state, ctx.tick, `${upper(someone(g.partnerName))} ist beschäftigt.`);
    state.goal = null;
    return;
  }
  if (peer && dist2(peer, state) <= 4 && !outOfReach(person, state, peer)) {
    g.phase = 'act';
    g.path = [];
    g.respond = 'greet';
    g.respondAt = ctx.tick;
    conversationStep(person, state, ctx);
    return;
  }
  if (ctx.tick - g.started > TALK_WALK_MAX) {
    log(state, ctx.tick, `Erreiche ${someone(g.partnerName)} nicht, gebe auf.`);
    state.goal = null;
    return;
  }
  if (g.path.length) {
    walk(state, ctx);
    return;
  }
  // End of the path, the partner has moved on: try again
  if (!peer || g.retries >= 3 || !approach(state, ctx, peer)) {
    log(state, ctx.tick, `${upper(someone(g.partnerName))} ist weitergegangen, gebe auf.`);
    state.goal = null;
    return;
  }
  g.retries++;
}

// One tile further (walking speed: one tile per WALK_TICKS ticks)
function walk(state, ctx) {
  const g = state.goal;
  if (g.rest > 0) {
    g.rest--;
    return;
  }
  const [nx, ny] = g.path[0];
  if (!ctx.canEnter(nx, ny)) return; // border of the live area: wait
  g.path.shift();
  state.x = nx;
  state.y = ny;
  g.rest = WALK_TICKS - 1;
}

// One simulation tick for an NPC. ctx: tick, rng, isFree, isClear (can be
// looked over), canEnter, village, home, food (food.mjs), talkiness, emit(event), peer(id), nearby(x, y, r), lookOf(id), placeOf(state)
export function step(person, state, ctx) {
  const n = state.needs;
  const g = state.goal;
  const asleep = g?.action === 'sleep' && g.phase === 'act';
  const r = person.rates;
  const p = person.personality;
  n.thirst = clamp(n.thirst + (asleep ? r.thirst >> 1 : r.thirst));
  n.hunger = clamp(n.hunger + (asleep ? r.hunger >> 1 : r.hunger));
  if (!asleep) n.fatigue = clamp(n.fatigue + r.fatigue);
  if (!asleep) n.social = clamp(n.social + 2 + Math.trunc(p.sociability / 20));
  // Need for quiet rises with noise above the tolerance, otherwise falls (faster inside a house)
  const tolerance = (20 + (p.patience >> 1)) * 100;
  const quietBefore = n.quiet;
  if (state.noise > tolerance) n.quiet = clamp(n.quiet + ((state.noise - tolerance) >> 2));
  else n.quiet = clamp(n.quiet - (state.inside ? 80 : 30));
  if (quietBefore < NOISE_MEMORABLE && n.quiet >= NOISE_MEMORABLE)
    remember(state.memory, { t: ctx.tick, kind: 'noise', place: ctx.placeOf(state) });
  // Staggered by the number in the id
  if (!asleep && (ctx.tick + Number(person.id.split(':')[3])) % LOOK_TICKS === 0)
    lookAround(person, state, ctx);

  perceive(person, state, ctx);
  if (state.wait > 0) {
    state.wait--;
    return;
  }
  // An urgent need interrupts minor goals (after the minimum duration)
  const cur = state.goal;
  if (cur && INTERRUPTIBLE.has(cur.action)) {
    // Hunger is the reason for searching, not for stopping it
    const urgent = [...BODY, 'quiet'].find(
      (k) => n[k] >= URGENT && !(k === 'hunger' && cur.action === 'search'),
    );
    if (urgent && ctx.tick - cur.started >= MIN_GOAL_TICKS) {
      log(
        state,
        ctx.tick,
        `${ACTIONS[cur.action].label} abgebrochen: ${NEED_LABEL[urgent]} ${pct(n[urgent])}.`,
      );
      state.goal = null;
    }
  }
  if (!state.goal) {
    startGoal(person, state, ctx);
    return;
  }
  if (state.goal.action === 'search' && searchStep(person, state, ctx)) return;
  const goal = state.goal;
  if (goal.action === 'talk' && goal.phase === 'walk') {
    talkWalkStep(person, state, ctx);
    return;
  }
  if (CONVERSATION.has(goal.action)) {
    conversationStep(person, state, ctx);
    return;
  }
  if (goal.phase === 'walk') {
    if (!goal.path.length) {
      arrive(person, state, ctx);
      return;
    }
    // The live area has moved away from the food
    if (goal.action === 'eat' && !ctx.canEnter(...goal.path[0])) {
      skipPlace(state, ctx, goal.place);
      state.goal = null;
      return;
    }
    walk(state, ctx);
    return;
  }
  if (goal.action === 'eat') {
    if (ctx.tick >= goal.until) eatPlant(state, ctx);
    return;
  }
  if (act(person, state, ctx)) finish(state, ctx);
}

export const NEED_LABEL = {
  thirst: 'Durst',
  hunger: 'Hunger',
  fatigue: 'Müdigkeit',
  social: 'Geselligkeit',
  quiet: 'Ruhebedarf',
};
