// Spielstand: Export/Import als *.npcwelt.json. Enthält alles, um auf einem anderen Gerät exakt
// an derselben Stelle weiterzumachen (Startwert, Simulationsschritt, Zufallszustände, Kamera, NPCs).
export const FORMAT = 'npc-welt-save';
export const SAVE_VERSION = 1;

// Migrationen: MIGRATIONS[n] hebt einen Spielstand von Version n auf n + 1
export const MIGRATIONS = {};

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
  delete data.exportedAt;
  return data;
}
