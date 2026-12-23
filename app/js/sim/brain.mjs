// Behaviour of an NPC per tick: needs rise, utility scoring with weighted randomness picks a goal
// (with a minimum duration), the goal is carried out (walk there, act). Integers only.
// Speaking (M4): heard speech arrives as state.heard from events.mjs, spoken goes out via ctx.emit.
import { findPath } from './path.mjs';
import { isqrt } from './events.mjs';
import { say } from './speech.mjs';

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
const REPLY_TIMEOUT = 12; // how long the initiator waits for an answer
const ANSWER_WAIT = 20; // how long the answering NPC waits for the next sentence
const SAY_GAP = 6; // minimum ticks between two own speech acts
const HUSH_GAP = 20; // minimum ticks between two calls for quiet
const CONVERSATION = new Set(['talk', 'reply']);

export const ACTIONS = {
  drink: { label: 'Trinken', place: 'well' },
  eat: { label: 'Essen', place: 'home' },
  sleep: { label: 'Schlafen', place: 'home' },
  work: { label: 'Feldarbeit', place: 'field' },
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
  ask_activity: 'answer_activity',
  tell_need: 'comment_need',
  smalltalk: 'smalltalk_reply',
};
const TOPIC = {
  ask_activity: 'activity',
  answer_activity: 'activity',
  tell_need: 'need',
  comment_need: 'need',
  smalltalk: 'place',
  smalltalk_reply: 'place',
};
// What the NPC is doing, for „Ich bin {activity}.“
const DOING = {
  drink: 'auf dem Weg zum Brunnen',
  eat: 'beim Essen',
  sleep: 'eigentlich am Schlafen',
  work: 'bei der Feldarbeit',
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
  const raw = {
    drink: Math.trunc((thirst * thirst) / NEED_MAX),
    eat: Math.trunc((hunger * hunger) / NEED_MAX),
    sleep: fatigue > 2500 ? Math.trunc((fatigue * fatigue) / NEED_MAX) : 0,
    work: person.skills.farming && ctx.fields.length ? 1500 + p.patience * 20 : 0,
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
    case 'field': {
      const f = ctx.fields[rng.int(ctx.fields.length)];
      return { x: f.x + rng.int(f.w), y: f.y + rng.int(f.h) };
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
function talkCandidates(person, state, ctx) {
  if (!ctx.nearby) return [];
  return ctx
    .nearby(state.x, state.y, TALK_RANGE)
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

// Goal "talk": choose a partner weighted by proximity, walk to a neighbouring tile
function startTalk(person, state, ctx) {
  const list = talkCandidates(person, state, ctx);
  const weights = list.map((o) => Math.max(1, TALK_RANGE * TALK_RANGE + 1 - dist2(o, state)));
  let r = ctx.rng.int(weights.reduce((a, b) => a + b, 0));
  let i = 0;
  while (r >= weights[i]) r -= weights[i++];
  const partner = list[i];
  const g = {
    action: 'talk',
    partner: partner.id,
    partnerName: partner.name,
    role: 'start',
    tx: partner.x,
    ty: partner.y,
    path: [],
    rest: 0,
    phase: 'walk',
    started: ctx.tick,
    until: 0,
    volume: 2,
    turn: 0,
    rounds: 1 + ctx.rng.int(person.personality.sociability >= 50 ? 3 : 2),
    topics: [],
    expect: false,
    respond: null,
    respondAt: 0,
    last: null,
    waitUntil: 0,
    retries: 0,
  };
  state.goal = g;
  if (!approach(state, ctx, partner)) {
    log(state, ctx.tick, `Finde keinen Weg zu ${partner.name}.`);
    state.goal = null;
    state.wait = 8;
    return;
  }
  log(state, ctx.tick, `Möchte mit ${partner.name} reden.`);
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
  const path = findPath(ctx.isFree, state.x, state.y, target.x, target.y);
  if (!path) {
    log(state, ctx.tick, `Finde keinen Weg (${ACTIONS[action].label}), warte kurz.`);
    state.wait = 8;
    return;
  }
  if (state.inside) {
    state.inside = false;
    log(state, ctx.tick, 'Gehe aus dem Haus.');
  }
  state.goal = {
    action,
    tx: target.x,
    ty: target.y,
    path,
    rest: 0,
    phase: 'walk',
    started: ctx.tick,
    until: 0,
  };
}

// Duration and effect per action once the NPC has arrived
function arrive(person, state, ctx) {
  const g = state.goal;
  g.phase = 'act';
  const { rng } = ctx;
  switch (g.action) {
    case 'drink':
      log(state, ctx.tick, `Am Brunnen. Durst ${pct(state.needs.thirst)}.`);
      break;
    case 'eat':
      state.inside = true;
      log(state, ctx.tick, `Zu Hause, esse. Hunger ${pct(state.needs.hunger)}.`);
      break;
    case 'sleep':
      state.inside = true;
      log(state, ctx.tick, `Zu Hause, lege mich schlafen. Müdigkeit ${pct(state.needs.fatigue)}.`);
      break;
    case 'work':
      g.until = ctx.tick + 80 + rng.int(81);
      log(state, ctx.tick, 'Auf dem Feld, beginne zu arbeiten.');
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
    case 'eat':
      n.hunger = clamp(n.hunger - 150);
      return n.hunger <= 300;
    case 'sleep':
      n.fatigue = clamp(n.fatigue - 40);
      return n.fatigue <= 100;
    default:
      return ctx.tick >= g.until;
  }
}

function finish(state, ctx) {
  const g = state.goal;
  const n = state.needs;
  const texts = {
    drink: `Getrunken, Durst ${pct(n.thirst)}.`,
    eat: `Satt, Hunger ${pct(n.hunger)}.`,
    sleep: `Ausgeschlafen, Müdigkeit ${pct(n.fatigue)}.`,
    work: 'Feldarbeit beendet.',
    leave: `Hier ist es ruhiger (Lärm ${pct(state.noise)}).`,
  };
  if (texts[g.action]) log(state, ctx.tick, texts[g.action]);
  state.goal = null;
}

const mood = (state) =>
  NEEDS.reduce((a, k) => a + state.needs[k], 0) / NEEDS.length >= 6000 ? 'bad' : 'good';

// Largest physical need (for „Ich hab Durst“)
function topNeed(state) {
  return BODY.reduce((a, k) => (state.needs[k] > state.needs[a] ? k : a), BODY[0]);
}

function placeText(state, ctx) {
  const v = ctx.village;
  if (dist2(v, state) <= 25) return 'am Brunnen';
  const onField = ctx.fields.some(
    (f) => state.x >= f.x - 1 && state.x <= f.x + f.w && state.y >= f.y - 1 && state.y <= f.y + f.h,
  );
  return onField ? 'auf dem Feld' : `hier in ${v.name}`;
}

// Emit a speech act as an event into the world (delivered at the end of the tick)
function speak(person, state, ctx, act, target, volume) {
  const need = topNeed(state);
  const g = state.goal;
  const vars = {
    name: person.name,
    target: target ? ctx.nameOf(target) : '',
    need: NEED_LABEL[need],
    needKey: need,
    activity: DOING[g?.prev] || 'einfach so unterwegs',
    place: placeText(state, ctx),
    village: ctx.village.name,
    mood: mood(state),
  };
  const text = say(act, vars, ctx.rng, person);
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
    topic: TOPIC[act] || null,
  });
  state.said = ctx.tick;
  state.needs.social = clamp(state.needs.social - 600);
  const loud = volume >= 3 ? ' (laut)' : volume <= 1 ? ' (leise)' : '';
  log(state, ctx.tick, target ? `Sage zu ${vars.target}${loud}: „${text}“` : `Rufe: „${text}“`);
}

function schedule(g, act, ctx) {
  g.respond = act;
  g.respondAt = ctx.tick + 2 + ctx.rng.int(3);
}

// Next sentence of the initiator: topic or farewell
function nextTopic(state, ctx) {
  const g = state.goal;
  if (g.turn >= g.rounds) return 'farewell';
  g.turn++;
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
    if (h.understood) {
      log(state, ctx.tick, `Höre ${h.name}: „${h.text}“`);
      if (h.target === person.id) state.needs.social = clamp(state.needs.social - 300);
    } else {
      log(state, ctx.tick, `Höre ${h.name} nur undeutlich (Lärm ${pct(state.noise)}).`);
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
      log(state, ctx.tick, `Jemand mahnt zur Ruhe – Gespräch mit ${g.partnerName} beendet.`);
      state.goal = null;
    }
    return;
  }
  if (h.target !== person.id) return;
  if (talking && g.partner === h.speaker) {
    converse(state, ctx, h);
    return;
  }
  if (h.act !== 'greet') return; // leftover of an earlier conversation
  if (talking) {
    log(state, ctx.tick, `${h.name} spricht mich an, bin aber beschäftigt.`);
    return;
  }
  const urgent = BODY.find((k) => state.needs[k] >= URGENT);
  if (urgent) {
    const why = `${NEED_LABEL[urgent]} ${pct(state.needs[urgent])}`;
    log(state, ctx.tick, `${h.name} spricht mich an, keine Zeit (${why}).`);
    return;
  }
  if (g)
    log(state, ctx.tick, `${ACTIONS[g.action].label} unterbrochen: ${h.name} spricht mich an.`);
  state.wait = 0;
  state.goal = {
    action: 'reply',
    partner: h.speaker,
    partnerName: h.name,
    role: 'answer',
    tx: state.x,
    ty: state.y,
    path: [],
    rest: 0,
    phase: 'act',
    started: ctx.tick,
    until: 0,
    prev: g?.action ?? null,
    volume: 2,
    turn: 0,
    rounds: 0,
    topics: [],
    expect: false,
    respond: null,
    respondAt: 0,
    last: null,
    waitUntil: ctx.tick + ANSWER_WAIT,
    retries: 0,
  };
  schedule(state.goal, h.understood ? 'greet_back' : 'ask_repeat', ctx);
}

// Sentence of my own conversation partner to me
function converse(state, ctx, h) {
  const g = state.goal;
  if (!h.understood) {
    schedule(g, 'ask_repeat', ctx);
    g.waitUntil = ctx.tick + ANSWER_WAIT;
    return;
  }
  if (h.act === 'ask_repeat') {
    if (!g.last) return;
    g.volume = Math.min(3, g.volume + 1);
    log(state, ctx.tick, `${g.partnerName} versteht mich nicht – rede lauter.`);
    schedule(g, g.last, ctx);
    return;
  }
  if (h.act === 'farewell') {
    schedule(g, 'farewell', ctx);
    return;
  }
  if (g.role === 'start' && h.act === 'greet') {
    // Mutual greeting: whoever has already greeted and has the smaller id leads
    if (!g.last || h.speaker < state.id) {
      g.action = 'reply';
      g.role = 'answer';
      g.phase = 'act';
      g.path = [];
      g.prev = null;
      g.expect = false;
      g.waitUntil = ctx.tick + ANSWER_WAIT;
      if (!g.last) schedule(g, 'greet_back', ctx);
      return;
    }
  }
  if (g.role === 'start') {
    if (!g.expect) return;
    g.expect = false;
    schedule(g, nextTopic(state, ctx), ctx);
    return;
  }
  const answer = RESPONSE[h.act];
  if (answer) schedule(g, answer, ctx);
  g.waitUntil = ctx.tick + ANSWER_WAIT;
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
    log(state, ctx.tick, `${g.partnerName} ist weg – Gespräch beendet.`);
    state.goal = null;
    return;
  }
  if (g.respond) {
    if (ctx.tick < g.respondAt || ctx.tick - state.said < SAY_GAP) return;
    const act = g.respond;
    g.respond = null;
    speak(person, state, ctx, act, g.partner, g.volume);
    if (act !== 'ask_repeat') g.last = act;
    if (act === 'farewell') {
      log(state, ctx.tick, `Gespräch mit ${g.partnerName} beendet.`);
      state.goal = null;
      return;
    }
    if (g.role === 'start') g.expect = true;
    g.waitUntil = ctx.tick + (g.role === 'start' ? REPLY_TIMEOUT : ANSWER_WAIT);
    return;
  }
  if (ctx.tick > g.waitUntil) {
    log(state, ctx.tick, `${g.partnerName} antwortet nicht.`);
    state.goal = null;
  }
}

