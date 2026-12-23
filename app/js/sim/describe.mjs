// Texts for the detail view of an NPC (pure, no DOM): fixed traits + current state.
import { ACTIONS, NEEDS, NEED_LABEL, NEED_MAX } from './brain.mjs';
import { TRAITS } from './residents.mjs';

export const TRAIT_LABELS = {
  sociability: 'Geselligkeit',
  curiosity: 'Neugier',
  patience: 'Geduld',
  courage: 'Mut',
};
const SKILL_LABELS = { farming: 'Feldarbeit' };

// What the NPC is doing right now, in one sentence
export function activityText(state) {
  const g = state.goal;
  const where = state.inside ? ' (im Haus)' : '';
  if (state.wait > 0) return `Wartet${where}`;
  if (!g) return `Überlegt${where}`;
  const label = ACTIONS[g.action].label + (g.partnerName ? ` mit ${g.partnerName}` : '');
  if (g.phase === 'walk') return `Auf dem Weg: ${label} (noch ${g.path.length} Kacheln)`;
  return `${label}${where}`;
}

// Everything for the detail view; logLimit = number of latest log entries (newest first)
export function describeNpc(person, state, { villageName = '', logLimit = 99 } = {}) {
  return {
    id: person.id,
    name: person.name,
    village: villageName,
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
    log: state.log.slice(-logLimit).reverse(),
  };
}
