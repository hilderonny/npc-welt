// Residents of a village: fixed traits from seed + village, then overrides from
// app/config/npcs.json (key = NPC id). Mutable state (position, needs …) lives in brain.mjs.
import { Rng, hash32 } from '../core/rng.mjs';

export const TRAITS = ['sociability', 'curiosity', 'patience', 'courage'];

const FIRST_NAMES = [
  'Alma',
  'Anton',
  'Berta',
  'Bruno',
  'Clara',
  'Emil',
  'Frieda',
  'Fritz',
  'Greta',
  'Gustav',
  'Hanna',
  'Hans',
  'Ida',
  'Jakob',
  'Johanna',
  'Karl',
  'Klara',
  'Konrad',
  'Lene',
  'Ludwig',
  'Lotte',
  'Martha',
  'Max',
  'Mia',
  'Oskar',
  'Otto',
  'Paula',
  'Paul',
  'Rosa',
  'Rudi',
  'Selma',
  'Theo',
  'Tilda',
  'Walter',
  'Wilma',
  'Ella',
  'Erna',
  'Franz',
  'Gerda',
  'Heinrich',
  'Irma',
  'Jonas',
  'Kurt',
  'Luise',
  'Magda',
  'Nora',
  'Pius',
  'Resi',
  'Sepp',
  'Vroni',
  'Wenzel',
  'Agnes',
  'Bernd',
  'Dora',
  'Edgar',
  'Fanny',
  'Gisela',
  'Hugo',
  'Ilse',
  'Lorenz',
];

export const npcId = (villageId, i) => `npc:${villageId.slice('village:'.length)}:${i}`;

// Returns all residents (without removed ones) of a village from villageLayout()
export function residents(seed, village, overrides = {}) {
  const rng = new Rng(hash32(seed, 707, village.rx, village.ry));
  const houses = village.buildings.filter((b) => b.type === 'house');
  const fields = village.buildings.filter((b) => b.type === 'field');
  const names = [...FIRST_NAMES];
  const list = [];
  let i = 0;
  for (const house of houses) {
    const count = 1 + rng.int(3);
    for (let k = 0; k < count; k++, i++) {
      const name = names.splice(rng.int(names.length), 1)[0] || `Gast ${i}`;
      const personality = Object.fromEntries(TRAITS.map((t) => [t, rng.int(101)]));
      // Until M13 there was a skill for field work. Its random numbers are still drawn, otherwise
      // rates, personality and names of everybody after it would change
      if (fields.length && (k === 0 || rng.int(3) === 0)) rng.int(41);
      // Base rates per tick (needs 0..10000)
      const rates = { thirst: 8 + rng.int(7), hunger: 5 + rng.int(5), fatigue: 3 + rng.int(4) };
      const id = npcId(village.id, i);
      const npc = {
        id,
        village: village.id,
        name,
        lookSeed: hash32(seed, 708, village.rx, village.ry, i),
        personality,
        skills: {},
        rates,
        home: house.id,
      };
      const o = overrides[id];
      if (o?.remove) continue;
      if (o) applyOverride(npc, o);
      list.push(npc);
    }
  }
  return list;
}

function applyOverride(npc, o) {
  if (typeof o.name === 'string') npc.name = o.name;
  if (o.personality) Object.assign(npc.personality, o.personality);
  if (o.skills) Object.assign(npc.skills, o.skills);
}
