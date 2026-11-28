#!/usr/bin/env node
/**
 * Live App Screenshot Capture Helper
 * Captures real viewport screenshots of a running web app as visual reference before
 * building a 1:1 HyperFrames promo teaser composition.
 *
 * Usage:
 *   TMPDIR=/tmp node capture_app.mjs --url http://127.0.0.1:4477 --out /tmp/app_live \
 *     --width 1440 --height 900 [--click ".open-canvas-tab"] [--wait 1200]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

if (!process.env.TMPDIR) process.env.TMPDIR = '/tmp';

function parseArgs(argv) {
  const opts = { url: 'http://127.0.0.1:4477', out: '/tmp/app_live', width: 1440, height: 900, wait: 1000, clicks: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (a === '--width' && argv[i + 1]) opts.width = Number(argv[++i]);
    else if (a === '--height' && argv[i + 1]) opts.height = Number(argv[++i]);
    else if (a === '--wait' && argv[i + 1]) opts.wait = Number(argv[++i]);
    else if (a === '--click' && argv[i + 1]) opts.clicks.push(argv[++i]);
  }
  return opts;
}

async function loadPlaywright() {
  for (const base of [import.meta.url, pathToFileURL(path.join(process.cwd(), 'package.json')).href]) {
    try {
      const req = createRequire(base);
      return req('playwright-core');
    } catch {
      /* try next resolver */
    }
  }
  throw new Error('Could not find playwright-core. Run from a workspace containing playwright-core or install it.');
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.out, { recursive: true });
  const { chromium } = await loadPlaywright();
  const executablePath = findChrome();

  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: opts.width, height: opts.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(opts.url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(opts.wait);

    const shot1 = path.join(opts.out, '01-landing.png');
    await page.screenshot({ path: shot1 });
    console.log(`Saved ${shot1}`);

    for (let i = 0; i < opts.clicks.length; i++) {
      const sel = opts.clicks[i];
      try {
        await page.locator(sel).first().click({ timeout: 5000 });
        await page.waitForTimeout(700);
        const file = path.join(opts.out, `${String(i + 2).padStart(2, '0')}-state.png`);
        await page.screenshot({ path: file });
        console.log(`Saved ${file} (after click: ${sel})`);
      } catch (err) {
        console.warn(`Skipped click "${sel}": ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[capture_app]', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