// Initiator on the way to the partner
function talkWalkStep(person, state, ctx) {
  const g = state.goal;
  const peer = ctx.peer(g.partner);
  if (peer?.talkingWith && peer.talkingWith !== person.id) {
    log(state, ctx.tick, `${g.partnerName} ist beschäftigt.`);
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
    log(state, ctx.tick, `Erreiche ${g.partnerName} nicht, gebe auf.`);
    state.goal = null;
    return;
  }
  if (g.path.length) {
    walk(state, ctx);
    return;
  }
  // End of the path, the partner has moved on: try again
  if (!peer || g.retries >= 3 || !approach(state, ctx, peer)) {
    log(state, ctx.tick, `${g.partnerName} ist weitergegangen, gebe auf.`);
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

// One simulation tick for an NPC. ctx: tick, rng, isFree, canEnter, village, home, fields,
// talkiness, emit(event), peer(id), nearby(x, y, r), nameOf(id)
export function step(person, state, ctx) {
  const n = state.needs;
  const g = state.goal;
  const asleep = g?.action === 'sleep' && g.phase === 'act';
  const working = g?.action === 'work' && g.phase === 'act';
  const r = person.rates;
  const p = person.personality;
  n.thirst = clamp(
    n.thirst + (asleep ? r.thirst >> 1 : working ? r.thirst + (r.thirst >> 1) : r.thirst),
  );
  n.hunger = clamp(
    n.hunger + (asleep ? r.hunger >> 1 : working ? r.hunger + (r.hunger >> 1) : r.hunger),
  );
  if (!asleep) n.fatigue = clamp(n.fatigue + (working ? r.fatigue * 2 : r.fatigue));
  if (!asleep) n.social = clamp(n.social + 2 + Math.trunc(p.sociability / 20));
  // Need for quiet rises with noise above the tolerance, otherwise falls (faster inside a house)
  const tolerance = (20 + (p.patience >> 1)) * 100;
  if (state.noise > tolerance) n.quiet = clamp(n.quiet + ((state.noise - tolerance) >> 2));
  else n.quiet = clamp(n.quiet - (state.inside ? 80 : 30));

  perceive(person, state, ctx);
  if (state.wait > 0) {
    state.wait--;
    return;
  }
  // An urgent need interrupts minor goals (after the minimum duration)
  const cur = state.goal;
  if (cur && (cur.action === 'work' || cur.action === 'wander' || cur.action === 'rest')) {
    const urgent = [...BODY, 'quiet'].find((k) => n[k] >= URGENT);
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
    walk(state, ctx);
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
