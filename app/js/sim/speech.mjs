// Speech acts and German templates (pure). Variants are chosen with the speaker's Rng;
// a variant can carry conditions, all must hold: { mood: 'bad' }, { trait, min }, { need }.
// Variants with {name} are introductions and only used as such; {target} needs a known name.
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
    v('Hallo, wir kennen uns noch nicht. Ich bin {name}.'),
    v('Grüß dich! Ich bin {name}.'),
    v('Guten Tag, mein Name ist {name}.'),
    v('Hallo du! Ich heiße {name}. Und du?'),
    v('Tag. {name} heiße ich.', { mood: 'bad' }),
    v('Oh, ein neues Gesicht! Ich bin {name}!', { trait: 'sociability', min: 70 }),
  ],
  greet_back: [
    v('Hallo {target}!'),
    v('Grüß dich!'),
    v('Ach, du bist es, {target}.'),
    v('Na, {target}?'),
    v('Was gibt’s denn?', { mood: 'bad' }),
    v('Oh, {target}! Wie schön!', { trait: 'sociability', min: 70 }),
    v('Freut mich, ich bin {name}.'),
    v('Hallo! Ich heiße {name}.'),
    v('Grüß dich, ich bin {name}.'),
    v('Schön, dich kennenzulernen. {name} mein Name.'),
    v('Hm. {name}.', { mood: 'bad' }),
  ],
  introduce: [
    v('Ich bin {name}.'),
    v('Und ich bin {name}.'),
    v('Ich heiße {name}.'),
    v('Ich bin übrigens {name}.'),
    v('{name}. So heiße ich.', { mood: 'bad' }),
  ],
  introduce_reply: [
    v('Freut mich, {target}!'),
    v('Ah, {target}. Gut zu wissen.'),
    v('{target}, das merke ich mir.'),
    v('Schön, dass wir uns kennen, {target}.'),
    v('Freut mich.'),
    v('Aha.', { mood: 'bad' }),
  ],
  correct_name: [
    v('Ich bin nicht {called}, ich bin {name}.'),
    v('{called}? Nein, ich bin {name}.'),
    v('Du verwechselst mich. Ich heiße {name}.'),
    v('Nicht {called}! {name} ist mein Name.'),
    v('Ich bin {name}! Merk dir das mal.', { mood: 'bad' }),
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
    v('Ich könnte einen ganzen Kürbis essen.', { need: 'hunger' }),
    v('Ich habe Hunger. Weißt du, wo es was gibt?', { need: 'hunger' }),
    v('Ich bin hundemüde.', { need: 'fatigue' }),
    v('Mir fallen gleich die Augen zu.', { need: 'fatigue' }),
    v('{need} plagt mich gerade.'),
    v('Ich spür’s schon: {need}.'),
    v('Ehrlich gesagt: {need}, und nicht zu knapp.'),
    v('{need}, sag ich dir. {need}!'),
  ],
  tell_food: [
    v('Geh nach {direction}, da gibt es was zu essen.'),
    v('Im {direction} findest du was zu essen.'),
    v('Schau mal im {direction}, da wächst was.'),
    v('Nach {direction} musst du, da wirst du satt.'),
    v('Im {direction} gibt’s was. Und jetzt lass mich.', { mood: 'bad' }),
  ],
  comment_need: [
    v('Da kann ich dir nicht helfen.', { need: 'hunger' }),
    v('Ich weiß auch nicht, wo es was gibt.', { need: 'hunger' }),
    v('Wenn ich das wüsste, wäre ich schon dort.', { need: 'hunger' }),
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

// How long it takes to say a text: 14 characters per second, 4 ticks per second
export const speechTicks = (text) => Math.ceil((text.length * 2) / 7);

// Do all conditions of a variant hold?
function fits({ t, when = {} }, person, vars) {
  if (t.includes('{name}') !== Boolean(vars.intro)) return false;
  if (t.includes('{target}') && !vars.target) return false;
  if (when.mood && vars.mood !== when.mood) return false;
  if (when.trait && (person?.personality?.[when.trait] ?? 0) < when.min) return false;
  return !when.need || vars.needKey === when.need;
}

// Speech act → { text, called }; called = name used for the target, or null.
// vars: name, target (null = unknown), intro (say the own name), called (wrong name to correct),
// need, needKey (null = no variant for a need), activity, place, direction, village, mood
export function say(act, vars, rng, person) {
  const list = ACTS[act];
  if (!list) throw new Error(`Unbekannter Sprechakt: ${act}`);
  const pool = list.filter((x) => fits(x, person, vars));
  const { t } = pool[rng.int(pool.length)];
  return {
    text: t.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')),
    called: t.includes('{target}') ? vars.target : null,
  };
}

// Name of a person in log texts; unknown (null) → „jemand Unbekanntes“
export const someone = (name) => name ?? 'jemand Unbekanntes';
export const toSomeone = (name) => name ?? 'jemand Unbekanntem'; // dative
export const upper = (text) => text[0].toUpperCase() + text.slice(1);
