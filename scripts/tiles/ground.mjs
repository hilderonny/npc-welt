// Grounds: grass variants, flowers, transition tiles, fields.
import { art, hypot } from './sheet.mjs';

export const grass = (p) => p.r(0, 0, 16, 16, 'g2');
const tuft = (p, x, y) => art(p, ['l...l', '.l.l.', '.dld.', '..d..'], { l: 'g4', d: 'g1' }, x, y);
export const blades = (p, x, y) => art(p, ['l.l', '.d.'], { l: 'g3', d: 'g1' }, x, y);

// Water surface, also inside the well
export const water = (x, y, f) => {
  const a = (x + (y >= 8 ? 6 : 0) + f) & 7;
  const yy = y & 7;
  return yy === 2 && (a === 2 || a === 3)
    ? 'w3'
    : yy === 3 && (a === 0 || a === 1 || a === 4 || a === 5)
      ? 'w2'
      : yy === 6 && a < 2 && x > 8
        ? 'w2'
        : 'w1';
};
export const sand = (x, y) =>
  (x + 2 * y) % 16 < 4 && y % 8 === 3
    ? 'a1'
    : (x + 2 * y) % 16 > 3 && (x + 2 * y) % 16 < 7 && y % 8 === 2
      ? 'a3'
      : 'a2';

