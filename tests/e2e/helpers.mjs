// Helpers for end-to-end tests: static server + Chromium (Playwright is preinstalled).
import { createRequire } from 'node:module';
import { serve } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

export async function startApp({
  viewport = { width: 390, height: 844 },
  deviceScaleFactor = 1,
} = {}) {
  const server = await serve(0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext({
    serviceWorkers: 'block',
    locale: 'de-DE',
    viewport,
    deviceScaleFactor,
    acceptDownloads: true,
  });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base);
  await page.waitForSelector('[data-test="position"]');
  return {
    page,
    errors,
    async close() {
      await browser.close();
      server.close();
    },
  };
}
