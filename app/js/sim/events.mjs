// Events through the world (pure): NPCs never talk to each other directly. Speech acts are collected
// during a tick and delivered at the end of the same tick: range by volume, a house separates from
// outside, blocking tiles dampen, noise disturbs understanding. Integers only.

export const RANGE = [0, 4, 8, 14]; // range in tiles per volume 1 quiet … 3 loud
export const NOISE_MAX = 10000;
export const HEARD_MAX = 8;
const NOISE_LOCATE = 500; // below this there is no noise centre any more

// Integer square root (rounded down)
export function isqrt(n) {
  if (n < 2) return n;
  let x = Math.trunc(Math.sqrt(n));
  while (x * x > n) x--;
  while ((x + 1) * (x + 1) <= n) x++;
  return x;
}

// Blocking tiles between two points (Bresenham, without start and end)
export function obstacles(isFree, x0, y0, x1, y1) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let [x, y] = [x0, y0];
  let n = 0;
  if (x === x1 && y === y1) return 0; // same tile
  for (;;) {
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    if (x === x1 && y === y1) return n;
    if (!isFree(x, y)) n++;
  }
}

// How loud does an event arrive at a listener? 0 = not at all
export function loudnessAt(ev, l, isFree) {
  if (ev.inside !== l.inside || (ev.inside && ev.home !== l.home)) return 0;
  const d2 = (ev.x - l.x) ** 2 + (ev.y - l.y) ** 2;
  if (d2 > RANGE[3] * RANGE[3]) return 0;
  const loud =
    ev.inside || d2 <= 2 ? ev.volume : ev.volume - obstacles(isFree, ev.x, ev.y, l.x, l.y);
  if (loud < 1 || d2 > RANGE[loud] * RANGE[loud]) return 0;
  return loud;
}

// Chance (percent) of not understanding something, for noise 0..10000
export const missChance = (noise) => Math.min(90, Math.max(0, Math.trunc(noise / 100) - 40));

// Delivery. listeners: [{ id, x, y, inside, home, asleep, partner, state }] sorted by id;
// state gets heard (ring buffer), noise (smoothed) and noiseAt (noise centre or null).
// rngOf(id) returns the listener's Rng (for understanding).
export function deliver(events, listeners, { isFree, rngOf }) {
  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  for (const l of listeners) {
    const s = l.state;
    const heard = [];
    let now = 0;
    let wx = 0;
    let wy = 0;
    if (!l.asleep) {
      for (const ev of sorted) {
        if (ev.speaker === l.id) continue; // own speech act: neither heard nor noise
        const loud = loudnessAt(ev, l, isFree);
        if (!loud) continue;
        const r = RANGE[loud];
        const d = isqrt((ev.x - l.x) ** 2 + (ev.y - l.y) ** 2);
        // Your own conversation is not noise
        if (ev.target !== l.id && ev.speaker !== l.partner) {
          const c = Math.trunc((loud * Math.max(1, r - d) * NOISE_MAX) / (3 * r));
          now += c;
          wx += ev.x * c;
          wy += ev.y * c;
        }
        heard.push({ ev, loud });
      }
    }
    const level = Math.min(NOISE_MAX, now);
    // rises quickly, fades slowly (over about the pause between two sentences, 0036)
    s.noise += level > s.noise ? (level - s.noise) >> 1 : (level - s.noise) >> 4;
    if (now > 0) s.noiseAt = [Math.trunc(wx / now), Math.trunc(wy / now)];
    else if (s.noise < NOISE_LOCATE) s.noiseAt = null;
    if (!heard.length) continue;
    const miss = missChance(s.noise);
    const rng = miss > 0 ? rngOf(l.id) : null;
    for (const { ev, loud } of heard) {
      s.heard.push({
        tick: ev.tick,
        act: ev.act,
        speaker: ev.speaker,
        name: ev.name,
        target: ev.target,
        text: ev.text,
        topic: ev.topic,
        intro: ev.intro, // speaker says the own name
        place: ev.place ?? null, // food place told about
        called: ev.called, // name used for the target, or null
        loudness: loud,
        understood: !rng || rng.int(100) >= miss,
      });
    }
    if (s.heard.length > HEARD_MAX) s.heard.splice(0, s.heard.length - HEARD_MAX);
  }
}