export function groundTiles(def) {
  def('grass0', 1, 1, (p) => {
    grass(p);
    blades(p, 3, 4);
    blades(p, 11, 12);
  });
  def('grass1', 1, 1, (p) => {
    grass(p);
    tuft(p, 2, 3);
    blades(p, 11, 9);
  });
  def('grass2', 1, 1, (p) => {
    grass(p);
    tuft(p, 9, 8);
    blades(p, 2, 12);
    blades(p, 5, 2);
  });
  def('grass3', 1, 1, (p) => {
    grass(p);
    p.r(2, 5, 12, 7, 'g1');
    p.r(3, 4, 9, 1, 'g1');
    p.r(4, 12, 8, 1, 'g1');
    tuft(p, 3, 5);
    tuft(p, 8, 7);
  });
  for (const [n, c, c2] of [
    ['r', 'm1', 'm2'],
    ['y', 'y1', 'y2'],
    ['w', 's2', 's4'],
  ])
    def(
      `flower_${n}`,
      1,
      1,
      (p, f) => {
        grass(p);
        for (const [x, y] of [
          [2, 2 + f],
          [9, 8 - f],
        ])
          art(
            p,
            ['.ll..', 'lcwl.', 'lwcl.', '.ll..', '..g.g', '.ggg.'],
            { l: c2, w: 'y3', c, g: 'g0' },
            x,
            y,
          );
      },
      2,
    );
  const JAG = [0, 1, 1, 0, 0, 1, 2, 1];
  // Transition tiles: one tile per case of quarterCase (app/js/render/autotile.mjs). The renderer
  // takes 8×8 quarters from them. edge() gives '' = transparent, null = inside, else a colour.
  const auto = (name, inside, edge, frames = 1) => {
    for (const cs of ['full', 'outer', 'hor', 'ver', 'inner'])
      def(
        `${name}_${cs}`,
        1,
        1,
        (p, f) => {
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < 16; x++) {
              const dx = Math.min(x, 15 - x),
                dy = Math.min(y, 15 - y);
              let d = 99,
                j = 0;

              if (cs === 'outer') {
                d = dx < 7 && dy < 7 ? 7 - hypot(6.5 - dx, 6.5 - dy) : Math.min(dx, dy);
                j = dx < 7 && dy < 7 ? 0 : dx < dy ? JAG[y & 7] : JAG[x & 7];
              } else if (cs === 'hor') {
                d = dy;
                j = JAG[x & 7];
              } else if (cs === 'ver') {
                d = dx;
                j = JAG[y & 7];
              } else if (cs === 'inner') {
                d = hypot(dx, dy) - 0.6;
                j = 0;
              }
              const e = edge(Math.floor(d), j, y < 8, x < 8, cs, x, y, f);
              if (e !== '') p(x, y, e || inside(x, y, f));
            }
        },
        frames,
      );
  };
  const PEB = [
    [3, 4],
    [11, 2],
    [7, 11],
    [14, 9],
  ];
  const dirt = (x, y) => {
    for (const [a, b] of PEB) {
      if ((x === a && y === b) || (x === a + 1 && y === b)) return 'd4';
      if ((x === a || x === a + 1) && y === b + 1) return 'd1';
    }
    return (x * 5 + y * 3) % 16 === 0 || (x * 3 + y * 7 + 5) % 23 === 0 ? 'd2' : 'd3';
  };
  // rim: colours of the edge towards grass or, brown, towards sand
  const dirtEdge = (rim) => (d, j, top) =>
    d < 1 + j
      ? ''
      : d === 1 + j
        ? top
          ? rim[0]
          : rim[1]
        : top && d <= 3 + j
          ? d === 2 + j
            ? 'd0'
            : 'd1'
          : d === 2 + j
            ? 'd1'
            : null;
  auto('dirt', dirt, dirtEdge(['g0', 'g1']));
  auto('dirt_sand', dirt, dirtEdge(['t1', 'd1']));
  auto('sand', sand, (d, j, top) =>
    d < j ? '' : d === j ? 'g1' : d === 1 + j ? 'a1' : d === 2 + j && !top ? 'a3' : null,
  );
  const cob = (x, y) => {
    const ST = [
      '0000000.11111111',
      '0000000.11111111',
      '0000000.11111111',
      '0000000.11111111',
      '0000000.11111111',
      '........11111111',
      '2222.333........',
      '2222.333.4444444',
      '2222.333.4444444',
      '2222.333.4444444',
      '2222.....4444444',
      '2222.5555.444444',
      '2222.5555.......',
      '2222.5555.666666',
      '2222.5555.666666',
      '.........' + '.666666',
    ];
    const at = (a, b) => ST[(b + 16) & 15][(a + 16) & 15];
    const s = at(x, y);
    if (s === '.') return 's1';
    const u = at(x, y - 1) !== s,
      l = at(x - 1, y) !== s,
      dn = at(x, y + 1) !== s,
      r = at(x + 1, y) !== s;
    if ((u && l) || (dn && r) || (u && r) || (dn && l)) return 's1';
    if (u || l) return 's4';
    if (dn || r) return 's2';
    return '036'.includes(s) ? 's3' : s === '4' ? 'p2' : 's3';
  };
  auto('cobble', cob, (d, j, top, left, cs, x, y) => {
    if (cs === 'inner') return d < 1 ? 's1' : null;
    const al =
      cs === 'ver' ? y : cs === 'hor' ? x : Math.min(x, 15 - x) < Math.min(y, 15 - y) ? y : x;
    if (d < 0) return '';
    if (d < 1) return 's0';
    if (d < 4) return al % 8 === 7 ? 's0' : d === 1 ? 's4' : d === 2 ? 's3' : 's2';
    if (d === 4) return 's0';
    return null;
  });
  auto(
    'water',
    water,
    (d, j, top, l, cs, x, y, f) => {
      const o = f === 1 || f === 2 ? 1 : 0;
      return d < 1 + j
        ? ''
        : d <= 1 + j + o
          ? 'w4'
          : d <= 2 + j + o
            ? 'w3'
            : d <= 4 + j + o
              ? 'w2'
              : null;
    },
    4,
  );
  def('field', 1, 1, (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        p(x, y, y % 8 === 0 ? 't0' : y % 8 < 3 ? 't2' : y % 8 < 6 ? 't1' : 't0');
        if ((x * 7 + y * 5) % 19 === 0 && y % 8 < 6) p(x, y, 'd1');
      }
  });
  // Mountains: flat rock with cracks, walkable, so no cliffs
  const CRACKS = [
    '................',
    '...a............',
    '...aa...........',
    '....la..........',
    '.....l.......l..',
    '............ll..',
    '................',
    '................',
    '..........a.....',
    '..........aa....',
    '.l.........la...',
    'll..........l...',
    '................',
    '................',
    '......l.........',
    '................',
  ];
  const rock = (x, y) => ({ a: 's1', l: 's3' })[CRACKS[y][x]] || 's2';
  auto('stone', rock, (d, j, top) =>
    d < j ? '' : d === j ? 's0' : d <= 2 + j ? (top ? 's4' : 's1') : null,
  );
}
