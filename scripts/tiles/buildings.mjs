// Houses (roof, wall, door, window, dormer, chimney), well and signpost.
import { water } from './ground.mjs';
import { outline } from './sheet.mjs';

const RF = { red: 'r', blue: 'b', gold: 'o', plum: 'v' };
const WL = { beige: ['p1', 'p2', 'p3'], grey: ['s1', 's2', 's3'], wood: ['t1', 't2', 't3'] };
export function buildingTiles(def) {
  for (const [n, q0] of Object.entries(RF)) {
    const K = (i) => q0 + i;
    for (const row of ['t', 'm', 'b'])
      for (const col of ['l', 'c', 'r'])
        def(`roof_${n}_${row}${col}`, 1, 1, (p) => {
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < 16; x++) {
              const s = ((y >> 3) % 2) * 4,
                a = (x + s) & 7,
                b = y & 7;
              let c =
                b === 7
                  ? 0
                  : b === 6
                    ? a === 0 || a === 7
                      ? 0
                      : 1
                    : a === 7
                      ? 0
                      : b === 0
                        ? 1
                        : a < 3 && b < 4
                          ? 3
                          : 2;
              if (row === 'b') c = c === 3 ? 2 : c;
              if (col === 'r' && x > 8 && c === 3) c = 2;
              let k = K(c);
              if (row === 't') {
                if (y < 2) k = null;
                else if (y === 2) k = 'k';
                else if (y < 6) k = x % 8 === 7 ? K(0) : y === 3 ? K(3) : y === 5 ? K(1) : K(2);
                else if (y === 6) k = K(0);
              }
              if (row === 'b') {
                if (y === 13) k = K(0);
                if (y === 14) k = 'k';
                if (y === 15) k = K(0);
              }
              if (k && col === 'l') {
                if (x === 0) k = 'k';
                else if (x < 4) k = x === 1 ? 't3' : x === 2 ? 't2' : 't0';
              }
              if (k && col === 'r') {
                if (x === 15) k = 'k';
                else if (x > 11) k = x === 12 ? 't0' : x === 13 ? 't2' : 't1';
              }
              if (k) p(x, y, k);
            }
        });
    def(`dormer_${n}`, 2, 2, (p) => {
      for (let y = 0; y < 30; y++)
        for (let x = 0; x < 32; x++) {
          const u = Math.abs(x - 15.5),
            ry = u * 0.8 + 3;
          if (y >= ry && y < ry + 5 && u < 15)
            p(x, y, y < ry + 1 ? 'k' : y < ry + 2 ? K(3) : y < ry + 4 ? K(2) : K(0));
          else if (y >= ry + 5 && u < 11 && y < 28) p(x, y, u > 9.5 ? 't1' : 'p2');
        }
      for (let x = 5; x < 27; x++) {
        p(x, 27, 't1');
        p(x, 28, 'k');
      }
      for (let y = 13; y < 27; y++) {
        p(4, y + 1, 'k');
        p(27, y + 1, 'k');
      }
      p.r(11, 15, 10, 10, 't0');
      p.r(12, 16, 8, 8, 'y2');
      p.r(12, 16, 3, 3, 'y3');
      p.r(17, 21, 3, 3, 'y1');
      p.r(15, 16, 2, 8, 't1');
      p.r(12, 19, 8, 1, 't1');
    });
  }
  for (const [n, w] of Object.entries(WL)) {
    const base = (p, row, col) => {
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          let c;
          if (n === 'wood')
            c =
              (y & 7) === 7
                ? 't0'
                : (y & 7) === 0
                  ? w[2]
                  : (x * 5 + (y >> 3) * 7) % 16 === 0
                    ? w[0]
                    : w[1];
          else
            c =
              (x * 7 + y * 3) % 29 === 0
                ? w[0]
                : (x * 5 + y * 11) % 31 === 0
                  ? w[2]
                  : n === 'grey'
                    ? w[2]
                    : w[1];
          if (row === 0) {
            if (y < 3) c = n === 'wood' ? 't0' : w[0];
            if (y === 0) c = 'k';
          } else {
            if (y === 9) c = 's0';
            if (y > 9) {
              const a = (x + (y > 12 ? 4 : 0)) & 7;
              c = a === 7 || y === 12 ? 's0' : a === 0 || y === 10 || y === 13 ? 's3' : 's2';
            }
            if (y === 15) c = 'k';
          }
          if (n !== 'wood' && row === 0 && (y === 12 || y === 13 || y === 14))
            c = y === 12 ? 't3' : y === 13 ? 't2' : 't0';
          p(x, y, c);
        }
      const post = (x) => {
        for (let y = 1; y < (row ? 9 : 16); y++) {
          p(x, y, 't3');
          p(x + 1, y, 't2');
          p(x + 2, y, 't2');
          p(x + 3, y, 't0');
        }
      };
      if (col === 'l') {
        post(1);
        for (let y = 0; y < 16; y++) {
          p(0, y, 'k');
        }
      }
      if (col === 'r') {
        post(11);
        for (let y = 0; y < 16; y++) p(15, y, 'k');
      }
    };
    for (const row of [0, 1])
      for (const col of ['l', 'c', 'r'])
        def(`wall_${n}_${row}${col}`, 1, 1, (p) => base(p, row, col));
  }
  def('window', 1, 1, (p) => {
    p.r(1, 1, 14, 13, 'k');
    p.r(2, 2, 12, 10, 't3');
    p.r(3, 3, 10, 8, 't0');
    p.r(4, 3, 8, 8, 'y2');
    p.r(4, 3, 3, 3, 'y3');
    p.r(9, 8, 3, 3, 'y1');
    p.r(7, 3, 2, 8, 't2');
    p.r(4, 6, 8, 1, 't2');
    p.r(1, 11, 14, 3, 't1');
    p.r(1, 11, 14, 1, 't3');
    for (const [x, c] of [
      [2, 'm1'],
      [5, 'y2'],
      [8, 'm1'],
      [11, 's4'],
    ]) {
      p.r(x, 9, 2, 2, c);
      p(x + 1, 10, 'g1');
      p(x + 2, 10, 'g3');
    }
    p.r(1, 14, 14, 1, 'k');
  });
  def('door', 1, 2, (p) => {
    for (let y = 4; y < 32; y++)
      for (let x = 0; x < 16; x++) {
        const u = Math.abs(x - 7.5);
        const arch = y < 11 && u * u * 1.0 + (y - 11.5) ** 2 > 58;
        if (arch) continue;
        const in2 = y < 12 ? u * u + (y - 12) ** 2 < 34 : u < 6;
        const e = y < 11 ? u * u + (y - 11.5) ** 2 > 46 : u > 7;
        p(
          x,
          y,
          e
            ? 'k'
            : in2
              ? x % 4 === 3
                ? 't0'
                : x % 4 === 0
                  ? 't3'
                  : 't2'
              : ((x + y) >> 1) % 3 === 0
                ? 's1'
                : 's3',
        );
      }
    p.r(2, 16, 12, 1, 's0');
    p.r(2, 25, 12, 1, 's0');
    p(11, 21, 'y2');
    p(11, 22, 'y1');
    p.r(1, 29, 14, 2, 's3');
    p.r(1, 31, 14, 1, 'k');
    p.r(1, 30, 14, 1, 's2');
  });
  def('chimney', 1, 2, (p) => {
    p.r(3, 4, 10, 26, 'k');
    p.r(4, 8, 8, 21, 's1');
    for (let y = 8; y < 29; y++)
      for (let x = 4; x < 12; x++) {
        const a = (x + ((y >> 2) & 1) * 3) % 6;
        p(x, y, y % 4 === 3 || a === 5 ? 's0' : x < 6 ? 's3' : x < 10 ? 's2' : 's1');
      }
    p.r(2, 3, 12, 5, 'k');
    p.r(3, 4, 10, 3, 's3');
    p.r(3, 4, 10, 1, 's4');
    p.r(5, 3, 6, 1, 's0');
  });
  // Only the water row differs between the frames: 9 fixed tiles, 3 × 4 water tiles
  def('well', 3, 4, paintWell, 4);
  def('sign', 1, 2, (p) => {
    p.r(6, 18, 4, 13, 't2');
    p.r(6, 18, 1, 13, 't3');
    p.r(9, 18, 1, 13, 't0');
    p.r(1, 9, 14, 10, 't2');
    p.r(1, 9, 14, 1, 't3');
    p.r(1, 18, 14, 1, 't0');
    p.r(3, 12, 10, 1, 't0');
    p.r(3, 15, 7, 1, 't0');
    outline(p);
  });
}
function paintWell(p, f) {
  const cx = 23.5,
    cy = 42;
  for (let y = 26; y < 64; y++)
    for (let x = 0; x < 48; x++) {
      const u = (x - cx) / 22,
        d = u * u + ((y - cy) / 11) ** 2,
        dl = u * u + ((y - cy - 9) / 11) ** 2;
      if (!(d <= 1 || (dl <= 1 && y > cy) || (Math.abs(u) <= 1 && y >= cy && y < cy + 9))) continue;
      const inn = ((x - cx) / 17) ** 2 + ((y - cy + 0.5) / 7.5) ** 2;
      if (inn <= 1) {
        p(x, y, y < cy - 4 ? 'w0' : water(x, y, f) === 'w1' ? 'w1' : water(x, y, f));
      } else if (d <= 1) {
        const a = Math.floor((Math.atan2((y - cy) / 11, u) / 6.2832 + 1) * 20 * 4);
        p(x, y, inn < 1.16 ? 's0' : a % 4 === 0 ? 's1' : y < cy ? 's3' : 's4');
      } else {
        const yy = y - cy - 11 * Math.sqrt(Math.max(0, 1 - u * u));
        const r = Math.floor(yy / 4.5);
        const a = (x + r * 5 + 40) % 10;
        p(
          x,
          y,
          yy < 1
            ? 's0'
            : Math.floor(yy) % 5 === 4 || a === 0
              ? 's0'
              : u < -0.4
                ? 's3'
                : u < 0.45
                  ? 's2'
                  : 's1',
        );
      }
    }
  for (const x of [3, 41]) {
    p.r(x, 14, 4, 30, 't2');
    p.r(x, 14, 1, 30, 't3');
    p.r(x + 3, 14, 1, 30, 't0');
    p.r(x - 1, 14, 1, 30, 'k');
    p.r(x + 4, 14, 1, 30, 'k');
  }
  p.r(7, 22, 34, 1, 'k');
  p.r(7, 23, 34, 2, 't2');
  p.r(7, 25, 34, 1, 'k');
  for (let y = 26; y < 34; y++) p(23, y, y % 2 ? 'd4' : 'd2');
  p.r(19, 33, 10, 8, 'k');
  p.r(20, 34, 8, 6, 't2');
  p.r(20, 34, 2, 6, 't3');
  p.r(20, 36, 8, 1, 's1');
  for (let y = 1; y < 19; y++) {
    const w = 17 + Math.min(y, 12) * 0.55;
    for (let x = 0; x < 48; x++) {
      const u = Math.abs(x - cx);
      if (u > w) continue;
      const a = (x + ((y >> 2) & 1) * 4) & 7,
        b = (y - 1) & 3;
      let c =
        y === 1 || y === 18 || u > w - 1
          ? 'k'
          : y < 4
            ? 'r3'
            : b === 3
              ? 'r0'
              : a === 7
                ? 'r0'
                : a < 3 && b < 2
                  ? 'r3'
                  : x > 34
                    ? 'r1'
                    : 'r2';
      p(x, y, c);
    }
  }
  outline(p);
}
