// Trees, small stones and the plants people eat.
import { art, outline } from './sheet.mjs';

const TP = {
  oak: ['f0', 'g1', 'g3', 'g4'],
  autumn: ['u0', 'u1', 'u2', 'u3'],
  round: ['f0', 'f1', 'f2', 'f3'],
  pine: ['f0', 'f1', 'f2', 'f3'],
  pine_dark: ['e0', 'e1', 'e2', 'e3'],
};
const trunk = (p, x, y, h) => {
  for (let j = 0; j < h; j++) {
    const w = j > h - 4 ? j - h + 4 : 0;
    for (let i = -w; i < 8 + w; i++)
      p(x + i, y + j, i <= -w || i >= 7 + w ? 'k' : i < 2 ? 't3' : i < 5 ? 't2' : 't1');
  }
  p.r(x - 2, y + h, 12, 1, 'k');
};
const crown = (p, r, berries) => {
  // leaf clusters, light from top left
  const cl = [
    [16, 31, 8],
    [8, 27, 7],
    [24, 27, 7],
    [5, 19, 6],
    [27, 19, 6],
    [16, 23, 10],
    [9, 12, 7],
    [23, 12, 7],
    [16, 8, 7],
    [13, 15, 8],
  ];
  const inn = (x, y) => cl.some(([a, b, c]) => (x - a + 0.5) ** 2 + (y - b + 0.5) ** 2 < c * c);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 32; x++) if (inn(x, y)) p(x, y, r[1]);
  const lobes = [
    [8, 29, 4],
    [16, 33, 5],
    [24, 29, 4],
    [4, 20, 4],
    [28, 20, 4],
    [12, 24, 5],
    [21, 25, 5],
    [9, 17, 5],
    [17, 18, 5],
    [25, 14, 4],
    [7, 11, 4],
    [15, 10, 5],
    [22, 8, 4],
    [12, 5, 4],
  ];
  lobes.sort((a, b) => b[1] - a[1]);
  for (const [a, b, c] of lobes) {
    for (let y = -c - 1; y <= c + 1; y++)
      for (let x = -c - 1; x <= c + 1; x++) {
        const d = x * x + y * y * 1.25;
        if (!inn(a + x, b + y)) continue;
        if (d <= c * c) {
          const l = -x * 0.7 - y;
          const dark = a + b * 1.3 > 46;
          let k = l > c * 0.55 ? (dark ? 2 : 3) : l > -c * 0.35 ? 2 : 1;
          if (dark && l < c * 0.1) k = 1;
          if (k === 3 && (x + y) % 3 === 0) k = 2;
          p(a + x, b + y, r[k]);
        } else if (d <= (c + 1.1) ** 2 && y > 0) p(a + x, b + y, r[0]);
      }
  }
  if (berries)
    for (const [x, y] of [
      [9, 16],
      [20, 12],
      [14, 26],
      [24, 23],
      [6, 24],
      [16, 6],
    ]) {
      p.r(x, y, 2, 2, 'm1');
      p(x, y, 'm2');
      p(x, y + 2, r[0]);
      p(x + 1, y + 2, r[0]);
    }
  outline(p);
};
export function natureTiles(def) {
  const tdef = (n, fn) => def('tree_' + n, 2, 3, fn);
  tdef('oak', (p) => {
    trunk(p, 12, 36, 10);
    crown(p, TP.oak);
  });
  tdef('round', (p) => {
    trunk(p, 12, 36, 10);
    crown(p, TP.round, true);
  });
  tdef('autumn', (p) => {
    trunk(p, 12, 36, 10);
    crown(p, TP.autumn);
  });
  for (const n of ['pine', 'pine_dark'])
    tdef(n, (p) => {
      const r = TP[n];
      trunk(p, 12, 38, 8);
      for (let t = 3; t >= 0; t--) {
        const y0 = 1 + t * 9,
          h = 16,
          wm = 6 + t * 3;
        for (let j = 0; j < h; j++) {
          const w = Math.min(wm, 1 + (j * wm) / (h - 3));
          for (let i = -Math.ceil(w); i < Math.ceil(w); i++) {
            const z = (i + 40 + t * 2) % 5;
            const cut =
              (j > h - 4 && (z === 0 || (z === 4 && j > h - 3))) || (j === h - 1 && z !== 2);
            if (cut) continue;
            const u = i / w;
            let k = u < -0.25 ? 3 : u < 0.35 ? 2 : 1;
            if ((i + j * 2 + 60) % 7 < 2) k = Math.max(1, k - 1);
            if (j > h - 5 && (z === 1 || z === 4)) k = Math.max(0, k - 1);
            if (j < 4 && t) k = Math.min(k, 1);
            p(16 + i, y0 + j, r[k]);
          }
        }
      }
      outline(p);
    });
  def('pebble', 1, 1, (p) => {
    for (let y = 4; y < 14; y++)
      for (let x = 2; x < 14; x++)
        if (((x - 7.5) / 6) ** 2 + ((y - 9) / 5) ** 2 <= 1)
          p(x, y, x + y < 13 ? 's4' : x + y < 18 ? 's3' : y > 11 ? 's1' : 's2');
    outline(p, 's0');
  });
  foodTiles(def);
}

