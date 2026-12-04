// Kachel-Ids der Welt. Reihenfolge = Ids in Chunks und Spielständen: nur hinten anfügen.
export const CHUNK_SIZE = 64;

// Platzhalter in Dorfrastern: „Kachel nicht verändern“
export const KEEP = 255;

export const GROUND = ['water', 'grass', 'dirt', 'stone', 'sand', 'cobble'];

const parts = (prefix, names) => names.map((n) => `${prefix}_${n}`);
const GRID9 = ['nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se'];
export const ROOF_STYLES = ['brown', 'beige'];
export const WALL_STYLES = ['beige', 'grey', 'wood'];
export const WALL_PARTS = ['w', 'c', 'e', 'door', 'window'];

export const OBJECTS = [
  null,
  'tree_oak',
  'tree_autumn',
  'tree_round',
  'tree_pine',
  'tree_pine_dark',
  // Stufe 1: Dörfer
  ...ROOF_STYLES.flatMap((s) => parts(`roof_${s}`, GRID9)),
  ...WALL_STYLES.flatMap((s) => parts(`wall_${s}`, WALL_PARTS)),
  ...parts('well', GRID9),
  'crop_a',
  'crop_b',
  'sign',
];

// Begehbare Gegenstände (alles andere blockiert, Wasser auch)
const WALKABLE_OBJECTS = new Set([null, 'crop_a', 'crop_b']);

export function isWalkable(tile) {
  return tile.ground !== 'water' && WALKABLE_OBJECTS.has(tile.object);
}
