// Which sentence the dialogue bar shows (pure, display only): it stays until it is spoken and read,
// and the bar stays with one conversation as long as that goes on.
import { speechTicks } from './speech.mjs';

const HOLD_TICKS = 8; // kept after its end: longer than the longest pause before an answer

const pair = (ev) => (ev.target ? [ev.speaker, ev.target].sort().join() : ev.speaker);
const later = (a, b) => a.tick > b.tick || (a.tick === b.tick && a.seq > b.seq);

// shown: { ev, since } from the last call or null; recent: speech events, oldest first;
// visible(id): can the NPC be seen? Returns the new { ev, since } (the same object if unchanged) or null.
export function currentLine(shown, recent, tick, visible) {
  if (shown && visible(shown.ev.speaker)) {
    const end = shown.since + speechTicks(shown.ev.text);
    if (tick < end) return shown;
    const next = recent.find(
      (ev) => later(ev, shown.ev) && pair(ev) === pair(shown.ev) && visible(ev.speaker),
    );
    if (next) return { ev: next, since: tick };
    if (tick < end + HOLD_TICKS) return shown;
  }
  // Another conversation: its latest sentence, if that is still current
  const latest = (e) => !recent.some((o) => later(o, e) && pair(o) === pair(e));
  const current = (e) => tick < e.tick + speechTicks(e.text) + HOLD_TICKS;
  const ev = recent.findLast((e) => current(e) && visible(e.speaker) && latest(e));
  return ev ? { ev, since: tick } : null;
}
