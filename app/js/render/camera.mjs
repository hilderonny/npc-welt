// Kamera: Mittelpunkt in Kachel-Koordinaten + Zoomstufe. Reine Logik, ohne DOM.
import { CHUNK_SIZE } from '../world/generator.mjs';

// Bildschirmpunkte (CSS-Pixel) je Kachel pro Zoomstufe
export const ZOOM_LEVELS = [
  { id: 'normal', label: 'Normal', pxPerTile: 32 },
  { id: 'chunk', label: 'Chunkübersicht', pxPerTile: 4 },
  { id: 'global', label: 'Global', pxPerTile: 4 / CHUNK_SIZE },
];

export function createCamera(x = 0, y = 0, level = 0) {
  return { x, y, level };
}

export function pxPerTile(cam) {
  return ZOOM_LEVELS[cam.level].pxPerTile;
}

// Verschieben um Bildschirm-Pixel (Finger bewegt sich nach rechts → Welt nach rechts)
export function pan(cam, dxPx, dyPx) {
  const s = pxPerTile(cam);
  return { ...cam, x: cam.x - dxPx / s, y: cam.y - dyPx / s };
}

// +1 = weiter weg, −1 = näher heran; Mittelpunkt bleibt
export function zoom(cam, step) {
  const level = Math.min(ZOOM_LEVELS.length - 1, Math.max(0, cam.level + step));
  return { ...cam, level };
}

// Sichtbarer Bereich in Kacheln (ganzzahlig, inklusive Rand)
export function visibleTiles(cam, widthPx, heightPx) {
  const s = pxPerTile(cam);
  const halfW = widthPx / 2 / s;
  const halfH = heightPx / 2 / s;
  return {
    x0: Math.floor(cam.x - halfW),
    y0: Math.floor(cam.y - halfH),
    x1: Math.ceil(cam.x + halfW),
    y1: Math.ceil(cam.y + halfH),
  };
}

// Bildschirmposition einer Kachel-Koordinate
export function toScreen(cam, x, y, widthPx, heightPx) {
  const s = pxPerTile(cam);
  return { x: (x - cam.x) * s + widthPx / 2, y: (y - cam.y) * s + heightPx / 2 };
}

// Kachel-Koordinate eines Bildschirmpunkts (Umkehrung von toScreen)
export function toWorld(cam, sx, sy, widthPx, heightPx) {
  const s = pxPerTile(cam);
  return { x: (sx - widthPx / 2) / s + cam.x, y: (sy - heightPx / 2) / s + cam.y };
}

// Figur unter einem Weltpunkt (Figur belegt [x, x+1) × [y, y+1), etwas Spielraum für Finger);
// bei mehreren die mit der nächsten Mitte
export function pickFigure(figures, wx, wy, slack = 0.25) {
  let best = null;
  let bestD = Infinity;
  for (const f of figures) {
    if (wx < f.x - slack || wx >= f.x + 1 + slack || wy < f.y - slack || wy >= f.y + 1 + slack)
      continue;
    const d = (f.x + 0.5 - wx) ** 2 + (f.y + 0.5 - wy) ** 2;
    if (d < bestD) [best, bestD] = [f, d];
  }
  return best;
}
