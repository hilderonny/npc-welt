// What grows by itself: trees per biome, sparse wild food plants. Pure functions of seed + tile, so
// that villages can ask for them before a chunk exists.
import { hash32 } from '../core/rng.mjs';
import { biomeAt } from './biome.mjs';
import { GROUND, OBJECTS } from './tiles.mjs';

const G = Object.fromEntries(GROUND.map((n, i) => [n, i]));
const O = Object.fromEntries(OBJECTS.map((n, i) => [n, i]));

export const BUSHES = [O.bush_red, O.bush_blue];
export const HERBS = [O.herb_violet, O.herb_white];

// density: trees per 100 tiles; plants: bushes and herbs per 1000 tiles
const BIOME_TILES = {
  ocean: { ground: G.water, trees: [], density: 0, plants: 0 },
  beach: { ground: G.sand, trees: [], density: 0, plants: 0 },
  meadow: {
    ground: G.grass,
    trees: [O.tree_oak, O.tree_round, O.tree_autumn],
    density: 3,
    plants: 4,
  },
  forest: {
    ground: G.grass,
    trees: [O.tree_pine, O.tree_pine_dark, O.tree_oak],
    density: 40,
    plants: 4,
  },
  desert: { ground: G.sand, trees: [], density: 0, plants: 0 },
  mountains: { ground: G.stone, trees: [O.tree_pine_dark], density: 2, plants: 0 },
};

function treeOn(tiles, seed, x, y) {
  if (!tiles.density) return 0;
  const roll = hash32(hash32(seed, 303), x, y);
  return roll % 100 < tiles.density ? tiles.trees[(roll >>> 8) % tiles.trees.length] : 0;
}

export const treeAt = (seed, x, y) => treeOn(BIOME_TILES[biomeAt(seed, x, y)], seed, x, y);

// Ground and object of a tile without villages: { ground, object, wild }, wild = food plant
export function natureAt(seed, x, y) {
  const tiles = BIOME_TILES[biomeAt(seed, x, y)];
  const { ground } = tiles;
  const tree = treeOn(tiles, seed, x, y);
  if (tree) return { ground, object: tree, wild: false };
  const roll = hash32(hash32(seed, 304), x, y);
  if (roll % 1000 >= tiles.plants) return { ground, object: 0, wild: false };
  const kinds = (roll >>> 12) % 2 ? BUSHES : HERBS;
  return { ground, object: kinds[(roll >>> 16) % 2], wild: true };
}
