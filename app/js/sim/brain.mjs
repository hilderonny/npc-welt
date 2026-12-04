// Verhalten eines NPC je Schritt: Bedürfnisse steigen, Utility-Bewertung mit gewichtetem Zufall
// wählt ein Ziel (mit Mindestdauer), das Ziel wird ausgeführt (hingehen, handeln). Nur Ganzzahlen.
import { findPath } from './path.mjs';

export const NEED_MAX = 10000;
export const NEEDS = ['thirst', 'hunger', 'fatigue'];
const LOG_MAX = 200;
export const WALK_TICKS = 2; // Schritte je Kachel (bei 4 Schritten/s → 2 Kacheln/s)
const MIN_GOAL_TICKS = 20; // vorher wird ein Ziel nicht abgebrochen
const URGENT = 8500; // ab hier darf ein dringendes Bedürfnis unterbrechen

export const ACTIONS = {
  drink: { label: 'Trinken', place: 'well' },
  eat: { label: 'Essen', place: 'home' },
  sleep: { label: 'Schlafen', place: 'home' },
  work: { label: 'Feldarbeit', place: 'field' },
  wander: { label: 'Umhergehen', place: 'village' },
  rest: { label: 'Ausruhen', place: 'here' },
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
    },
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
  const { thirst, hunger, fatigue } = state.needs;
  const p = person.personality;
  const raw = {
    drink: Math.trunc((thirst * thirst) / NEED_MAX),
    eat: Math.trunc((hunger * hunger) / NEED_MAX),
    sleep: fatigue > 2500 ? Math.trunc((fatigue * fatigue) / NEED_MAX) : 0,
    work: person.skills.farming && ctx.fields.length ? 1500 + p.patience * 20 : 0,
    wander: 600 + p.curiosity * 15,
    rest: 900,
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
    default:
      return { x: state.x, y: state.y };
  }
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
    default:
      g.until = ctx.tick + 20 + rng.int(21);
  }
}

// Ein Handlungsschritt; true = Ziel erledigt
function act(state, ctx) {
  const g = state.goal;
  const n = state.needs;
  switch (g.action) {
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
  };
  if (texts[g.action]) log(state, ctx.tick, texts[g.action]);
  state.goal = null;
}

// Ein Simulationsschritt für einen NPC. ctx: tick, rng, isFree, canEnter, village, home, fields
export function step(person, state, ctx) {
  const n = state.needs;
  const g = state.goal;
  const asleep = g?.action === 'sleep' && g.phase === 'act';
  const working = g?.action === 'work' && g.phase === 'act';
  const r = person.rates;
  n.thirst = clamp(
    n.thirst + (asleep ? r.thirst >> 1 : working ? r.thirst + (r.thirst >> 1) : r.thirst),
  );
  n.hunger = clamp(
    n.hunger + (asleep ? r.hunger >> 1 : working ? r.hunger + (r.hunger >> 1) : r.hunger),
  );
  if (!asleep) n.fatigue = clamp(n.fatigue + (working ? r.fatigue * 2 : r.fatigue));

  if (state.wait > 0) {
    state.wait--;
    return;
  }
  // Dringendes Bedürfnis unterbricht Nebensächliches (nach Mindestdauer)
  if (g && (g.action === 'work' || g.action === 'wander' || g.action === 'rest')) {
    const urgent = NEEDS.find((k) => n[k] >= URGENT);
    if (urgent && ctx.tick - g.started >= MIN_GOAL_TICKS) {
      log(
        state,
        ctx.tick,
        `${ACTIONS[g.action].label} abgebrochen: ${NEED_LABEL[urgent]} ${pct(n[urgent])}.`,
      );
      state.goal = null;
    }
  }
  if (!state.goal) {
    startGoal(person, state, ctx);
    return;
  }
  const goal = state.goal;
  if (goal.phase === 'walk') {
    if (!goal.path.length) {
      arrive(person, state, ctx);
      return;
    }
    if (goal.rest > 0) {
      goal.rest--; // Laufgeschwindigkeit: eine Kachel je WALK_TICKS Schritte
      return;
    }
    const [nx, ny] = goal.path[0];
    if (!ctx.canEnter(nx, ny)) return; // Rand des Live-Bereichs: warten
    goal.path.shift();
    state.x = nx;
    state.y = ny;
    goal.rest = WALK_TICKS - 1;
    return;
  }
  if (act(state, ctx)) finish(state, ctx);
}

export const NEED_LABEL = { thirst: 'Durst', hunger: 'Hunger', fatigue: 'Müdigkeit' };
