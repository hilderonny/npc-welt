// Figure layers of the real tile catalogue, for tests that need looks
import { readFileSync } from 'node:fs';

const file = new URL('../app/assets/tiles.json', import.meta.url);
export const { characterLayers } = JSON.parse(readFileSync(file, 'utf8'));
