// Cross-cutting checks over the app files
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildServiceWorker } from '../scripts/gen-sw.mjs';

const ROOT = new URL('../app/', import.meta.url).pathname;
const walk = (d) =>
  readdirSync(d).flatMap((n) =>
    statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)],
  );

test('app/sw.js is up to date (otherwise: npm run sw)', () => {
  assert.equal(readFileSync(join(ROOT, 'sw.js'), 'utf8'), buildServiceWorker());
});

test('world and simulation never use randomness of the platform or a clock (determinism)', () => {
  for (const dir of ['core', 'world', 'sim'].filter((d) => existsSync(join(ROOT, 'js', d)))) {
    for (const f of walk(join(ROOT, 'js', dir))) {
      assert.doesNotMatch(
        readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, ''),
        /Math\.random|Date\.now|new Date|performance\.now/,
        f,
      );
    }
  }
});
