// Places as an NPC remembers them: id of a building (well, field, own house) or of the village,
// and their German names (pure).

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

// Inside a sentence: „am Brunnen“
export function placePhrase(place, person, villageName) {
  if (place === person.home) return 'zu Hause';
  if (place.endsWith(':well')) return 'am Brunnen';
  if (place.includes(':field')) return 'auf dem Feld';
  return `in ${villageName}`;
}

// As a title: „Feld im Osten“ (seen from the well)
export function placeTitle(place, person, village) {
  if (place === person.home) return 'Zuhause';
  if (place.endsWith(':well')) return 'Brunnen';
  if (!place.includes(':field')) return village.name;
  const f = village.buildings.find((b) => b.id === place);
  return f
    ? `Feld im ${direction(2 * (f.x - village.x) + f.w, 2 * (f.y - village.y) + f.h)}`
    : 'Feld';
}

function direction(dx, dy) {
  const ns = dy < 0 ? 'Nord' : 'Süd';
  const ew = dx < 0 ? 'West' : 'Ost';
  if (Math.abs(dx) >= 2 * Math.abs(dy)) return `${ew}en`;
  if (Math.abs(dy) >= 2 * Math.abs(dx)) return `${ns}en`;
  return `${ns}${ew.toLowerCase()}en`;
}
