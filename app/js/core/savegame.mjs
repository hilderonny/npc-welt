// Spielstand: Export/Import als *.npcwelt.json. Enthält alles, um auf einem anderen Gerät exakt
// an derselben Stelle weiterzumachen (Startwert, Simulationsschritt, Zufallszustände, Kamera, NPCs).
export const FORMAT = 'npc-welt-save';
export const SAVE_VERSION = 3;

// Migrationen: MIGRATIONS[n] hebt einen Spielstand von Version n auf n + 1
export const MIGRATIONS = {
  // v1 kannte noch keine NPCs (Liste war immer leer)
  1: (data) => ({ ...data, npcs: [] }),
  // v3 (Stufe 4): Geselligkeit, Ruhebedarf, Lärm, Gehörtes, neue Handlungen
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
};

export function createSave({
  seed,
  tick = 0,
  camera = { x: 0, y: 0, level: 0 },
  rng = {},
  npcs = [],
}) {
  return { format: FORMAT, version: SAVE_VERSION, seed: seed >>> 0, tick, camera, rng, npcs };
}

export function serializeSave(save) {
  return JSON.stringify({ ...save, exportedAt: new Date().toISOString() });
}

function fail(msg) {
  throw new Error(`Ungültiger Spielstand: ${msg}`);
}

const isInt = (v) => Number.isInteger(v);
const NEED_KEYS = ['thirst', 'hunger', 'fatigue', 'social', 'quiet'];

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
}

// Strenge Prüfung; ältere Versionen werden migriert, neuere abgelehnt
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
  data.npcs.forEach(checkNpc);
  delete data.exportedAt;
  return data;
}
