// Tile ids of the world. Order = ids in chunks and saves: append only.
export const CHUNK_SIZE = 64;

// Placeholder in village grids: "leave the tile unchanged"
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
  // M1: villages
  ...ROOF_STYLES.flatMap((s) => parts(`roof_${s}`, GRID9)),
  ...WALL_STYLES.flatMap((s) => parts(`wall_${s}`, WALL_PARTS)),
  ...parts('well', GRID9),
  'crop_a',
  'crop_b',
  'sign',
  // M13: wild food
  'bush_red',
  'bush_blue',
  'herb_violet',
  'herb_white',
];

// Walkable objects (everything else blocks, water too)
const WALKABLE_OBJECTS = new Set([null, 'crop_a', 'crop_b', 'herb_violet', 'herb_white']);

export function isWalkable(tile) {
  return tile.ground !== 'water' && WALKABLE_OBJECTS.has(tile.object);
}
