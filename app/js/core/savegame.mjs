// Save: export/import as *.npcwelt.json. Contains everything needed to continue at exactly the
// same point on another device (seed, simulation tick, random states, camera, NPCs).
export const FORMAT = 'npc-welt-save';
export const SAVE_VERSION = 5;

// Migrations: MIGRATIONS[n] lifts a save from version n to n + 1
export const MIGRATIONS = {
  // v1 had no NPCs yet (the list was always empty)
  1: (data) => ({ ...data, npcs: [] }),
  // v3 (M4): sociability, need for quiet, noise, heard speech, new actions
  2: (data) => ({
    ...data,
    npcs: data.npcs.map((n) => ({
      ...n,
      needs: { ...n.needs, social: 0, quiet: 0 },
      weights: { talk: 1000, reply: 1000, leave: 1000, hush: 1000, ...n.weights },
      noise: 0,
      noiseAt: null,
      heard: [],
      said: -100,
      hushed: -100,
    })),
  }),
  // v4 (M5a): memory; null = the simulation fills it, because only it knows the household
  3: (data) => ({
    ...data,
    npcs: Array.isArray(data.npcs)
      ? data.npcs.map((n) => ({
          ...n,
          memory: null,
          heard: Array.isArray(n?.heard)
            ? n.heard.map((h) => ({ ...h, intro: false, called: null }))
            : [],
        }))
      : data.npcs,
  }),
  // v5 (M13): food in the world; field work is gone, eating works differently
  4: (data) => ({
    ...data,
    food: [],
    npcs: Array.isArray(data.npcs)
      ? data.npcs.map((n) => ({
          ...n,
          weights: withoutWork(n?.weights),
          goal: ['work', 'eat'].includes(n?.goal?.action) ? null : n?.goal,
          heard: Array.isArray(n?.heard) ? n.heard.map((h) => ({ ...h, place: null })) : [],
          asked: -200,
          skip: [],
        }))
      : data.npcs,
  }),
};

function withoutWork(weights) {
  const next = { search: 1000, ...weights };
  delete next.work;
  return next;
}

export function createSave({
  seed,
  tick = 0,
  camera = { x: 0, y: 0, level: 0 },
  rng = {},
  npcs = [],
  food = [],
}) {
  const head = { format: FORMAT, version: SAVE_VERSION, seed: seed >>> 0 };
  return { ...head, tick, camera, rng, npcs, food };
}

// exportedAt: ISO time from the caller (no clock in here), information only
export function serializeSave(save, exportedAt = null) {
  return JSON.stringify({ ...save, exportedAt });
}

function fail(msg) {
  throw new Error(`Ungültiger Spielstand: ${msg}`);
}

