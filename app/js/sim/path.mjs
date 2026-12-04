// Wegfindung A* auf Kacheln (4 Richtungen) in einem begrenzten Fenster um Start und Ziel.
// Deterministisch: feste Nachbarreihenfolge, Gleichstand nach Einfügereihenfolge.

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

// isFree(x, y) → begehbar. Ergebnis: Schritte [[x, y], …] ohne Start, oder null
export function findPath(isFree, sx, sy, gx, gy, { margin = 16, maxNodes = 8000 } = {}) {
  if (sx === gx && sy === gy) return [];
  if (!isFree(gx, gy)) return null;
  const x0 = Math.min(sx, gx) - margin;
  const y0 = Math.min(sy, gy) - margin;
  const w = Math.abs(gx - sx) + 2 * margin + 1;
  const h = Math.abs(gy - sy) + 2 * margin + 1;
  if (w * h > 250000) return null;
  const cost = new Int32Array(w * h).fill(-1);
  const prev = new Int32Array(w * h).fill(-1);
  const free = new Int8Array(w * h).fill(-1);
  const heap = new MinHeap();
  const start = (sy - y0) * w + (sx - x0);
  const goal = (gy - y0) * w + (gx - x0);
  cost[start] = 0;
  heap.push(Math.abs(gx - sx) + Math.abs(gy - sy), start);
  for (let n = 0; heap.size && n < maxNodes; n++) {
    const cur = heap.pop();
    if (cur === goal) break;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (free[ni] < 0) free[ni] = isFree(x0 + nx, y0 + ny) ? 1 : 0;
      if (!free[ni]) continue;
      const c = cost[cur] + 1;
      if (cost[ni] >= 0 && cost[ni] <= c) continue;
      cost[ni] = c;
      prev[ni] = cur;
      heap.push(c + Math.abs(gx - x0 - nx) + Math.abs(gy - y0 - ny), ni);
    }
  }
  if (cost[goal] < 0) return null;
  const steps = [];
  for (let p = goal; p !== start; p = prev[p]) steps.push([x0 + (p % w), y0 + Math.floor(p / w)]);
  return steps.reverse();
}

// Binärer Heap nach (Priorität, Einfügereihenfolge)
class MinHeap {
  constructor() {
    this.items = [];
    this.seq = 0;
  }

  get size() {
    return this.items.length;
  }

  less(a, b) {
    return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  }

  push(priority, value) {
    const items = this.items;
    items.push([priority, this.seq++, value]);
    for (let i = items.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (!this.less(items[i], items[p])) break;
      [items[i], items[p]] = [items[p], items[i]];
      i = p;
    }
  }

  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      items[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && this.less(items[l], items[m])) m = l;
        if (r < items.length && this.less(items[r], items[m])) m = r;
        if (m === i) break;
        [items[i], items[m]] = [items[m], items[i]];
        i = m;
      }
    }
    return top[2];
  }
}
