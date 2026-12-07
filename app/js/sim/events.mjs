// Ereignisse durch die Welt (rein): NPCs sprechen nie direkt miteinander. Sprechakte werden in
// einem Schritt gesammelt und am Ende desselben Schritts zugestellt: Reichweite nach Lautstärke,
// Haus trennt von draußen, blockierende Kacheln dämpfen, Lärm stört das Verstehen. Nur Ganzzahlen.

export const RANGE = [0, 4, 8, 14]; // Reichweite in Kacheln je Lautstärke 1 leise … 3 laut
export const NOISE_MAX = 10000;
export const HEARD_MAX = 8;
const NOISE_LOCATE = 500; // darunter gibt es keinen Lärmschwerpunkt mehr

// Ganzzahlige Quadratwurzel (abgerundet)
export function isqrt(n) {
  if (n < 2) return n;
  let x = Math.trunc(Math.sqrt(n));
  while (x * x > n) x--;
  while ((x + 1) * (x + 1) <= n) x++;
  return x;
}

// Blockierende Kacheln zwischen zwei Punkten (Bresenham, ohne Anfang und Ende)
export function obstacles(isFree, x0, y0, x1, y1) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let [x, y] = [x0, y0];
  let n = 0;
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

// Wie laut kommt ein Ereignis bei einem Hörer an? 0 = gar nicht
export function loudnessAt(ev, l, isFree) {
  if (ev.inside !== l.inside || (ev.inside && ev.home !== l.home)) return 0;
  const d2 = (ev.x - l.x) ** 2 + (ev.y - l.y) ** 2;
  if (d2 > RANGE[3] * RANGE[3]) return 0;
  const loud =
    ev.inside || d2 <= 2 ? ev.volume : ev.volume - obstacles(isFree, ev.x, ev.y, l.x, l.y);
  if (loud < 1 || d2 > RANGE[loud] * RANGE[loud]) return 0;
  return loud;
}

// Chance (Prozent), etwas nicht zu verstehen, bei Lärm 0..10000
export const missChance = (noise) => Math.min(90, Math.max(0, Math.trunc(noise / 100) - 40));

// Zustellung. listeners: [{ id, x, y, inside, home, asleep, partner, state }] nach Id sortiert;
// state bekommt heard (Ringpuffer), noise (geglättet) und noiseAt (Lärmschwerpunkt oder null).
// rngOf(id) liefert den Rng des Hörers (fürs Verstehen).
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
        if (ev.speaker === l.id) continue; // eigener Sprechakt: weder gehört noch Lärm
        const loud = loudnessAt(ev, l, isFree);
        if (!loud) continue;
        const r = RANGE[loud];
        const d = isqrt((ev.x - l.x) ** 2 + (ev.y - l.y) ** 2);
        // Das eigene Gespräch ist kein Lärm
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
    // schnell lauter, langsam leiser
    s.noise += level > s.noise ? (level - s.noise) >> 1 : (level - s.noise) >> 3;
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
        loudness: loud,
        understood: !rng || rng.int(100) >= miss,
      });
    }
    if (s.heard.length > HEARD_MAX) s.heard.splice(0, s.heard.length - HEARD_MAX);
  }
}
