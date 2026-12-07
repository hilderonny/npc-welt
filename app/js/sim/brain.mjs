// Verhalten eines NPC je Schritt: Bedürfnisse steigen, Utility-Bewertung mit gewichtetem Zufall
// wählt ein Ziel (mit Mindestdauer), das Ziel wird ausgeführt (hingehen, handeln). Nur Ganzzahlen.
// Sprechen (Stufe 4): Gehörtes kommt als state.heard aus events.mjs, Gesagtes geht über ctx.emit.
import { findPath } from './path.mjs';
import { isqrt } from './events.mjs';
import { say } from './speech.mjs';

export const NEED_MAX = 10000;
export const NEEDS = ['thirst', 'hunger', 'fatigue', 'social', 'quiet'];
const BODY = ['thirst', 'hunger', 'fatigue'];
const LOG_MAX = 200;
export const WALK_TICKS = 2; // Schritte je Kachel (bei 4 Schritten/s → 2 Kacheln/s)
const MIN_GOAL_TICKS = 20; // vorher wird ein Ziel nicht abgebrochen
const URGENT = 8500; // ab hier darf ein dringendes Bedürfnis unterbrechen
const TALK_RANGE = 12; // Partner für ein Gespräch in diesem Umkreis (Kacheln)
const TALK_KEEP = 3; // wer weiter weg ist, beendet das Gespräch
const TALK_WALK_MAX = 120; // so lange höchstens zum Partner gehen
const REPLY_TIMEOUT = 12; // so lange wartet der Initiator auf eine Antwort
const ANSWER_WAIT = 20; // so lange wartet der Antwortende auf den nächsten Satz
const SAY_GAP = 6; // mindestens so viele Schritte zwischen zwei eigenen Sprechakten
const HUSH_GAP = 20; // höchstens alle so viele Schritte zur Ruhe mahnen
const CONVERSATION = new Set(['talk', 'reply']);

export const ACTIONS = {
  drink: { label: 'Trinken', place: 'well' },
  eat: { label: 'Essen', place: 'home' },
  sleep: { label: 'Schlafen', place: 'home' },
  work: { label: 'Feldarbeit', place: 'field' },
  wander: { label: 'Umhergehen', place: 'village' },
  rest: { label: 'Ausruhen', place: 'here' },
  // Stufe 4: Sprechen
  talk: { label: 'Unterhalten', place: 'partner' },
  reply: { label: 'Antworten', place: 'here' },
  leave: { label: 'Weggehen', place: 'away' },
  hush: { label: 'Zur Ruhe mahnen', place: 'here' },
};

// Antwort des Angesprochenen je Sprechakt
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
// Was der NPC gerade tut, für „Ich bin {activity}.“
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

// Anfangszustand (veränderlich, kommt in den Spielstand)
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
    noise: 0, // Lärm 0..10000, geglättet (events.mjs)
    noiseAt: null, // Lärmschwerpunkt [x, y]
    heard: [], // Gehörtes aus dem letzten Schritt, wird im nächsten verarbeitet
    said: -100, // Schritt des letzten eigenen Sprechakts
    hushed: -100, // Schritt der letzten Mahnung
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

// Bewertung aller möglichen Handlungen (0..10000, mal Lerngewicht/1000)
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
    reply: 0, // nur als Reaktion auf eine Anrede (perceive)
    leave: state.noiseAt ? Math.trunc((sq(quiet) * (100 - p.patience)) / 100) : 0,
    hush: ctx.tick - state.hushed >= HUSH_GAP ? Math.trunc((sq(quiet) * p.courage) / 100) : 0,
  };
  const out = {};
  for (const [a, v] of Object.entries(raw)) out[a] = Math.trunc((v * state.weights[a]) / 1000);
  return out;
}

// Gewichteter Zufall unter den guten Kandidaten (mindestens 60 % des besten Werts)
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

// Zielort für eine Handlung
function targetFor(action, person, state, ctx) {
  const { rng } = ctx;
  switch (ACTIONS[action].place) {
    case 'well': {
      // Ring um den 3×3-Brunnen (Abstand 2 von der Mitte)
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

// Punkt 10–15 Kacheln vom Lärmschwerpunkt weg (frei begehbar)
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

// Mögliche Gesprächspartner: live, wach, nicht im Gespräch, gleicher Ort (draußen oder selbes Haus)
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

// Ziel „Unterhalten“: Partner nach Nähe gewichtet wählen, zur Nachbarkachel gehen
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

// Weg zu einer freien Nachbarkachel des Partners; false = unerreichbar
function approach(state, ctx, peer) {
  const g = state.goal;
  if (dist2(peer, state) <= 4) {
    g.path = [];
    return true;
  }
  // lieber seitlich daneben (Blasen über den Köpfen überdecken sich dann nicht)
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

// Dauer und Wirkung je Handlung, sobald der NPC am Ziel ist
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

// Ein Handlungsschritt; true = Ziel erledigt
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

// Größtes körperliches Bedürfnis (für „Ich hab Durst“)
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

// Sprechakt als Ereignis in die Welt geben (Zustellung am Ende des Schritts)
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

// Nächster Satz des Initiators: Thema oder Abschied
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

// Gehörtes aus dem letzten Schritt verarbeiten (wahrnehmen → reagieren)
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
  if (h.act !== 'greet') return; // Rest eines früheren Gesprächs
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

// Satz des eigenen Gesprächspartners an mich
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
    // Gegenseitiges Ansprechen: wer schon gegrüßt hat und die kleinere Id hat, führt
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

// Laufendes Gespräch (Phase „act“): sprechen, wenn dran, sonst warten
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

// Initiator auf dem Weg zum Partner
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
  // Ende des Wegs, Partner ist weitergegangen: neu ansetzen
  if (!peer || g.retries >= 3 || !approach(state, ctx, peer)) {
    log(state, ctx.tick, `${g.partnerName} ist weitergegangen, gebe auf.`);
    state.goal = null;
    return;
  }
  g.retries++;
}

// Eine Kachel weiter (Laufgeschwindigkeit: eine Kachel je WALK_TICKS Schritte)
function walk(state, ctx) {
  const g = state.goal;
  if (g.rest > 0) {
    g.rest--;
    return;
  }
  const [nx, ny] = g.path[0];
  if (!ctx.canEnter(nx, ny)) return; // Rand des Live-Bereichs: warten
  g.path.shift();
  state.x = nx;
  state.y = ny;
  g.rest = WALK_TICKS - 1;
}

// Ein Simulationsschritt für einen NPC. ctx: tick, rng, isFree, canEnter, village, home, fields,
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
  // Ruhebedarf steigt mit Lärm über der Toleranz, sonst sinkt er (im Haus schneller)
  const tolerance = (20 + (p.patience >> 1)) * 100;
  if (state.noise > tolerance) n.quiet = clamp(n.quiet + ((state.noise - tolerance) >> 2));
  else n.quiet = clamp(n.quiet - (state.inside ? 80 : 30));

  perceive(person, state, ctx);
  if (state.wait > 0) {
    state.wait--;
    return;
  }
  // Dringendes Bedürfnis unterbricht Nebensächliches (nach Mindestdauer)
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
