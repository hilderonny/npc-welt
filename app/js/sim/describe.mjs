// Texts for the detail view of an NPC (pure, no DOM): fixed traits + current state.
import { ACTIONS, NEEDS, NEED_LABEL, NEED_MAX } from './brain.mjs';
import { SHORT_MAX, dots } from './memory.mjs';
import { placePhrase, placeTitle } from './places.mjs';
import { TRAITS } from './residents.mjs';
import { someone, toSomeone, upper } from './speech.mjs';

export const TRAIT_LABELS = {
  sociability: 'Geselligkeit',
  curiosity: 'Neugier',
  patience: 'Geduld',
  courage: 'Mut',
};
const SKILL_LABELS = {}; // skills come with M6

// What the NPC is doing right now, in one sentence
export function activityText(state) {
  const g = state.goal;
  const where = state.inside ? ' (im Haus)' : '';
  if (state.wait > 0) return `Wartet${where}`;
  if (!g) return `Überlegt${where}`;
  const label = ACTIONS[g.action].label + (g.partner ? ` mit ${toSomeone(g.partnerName)}` : '');
  if (g.phase === 'walk') return `Auf dem Weg: ${label} (noch ${g.path.length} Kacheln)`;
  return `${label}${where}`;
}

const TICKS_PER_MINUTE = 240;

// How long ago
export function agoText(ticks) {
  const min = Math.floor(ticks / TICKS_PER_MINUTE);
  if (min < 1) return 'gerade eben';
  return min < 60 ? `vor ${min} min` : `vor ${Math.floor(min / 60)} h`;
}

const DID = { drink: 'getrunken', eat: 'gegessen', sleep: 'geschlafen', work: 'gearbeitet' }; // work: saves from before M13

// One entry of the short-term memory as text
function experienceText(e, where, title) {
  switch (e.kind) {
    case 'found':
      return `${title} entdeckt`;
    case 'told':
      return `Von ${toSomeone(e.from.name)} gehört: ${title}`;
    case 'empty':
      return `${upper(where)} nichts gefunden`;
    case 'seen':
      return `${upper(someone(e.name))} ${where} gesehen`;
    case 'talked':
      return `Mit ${toSomeone(e.name)} ${where} geredet`;
    case 'named':
      return `${e.name} kennengelernt`;
    case 'noise':
      return `Lärm ${where}`;
    default:
      return `${upper(where)} ${DID[e.action]}`;
  }
}

const heardFrom = ({ from }) => (from === 'self' ? '' : `von ${toSomeone(from.name)} gehört`);

// Memories for the detail view, village = layout of the home village
export function describeMemory(person, memory, village, tick) {
  const phrase = (place) => placePhrase(place, person, village.name);
  const order = (a, b) => b.strength - a.strength || b.seen - a.seen;
  return {
    persons: [...memory.persons].sort(order).map((p) => {
      const n = dots(p.strength);
      const where = p.household ? 'wohnt im selben Haus' : phrase(p.place);
      return {
        key: JSON.stringify(p.look),
        look: p.look,
        name: p.name ? p.name + (n === 1 ? '?' : '') : 'Unbekannt',
        text: `${where} · ${agoText(tick - p.seen)}`,
        dots: n,
      };
    }),
    places: [...memory.places].sort(order).map((p) => ({
      key: p.place,
      name: placeTitle(p.place, person, village),
      text: [heardFrom(p), agoText(tick - p.seen)].filter(Boolean).join(' · '),
      dots: dots(p.strength),
    })),
    short: memory.short
      .map((e) => experienceText(e, phrase(e.place), placeTitle(e.place, person, village)))
      .reverse(),
    shortMax: SHORT_MAX,
  };
}

// Residents of a village for its signpost, by name; people and states = maps of the simulation
export function describeResidents(villageId, people, states) {
  return [...people.values()]
    .filter((p) => p.village === villageId && states.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, activity: activityText(states.get(p.id)) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

// Everything for the detail view; village = layout of the home village, tick = now,
// logLimit = number of latest log entries (newest first)
export function describeNpc(person, state, { village, tick, logLimit = 99 }) {
  return {
    id: person.id,
    name: person.name,
    village: village.name,
    activity: activityText(state),
    needs: NEEDS.map((k) => ({
      key: k,
      label: NEED_LABEL[k],
      percent: Math.round((state.needs[k] * 100) / NEED_MAX),
    })),
    traits: TRAITS.map((k) => ({ key: k, label: TRAIT_LABELS[k], value: person.personality[k] })),
    skills: Object.entries(person.skills).map(([k, v]) => ({
      key: k,
      label: SKILL_LABELS[k] || k,
      value: v,
    })),
    memory: describeMemory(person, state.memory, village, tick),
    log: state.log.slice(-logLimit).reverse(),
  };
}
