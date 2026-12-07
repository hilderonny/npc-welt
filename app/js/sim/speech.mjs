// Sprechakte und deutsche Vorlagen (rein). Varianten werden mit dem Rng des Sprechers gewählt;
// eine Variante kann eine Bedingung tragen: { mood: 'bad' }, { trait, min }, { need }.
const v = (t, when) => ({ t, when });

export const ACTS = {
  greet: [
    v('Grüß dich, {target}!'),
    v('Na, {target}, alles gut?'),
    v('Hallo {target}.'),
    v('Ach, {target}! Schön dich zu sehen.'),
    v('Moin, {target}.'),
    v('Hm. Tag, {target}.', { mood: 'bad' }),
    v('Heda, {target}! Komm mal her!', { trait: 'courage', min: 70 }),
  ],
  greet_back: [
    v('Hallo {target}!'),
    v('Grüß dich!'),
    v('Ach, du bist es, {target}.'),
    v('Na, {target}?'),
    v('Was gibt’s denn?', { mood: 'bad' }),
    v('Oh, {target}! Wie schön!', { trait: 'sociability', min: 70 }),
  ],
  ask_activity: [
    v('Was machst du gerade?'),
    v('Wo willst du denn hin?'),
    v('Was treibst du so?'),
    v('Viel zu tun heute?'),
    v('Na, was hast du vor?', { trait: 'curiosity', min: 60 }),
  ],
  answer_activity: [
    v('Ich bin {activity}.'),
    v('Ach, {activity}, wie immer.'),
    v('Na, {activity}.'),
    v('Ich? {activity}.', { mood: 'bad' }),
    v('Ich bin {activity}. Und du?', { trait: 'sociability', min: 60 }),
    v('Gerade {activity}.'),
  ],
  tell_need: [
    v('Ich hab so einen Durst, ich muss zum Brunnen.', { need: 'thirst' }),
    v('Meine Kehle ist ganz trocken.', { need: 'thirst' }),
    v('Mir knurrt der Magen.', { need: 'hunger' }),
    v('Ich könnte ein ganzes Brot essen.', { need: 'hunger' }),
    v('Ich bin hundemüde.', { need: 'fatigue' }),
    v('Mir fallen gleich die Augen zu.', { need: 'fatigue' }),
    v('{need} plagt mich gerade.'),
    v('Ich spür’s schon: {need}.'),
    v('Ehrlich gesagt: {need}, und nicht zu knapp.'),
    v('{need}, sag ich dir. {need}!'),
  ],
  comment_need: [
    v('Dann lass dich nicht aufhalten.'),
    v('Na, dann aber los!'),
    v('Verstehe ich gut.'),
    v('Geht mir manchmal genauso.'),
    v('Jammer nicht so.', { mood: 'bad' }),
  ],
  smalltalk: [
    v('Ganz schön was los {place}, oder?'),
    v('Ich mag es {place}.'),
    v('Ruhig ist es {place} heute.'),
    v('Gibt’s was Neues {place}?'),
    v('Hier in {village} lässt es sich leben.'),
    v('Alles ist mir zu viel heute.', { mood: 'bad' }),
  ],
  smalltalk_reply: [
    v('Ja, finde ich auch.'),
    v('Stimmt.'),
    v('Hm, mag sein.'),
    v('Ach, geht so.'),
    v('Mir egal.', { mood: 'bad' }),
    v('Oh ja, das sag ich ja immer!', { trait: 'sociability', min: 70 }),
  ],
  farewell: [
    v('Mach’s gut, {target}!'),
    v('Bis bald.'),
    v('Ich muss weiter. Tschüss!'),
    v('Wir sehen uns, {target}.'),
    v('Na dann.', { mood: 'bad' }),
  ],
  ask_repeat: [
    v('Wie bitte?'),
    v('Was hast du gesagt?'),
    v('Ich versteh kein Wort!'),
    v('Nochmal, bitte?'),
    v('Hä? Lauter!', { mood: 'bad' }),
  ],
  hush: [
    v('Ruhe da drüben!'),
    v('Könnt ihr mal leiser sein?'),
    v('Psst! Hier will jemand Ruhe.'),
    v('Geht das auch leiser?'),
    v('Jetzt ist aber Schluss mit dem Lärm!', { trait: 'courage', min: 80 }),
  ],
};

// Gilt die Bedingung einer Variante?
function fits(when, person, vars) {
  if (!when) return true;
  if (when.mood) return vars.mood === when.mood;
  if (when.trait) return (person?.personality?.[when.trait] ?? 0) >= when.min;
  if (when.need) return vars.needKey === when.need;
  return false;
}

// Text für einen Sprechakt. vars: name, target, need, needKey, activity, place, village, mood
export function say(act, vars, rng, person) {
  const list = ACTS[act];
  if (!list) throw new Error(`Unbekannter Sprechakt: ${act}`);
  const pool = list.filter((x) => fits(x.when, person, vars));
  const text = pool[rng.int(pool.length)].t;
  return text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
