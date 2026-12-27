// Shadows, smoke and the ring around the followed figure.
import { hypot } from './sheet.mjs';

export function effectTiles(def) {
  def('shadow_tree', 2, 1, (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 32; x++)
        if (((x - 16) / 15.5) ** 2 + ((y - 8) / 6) ** 2 < 1) p(x, y, 'h0');
  });
  def('shadow_fig', 1, 1, (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        if (((x - 7.5) / 6.6) ** 2 + ((y - 12) / 2.8) ** 2 < 1) p(x, y, 'h1');
  });
  def('shadow_side', 1, 1, (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) p(x, y, 'h0');
  });
  def('shadow_side_t', 1, 1, (p) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (y > x + 4) p(x, y, 'h0');
  });
  def('shadow_under', 1, 1, (p) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) p(x, y, 'h0');
  });
  def(
    'smoke',
    1,
    1,
    (p, i) => {
      const r = [3, 4.5, 6][i];
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const d = hypot(x - 7.5, y - 7.5);
          if (d < r) p(x, y, x + y < 13 ? 's4' : d > r - 1.2 ? 's2' : 's3');
        }
    },
    3,
  );
  def('ring', 2, 1, (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 32; x++) {
        const d = hypot((x - 15.5) / 10.5, (y - 9) / 5);
        if (d < 1.1 && d > 0.98) p(x, y, 'k');
        else if (d <= 0.98 && d > 0.8) p(x, y, 's4');
      }
  });
}
