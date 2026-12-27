// Transition tiles: a tile is put together from four 8×8 quarters, each chosen by the neighbours
// it touches. Pure logic, no DOM.

// Quarters in drawing order: top left, top right, bottom left, bottom right
export const QUARTERS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];

// Which case shows the quarter: does the same ground go on horizontally, vertically, diagonally?
export function quarterCase(h, v, d) {
  if (h && v) return d ? 'full' : 'inner';
  if (h) return 'hor';
  return v ? 'ver' : 'outer';
}

// Layer { tile } (whole tile) or { tile, cases } (four quarters `${tile}_${case}`);
// same(dx, dy) tells whether the neighbour has the same ground
export function autoLayer(tile, same) {
  const cases = QUARTERS.map(([qx, qy]) => {
    const dx = qx ? 1 : -1;
    const dy = qy ? 1 : -1;
    return quarterCase(same(dx, 0), same(0, dy), same(dx, dy));
  });
  return cases.every((c) => c === 'full') ? { tile: `${tile}_full` } : { tile, cases };
}

// Drops everything below a layer that covers the whole tile (over: whole tile with gaps)
export function visibleLayers(layers) {
  const top = layers.findLastIndex((l) => !l.cases && !l.over);
  return layers.slice(Math.max(0, top));
}