const isInt = (v) => Number.isInteger(v);
const NEED_KEYS = ['thirst', 'hunger', 'fatigue', 'social', 'quiet'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isName = (v) => v === null || typeof v === 'string';
const isLook = (v) =>
  isObject(v) &&
  Object.values(v).every((c) => Array.isArray(c) && c.length === 2 && c.every(isInt));
// Own experience or { look, name } of whoever told it
const isFrom = (v) => v === 'self' || (isObject(v) && isLook(v.look) && isName(v.name));
const isKnown = (e) =>
  isObject(e) &&
  typeof e.place === 'string' &&
  isInt(e.seen) &&
  isInt(e.strength) &&
  isFrom(e.from);

function validMemory(m) {
  if (m === null) return true;
  if (!isObject(m) || ![m.short, m.persons, m.places].every(Array.isArray)) return false;
  return (
    m.short.every(
      (e) =>
        isObject(e) &&
        [e.t, e.w, e.n].every(isInt) &&
        [e.kind, e.place].every((v) => typeof v === 'string') &&
        (e.look === null || isLook(e.look)) &&
        isName(e.name) &&
        (e.kind === 'told' ? isFrom(e.from) && e.from !== 'self' : true),
    ) &&
    m.persons.every(
      (p) => isKnown(p) && isLook(p.look) && isName(p.name) && typeof p.household === 'boolean',
    ) &&
    m.places.every(isKnown)
  );
}

const isSkip = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && isInt(v[1]);
const isHarvested = (v) => Array.isArray(v) && v.length === 3 && v.every(isInt) && v[2] > 0;

function checkNpc(n, i) {
  const where = `NPC ${i + 1}`;
  if (!n || typeof n.id !== 'string' || !/^npc:-?\d+:-?\d+:\d+$/.test(n.id)) fail(`${where}: Id`);
  if (!isInt(n.x) || !isInt(n.y) || typeof n.inside !== 'boolean') fail(`${where}: Ort`);
  if (!n.needs || !NEED_KEYS.every((k) => isInt(n.needs[k]))) fail(`${where}: Bedürfnisse`);
  if (!isInt(n.noise) || !Array.isArray(n.heard) || !isInt(n.said) || !isInt(n.hushed))
    fail(`${where}: Sprechen`);
  if (n.noiseAt !== null && !(Array.isArray(n.noiseAt) && n.noiseAt.every(isInt)))
    fail(`${where}: Lärm`);
  if (!Array.isArray(n.rng) || n.rng.length !== 4 || !n.rng.every(isInt)) fail(`${where}: Zufall`);
  if (!Array.isArray(n.log) || typeof n.weights !== 'object' || !isInt(n.wait))
    fail(`${where}: Daten`);
  if (n.goal !== null && (typeof n.goal !== 'object' || !Array.isArray(n.goal.path)))
    fail(`${where}: Ziel`);
  if (!isInt(n.asked) || !Array.isArray(n.skip) || !n.skip.every(isSkip)) fail(`${where}: Essen`);
  if (!validMemory(n.memory)) fail(`${where}: Gedächtnis`);
}

// Fill M4 fields that are missing or null with start values (saves that a faulty version stored
// as 3 without migrating them)
function repairNpc(n) {
  if (!n || typeof n !== 'object') return;
  if (n.needs && typeof n.needs === 'object')
    for (const k of ['social', 'quiet']) if (!isInt(n.needs[k])) n.needs[k] = 0;
  if (n.weights && typeof n.weights === 'object')
    for (const k of ['talk', 'reply', 'leave', 'hush'])
      if (!isInt(n.weights[k])) n.weights[k] = 1000;
  if (!isInt(n.noise)) n.noise = 0;
  if (n.noiseAt === undefined) n.noiseAt = null;
  if (!Array.isArray(n.heard)) n.heard = [];
  if (!isInt(n.said)) n.said = -100;
  if (!isInt(n.hushed)) n.hushed = -100;
}

// Strict check; older versions are migrated, newer ones rejected
export function parseSave(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    fail('keine JSON-Datei');
  }
  if (!data || data.format !== FORMAT) fail('falsches Dateiformat');
  if (!Number.isInteger(data.version) || data.version < 1) fail('Version fehlt');
  if (data.version > SAVE_VERSION) fail(`Version ${data.version} ist neuer als dieses Spiel`);
  for (let v = data.version; v < SAVE_VERSION; v++)
    data = { ...MIGRATIONS[v](data), version: v + 1 };
  if (!Number.isInteger(data.seed) || data.seed < 0) fail('Startwert fehlt');
  if (!Number.isInteger(data.tick) || data.tick < 0) fail('Simulationsschritt fehlt');
  const c = data.camera;
  if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isInteger(c.level)) {
    fail('Kamera fehlt');
  }
  if (typeof data.rng !== 'object' || !Array.isArray(data.npcs)) fail('Simulationsdaten fehlen');
  if (!Array.isArray(data.food) || !data.food.every(isHarvested)) fail('Pflanzen');
  data.npcs.forEach(repairNpc);
  data.npcs.forEach(checkNpc);
  delete data.exportedAt;
  return data;
}
