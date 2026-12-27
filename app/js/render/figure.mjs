// From the saved look of an NPC to the pixels of its figure (pure, display only).
// Templates: scripts/tiles/figures.mjs → tileset.json. Colours: tiles.json → figureColors, all
// colours of a cell of the look, the most frequent first.

export const DIRECTIONS = ['down', 'up', 'right', 'left'];
export const STEPS = 3; // standing, left foot, right foot

const HATS = ['band', 'straw', 'pointed', 'hood'];
const HAIR = ['beard', 'long', 'beard', 'short'];
const INK = [32, 24, 44];
const DARK = [40, 24, 60];
const LIGHT = [255, 246, 210];
const RED = [170, 50, 50];
const CHEEK = [235, 100, 90];
const STRAW = [232, 188, 88];
const SHOES = [122, 74, 44];
const BRIM = [244, 239, 226];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, share) => a.map((v, i) => Math.round(v + (b[i] - v) * share));
const colourfulness = (hex) => Math.max(...rgb(hex)) - Math.min(...rgb(hex));

// look: cells [column, row] per layer; figureColors from tiles.json. Depends on nothing else,
// because a remembered person is known by the look only.
export function figureOf(look, figureColors) {
  const colors = (layer) => look[layer] && figureColors[layer][look[layer].join()];
  const [shirt, trim = shirt] = colors('torso');
  const { hair, hat } = look;
  const hairStyle = hair ? HAIR[(hair[0] - 19) % 4] : 'bald';
  return {
    skin: colors('body')[0],
    green: look.body[1] === 3,
    shirt,
    trim,
    legs: colors('legs')[0],
    hair: hair ? colors('hair')[0] : null,
    hairStyle: hairStyle === 'beard' ? 'short' : hairStyle,
    beard: hairStyle === 'beard',
    hat: hat ? HATS[(hat[0] + hat[1]) % 4] : null,
    hatColor: hat
      ? colors('hat').reduce((a, b) => (colourfulness(b) > colourfulness(a) ? b : a))
      : null,
  };
}

// Colour of every character in the templates
export function paletteOf(figure) {
  const dark = (c, share = 0.3) => mix(c, DARK, share);
  const skin = rgb(figure.skin);
  let hair = figure.hair ? rgb(figure.hair) : skin;
  // Hair in the colour of the skin would look bald
  if (figure.hair && hair.every((v, i) => Math.abs(v - skin[i]) < 24)) hair = dark(hair, 0.5);
  const [shirt, legs] = [rgb(figure.shirt), rgb(figure.legs)];
  const ribbon = rgb(figure.hatColor ?? '#000000');
  const hat = figure.hat === 'straw' ? STRAW : ribbon;
  return {
    o: INK,
    e: INK,
    s: skin,
    S: dark(skin, 0.28),
    m: mix(skin, RED, 0.55),
    c: mix(skin, CHEEK, 0.35),
    h: hair,
    H: dark(hair, 0.35),
    i: mix(hair, LIGHT, figure.hair ? 0.32 : 0.4),
    t: shirt,
    T: dark(shirt),
    b: rgb(figure.trim),
    l: legs,
    L: dark(legs),
    f: SHOES,
    F: dark(SHOES, 0.5),
    a: hat,
    A: dark(hat),
    I: mix(hat, LIGHT, 0.4),
    r: ribbon,
    w: BRIM,
    W: dark(BRIM),
  };
}

// RGBA pixels of one picture; templates = tileset.json → figures
export function paintFigure(templates, figure, direction, step) {
  const { width, height, headY, bodyY, head, body, parts } = templates;
  const palette = paletteOf(figure);
  const data = new Uint8ClampedArray(width * height * 4);
  const view = direction === 'left' || direction === 'right' ? 'side' : direction;
  const paint = (rows, x0, y0, mirrored = false) =>
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '.') return;
        const column = mirrored ? width - 1 - x0 - i : x0 + i;
        const x = direction === 'left' ? width - 1 - column : column;
        const y = y0 + j;
        if (x >= 0 && x < width && y >= 0) data.set([...palette[ch], 255], (y * width + x) * 4);
      }),
    );
  const bodies = body[view];
  paint(bodies[step] ?? bodies[1], 0, bodyY, step >= bodies.length);
  const top = headY + (step ? 1 : 0); // the head nods with every step
  paint(head[view], 0, top);
  const worn = [
    figure.hairStyle === 'long' && 'long',
    figure.green && 'ears',
    figure.beard && 'beard',
    figure.hat,
  ];
  for (const name of worn)
    if (name) for (const part of parts[name][view]) paint(part.rows, part.x, top + part.y);
  return data;
}

// Viewing direction for a movement or a look by dx/dy
export function directionOf(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

// Step at a share (0–1) of the way to the next tile: stand, left, stand, right
export const walkStep = (share) => (share < 1 ? [0, 1, 0, 2][Math.floor(share * 4)] : 0);
