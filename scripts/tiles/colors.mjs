// Colour of every ground and object id in the chunk overview, where a tile is one dot. Houses are
// drawn there in the colour of their roof (roof_<colour>).
import { OBJECTS } from '../../app/js/world/tiles.mjs';
import { C } from './palette.mjs';

const EXACT = {
  water: 'w1',
  grass: 'g2',
  dirt: 'd3',
  stone: 's2',
  sand: 'a2',
  cobble: 's3',
  tree_oak: 'g1',
  tree_autumn: 'u2',
  tree_round: 'f1',
  tree_pine: 'f2',
  tree_pine_dark: 'e1',
  crop_a: 'y1',
  crop_b: 'u1',
  sign: 't1',
  bush_red: 'm1',
  bush_blue: 'b1',
  herb_violet: 'v2',
  herb_white: 's3',
  roof_red: 'r2',
  roof_blue: 'b2',
  roof_gold: 'o2',
  roof_plum: 'v2',
};
const BY_PREFIX = {
  roof_brown: 'r2',
  roof_beige: 'o2',
  wall_beige: 'p2',
  wall_grey: 's2',
  wall_wood: 't2',
  well: 'r1',
};

export function overviewColors() {
  const names = { ...EXACT };
  for (const id of OBJECTS) {
    if (!id || names[id]) continue;
    const prefix = Object.keys(BY_PREFIX).find((p) => id.startsWith(`${p}_`));
    if (!prefix) throw new Error(`no colour for ${id}`);
    names[id] = BY_PREFIX[prefix];
  }
  return Object.fromEntries(Object.entries(names).map(([id, c]) => [id, C[c]]));
}
