// Places as an NPC remembers them: id of a building (well, field, own house), of the village or of
// wild food (food.mjs), and their German names (pure).
import { isWild, wildArea } from './food.mjs';

// Where is the NPC? village = layout with x, y, id, buildings
export function placeOf(person, state, village) {
  if (state.inside) return person.home;
  if ((village.x - state.x) ** 2 + (village.y - state.y) ** 2 <= 25) return `${village.id}:well`;
  const field = village.buildings.find(
    (b) =>
      b.type === 'field' &&
      state.x >= b.x - 1 &&
      state.x <= b.x + b.w &&
      state.y >= b.y - 1 &&
      state.y <= b.y + b.h,
  );
  return field ? field.id : village.id;
}

const WILD = { bush: 'Beeren', herb: 'Kräuter' };
const WILD_DATIVE = { bush: 'Beeren', herb: 'Kräutern' };

// What one eats there: „Beeren“
export const foodName = (place) => WILD[place.slice(0, 4)] ?? 'vom Feld';

// Inside a sentence: „am Brunnen“
export function placePhrase(place, person, villageName) {
  if (place === person.home) return 'zu Hause';
  if (place.endsWith(':well')) return 'am Brunnen';
  if (isWild(place)) return `bei den ${WILD_DATIVE[place.slice(0, 4)]}`;
  if (place.includes(':field')) return 'auf dem Feld';
  return `in ${villageName}`;
}

// As a title: „Feld im Osten“ (seen from the well)
export function placeTitle(place, person, village) {
  if (place === person.home) return 'Zuhause';
  if (place.endsWith(':well')) return 'Brunnen';
  if (isWild(place)) return `${foodName(place)} im ${towards(wildArea(place), village)}`;
  if (!place.includes(':field')) return village.name;
  const f = village.buildings.find((b) => b.id === place);
  return f ? `Feld im ${towards(f, village)}` : 'Feld';
}

// Direction of the centre of an area { x, y, w, h }, seen from a point: „Norden“
export const towards = (area, from) =>
  direction(2 * (area.x - from.x) + area.w, 2 * (area.y - from.y) + area.h);

function direction(dx, dy) {
  const ns = dy < 0 ? 'Nord' : 'Süd';
  const ew = dx < 0 ? 'West' : 'Ost';
  if (Math.abs(dx) >= 2 * Math.abs(dy)) return `${ew}en`;
  if (Math.abs(dy) >= 2 * Math.abs(dx)) return `${ns}en`;
  return `${ns}${ew.toLowerCase()}en`;
}