// Plants of plans/M13-food.md: crops in three stages, bushes in one shape, herbs
function foodTiles(def) {
  for (const n of ['crop_a', 'crop_b'])
    def(`${n}_bare`, 1, 1, (p) => {
      for (const [x, y] of n === 'crop_a'
        ? [
            [2, 9],
            [10, 11],
          ]
        : [[6, 9]]) {
        p.r(x, y + 1, 5, 2, 't0');
        p.r(x + 1, y, 3, 1, 't2');
        p.r(x + 1, y + 1, 2, 1, 't3');
      }
    });
  // Grain: blades, later ears that sway
  def('crop_a_sprout', 1, 1, (p) => {
    for (const x of [1, 5, 9, 13])
      art(
        p,
        ['..l', 'l.g', 'gdg', '.d.', '.d.'],
        { l: 'g4', g: 'g3', d: 'g1' },
        x - 1,
        8 + (x % 3),
      );
  });
  def(
    'crop_a_ripe',
    1,
    2,
    (p, f) => {
      for (const [x, h] of [
        [1, 20],
        [5, 23],
        [9, 21],
        [13, 22],
      ]) {
        for (let j = 0; j < h - 8; j++) {
          p(x, 31 - j - 1, j < 5 ? 'g0' : 'o1');
          p(x + 1, 31 - j - 1, j < 5 ? 'g1' : 'o2');
        }
        for (let j = 0; j < 8; j++) {
          const s = f && j < 5 ? 1 : 0;
          p(x - 1 + s, 32 - h + j, j % 2 ? 'y1' : 'o1');
          p(x + s, 32 - h + j, 'y2');
          p(x + 1 + s, 32 - h + j, j % 3 ? 'y2' : 'y3');
          p(x + 2 + s, 32 - h + j, j % 2 ? 'o1' : 'y1');
        }
      }
    },
    2,
  );
  // Pumpkins between leaves that sway
  const leaf = ['.lgg.', 'lggdg', 'ggdgd', '.gdd.'];
  const greens = { l: 'g4', g: 'g3', d: 'g1' };
  def('crop_b_sprout', 1, 1, (p) => {
    art(p, ['ll...ll', 'lgd.dgg', '.ggdgd.', '..ddd..', '...d...'], greens, 4, 8);
    outline(p, 'g0');
  });
  def(
    'crop_b_ripe',
    1,
    2,
    (p, f) => {
      art(p, leaf, greens, 0 + f, 15);
      art(p, leaf, greens, 10 - f, 16);
      for (let y = 0; y < 10; y++)
        for (let x = 0; x < 12; x++) {
          const d = ((x - 5.5) / 6) ** 2 + ((y - 4.5) / 5) ** 2;
          if (d > 1) continue;
          const rib = x === 3 || x === 8;
          p(x + 2, y + 20, rib ? 'u1' : x < 3 && y < 5 ? 'u3' : x > 8 || y > 7 ? 'u1' : 'u2');
        }
      p.r(7, 18, 2, 3, 'g1');
      p(8, 17, 'g1');
      outline(p);
    },
    2,
  );
  // Bushes: the same shape with red, blue or no berries
  for (const [n, c, c2] of [['red', 'm1', 'm2'], ['blue', 'b1', 'b3'], ['empty']])
    def(`bush_${n}`, 1, 1, (p) => {
      const lobes = [
        [4, 10, 4],
        [11, 10, 4],
        [8, 6, 5],
        [8, 11, 4],
      ];
      for (const [a, b, r] of lobes)
        for (let y = -r; y < r; y++)
          for (let x = -r; x < r; x++) {
            const d = (x + 0.5) ** 2 + (y + 0.5) ** 2;
            if (d < r * r) p(a + x, b + y, x + y < -r * 0.7 ? 'f3' : x + y < r * 0.5 ? 'f2' : 'f1');
          }
      if (c)
        for (const [x, y] of [
          [4, 5],
          [9, 3],
          [11, 8],
          [6, 9],
          [2, 10],
          [9, 12],
        ]) {
          p.r(x, y, 2, 2, c);
          p(x, y, c2);
        }
      outline(p);
    });
  for (const [n, c, c2] of [
    ['violet', 'v2', 'v3'],
    ['white', 's3', 's4'],
  ])
    def(`herb_${n}`, 1, 1, (p) => {
      art(p, ['l..d..l', 'gl.d.lg', '.gddgg.', '..ddd..'], greens, 4, 10);
      for (const [x, y] of [
        [3, 6],
        [6, 3],
        [10, 6],
      ]) {
        p.r(x + 1, y, 1, 3, c2);
        p.r(x, y + 1, 3, 1, c2);
        p(x + 1, y + 1, 'y2');
        p(x + 2, y + 2, c);
        p(x + 1, y + 3, 'g1');
      }
    });
}
