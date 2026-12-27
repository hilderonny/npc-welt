// World map: one tile = one chunk.
import { blades, grass } from './ground.mjs';

const mount = (p, x0, y0, h) => {
  for (let j = 0; j < h; j++) {
    const w = j * 0.78 + 1,
      rg = [0, 1, 0, -1, -1, 0, 1, 2, 1, 0, 1, 2, 2, 1, 0, 1, 2, 3, 2, 1][j % 20];
    for (let i = -Math.ceil(w); i <= w; i++) {
      if (Math.abs(i) > w) continue;
      const l = i < rg,
        sn = j < h * 0.32 + (i & 1 ? 2 : 0);
      const e = Math.abs(i) > w - 1;
      p(
        x0 + i,
        y0 + j,
        e
          ? 'k'
          : sn
            ? l
              ? 'w4'
              : 'b3'
            : l
              ? (i * 3 + j * 2) % 7 === 0
                ? 's3'
                : 's2'
              : (i * 3 + j * 2 + 40) % 7 === 0
                ? 's0'
                : 's1',
      );
    }
  }
};
export function mapTiles(def) {
  def('m_grass0', 1, 1, (p) => {
    grass(p);
    blades(p, 4, 5);
    blades(p, 11, 11);
  });
  def('m_grass1', 1, 1, (p) => {
    grass(p);
    for (const [x, y] of [
      [2, 7],
      [9, 2],
    ]) {
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < 6; i++)
          if ((i - 2.5) ** 2 + (j - 2.5) ** 2 < 8)
            p(x + i, y + j, i + j < 4 ? 'g4' : i + j < 7 ? 'g3' : 'g1');
      p(x + 2, y + 6, 't0');
      p(x + 3, y + 6, 't0');
    }
  });
  for (const e of ['', 'e'])
    def('m_forest' + e, 1, 1, (p) => {
      if (!e) p.r(0, 0, 16, 16, 'f0');
      for (const [a, b] of e
        ? [
            [4, 1],
            [12, 1],
            [4, 8],
            [12, 8],
          ]
        : [
            [4, 1],
            [12, 1],
            [0, 9],
            [8, 9],
            [16, 9],
          ]) {
        for (let j = 0; j < 9; j++) {
          const w = 1 + j * 0.45;
          for (let i = -4; i < 4; i++)
            if (Math.abs(i + 0.5) < w)
              p(
                a + i,
                b + j - 1,
                j > 7 ? (e ? null : 'f0') : i < -1 || j < 2 ? 'f3' : i < 1 ? 'f2' : 'f1',
              );
        }
      }
    });
  for (const e of ['', 'e'])
    def('m_forest1' + e, 1, 1, (p) => {
      if (!e) p.r(0, 0, 16, 16, 'f0');
      for (const [a, b] of e
        ? [
            [4, 4],
            [12, 4],
            [4, 11],
            [12, 11],
          ]
        : [
            [4, 4],
            [12, 4],
            [0, 12],
            [8, 12],
            [16, 12],
          ])
        for (let y = -4; y < 4; y++)
          for (let x = -4; x < 4; x++) {
            const d = (x + 0.5) ** 2 + (y + 0.5) ** 2;
            if (d < 15) p(a + x, b + y, x + y < -3 ? 'f3' : x + y < 1 ? 'f2' : 'f1');
          }
    });
  def('m_mountain', 2, 2, (p) => {
    mount(p, 16, 6, 17);
    mount(p, 10, 15, 12);
    mount(p, 23, 18, 10);
  });
  def('m_village', 2, 2, (p) => {
    const h = (x, y, r) => {
      p.r(x, y + 6, 10, 7, 'k');
      p.r(x + 1, y + 6, 8, 6, 'p2');
      p.r(x + 1, y + 6, 8, 1, 'p1');
      p.r(x + 4, y + 8, 3, 4, 't1');
      for (let j = 0; j < 7; j++)
        for (let i = -j; i <= j + 1; i++)
          p(x + 4 + i, y + j, i === -j || i === j + 1 || j === 6 ? 'k' : i < 1 ? r + '3' : r + '2');
    };
    h(2, 3, 'r');
    h(17, 1, 'b');
    h(9, 14, 'o');
  });
}
