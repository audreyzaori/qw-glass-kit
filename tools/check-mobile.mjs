#!/usr/bin/env node
// Phone layout check: portrait 320/360/390/430 and landscape 844x390/932x430, touch emulated.
// Rules (going from horizontal to vertical must not lose anything):
//   mobile-overflow  nothing sticks out past the viewport (sideways scrolling) unless inside a scroll container
//   mobile-text      no visible text under 12px
//   mobile-tap       every control (link outside running text, button, tab) is at least 44x44px on touch
//   mobile-truncate  no text is cut off with an ellipsis (wrap or shorten it instead)
//   mobile-menu      the open menu fits the screen or scrolls (landscape phones are only ~390px tall)
// Usage: node tools/check-mobile.mjs --root <dir> [--pages /,/about/] [--menu-toggle sel] [--menu sel] [--shots]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const SITE = path.resolve(arg('--root') || '.');
const OUT = path.join(process.cwd(), 'out', 'mobile');
const PAGES = (arg('--pages') || arg('--page') || '/').split(',');
const MENU_TOGGLE = arg('--menu-toggle') || '[data-menu-toggle], [aria-controls][aria-expanded]';
const MENU = arg('--menu') || '#mobile-nav, [data-qw-menu]';
const SIZES = [[320, 640], [360, 780], [390, 844], [430, 932], [844, 390], [932, 430]];

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || '', 'ms-playwright') : path.join(os.homedir(), '.cache', 'ms-playwright')].filter(Boolean);
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    for (const d of fs.readdirSync(r).filter((n) => n.startsWith('chromium-')).sort().reverse())
      for (const exe of [['chrome-win64', 'chrome.exe'], ['chrome-win', 'chrome.exe'], ['chrome-linux', 'chrome']]) { const p = path.join(r, d, ...exe); if (fs.existsSync(p)) return p; }
  }
  return ['/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
}
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.pdf': 'application/pdf' };
const serve = () => new Promise((resolve) => {
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  s.listen(0, '127.0.0.1', () => resolve(s));
});

function audit() {
  const vw = document.documentElement.clientWidth;
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${[...e.classList].slice(0, 2).map((c) => '.' + c).join('')}`;
  const label = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
  const found = [];
  if (document.documentElement.scrollWidth > vw + 1) found.push(['mobile-overflow', 'document', `page is ${document.documentElement.scrollWidth}px wide in a ${vw}px viewport`]);
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('[aria-hidden="true"], [inert], svg, .sr-only, .visually-hidden, .qw-sr-only')) continue;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(e);
    if (r.right > vw + 1 || r.left < -1) {
      let clipped = false;
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(x).overflowX)) { const pr = x.getBoundingClientRect(); if (pr.right <= vw + 1 && pr.left >= -1) { clipped = true; break; } }
      }
      if (!clipped) found.push(['mobile-overflow', name(e), `spans ${Math.round(r.left)}..${Math.round(r.right)}px`]);
    }
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(cs.fontSize) < 11.95) found.push(['mobile-text', name(e), `${cs.fontSize} "${label(e)}"`]);
    const ellipsis = (x) => getComputedStyle(x).textOverflow === 'ellipsis' && x.scrollWidth > x.clientWidth + 1;
    if (own && (ellipsis(e) || (e.parentElement && ellipsis(e.parentElement)))) found.push(['mobile-truncate', name(e), `"${label(e)}" is cut off with an ellipsis`]);
    const control = e.matches('a[href], button, [role="tab"], [role="button"], summary, input, select');
    const inProse = e.tagName === 'A' && cs.display === 'inline' && e.closest('p, li, dd, figcaption');
    if (control && !inProse && (r.width < 43.5 || r.height < 43.5)) found.push(['mobile-tap', name(e), `${Math.round(r.width)}x${Math.round(r.height)} "${label(e)}"`]);
  }
  return found;
}

const exe = findChrome();
if (!exe) { console.error('check-mobile: no Chrome found (set CHROME=...)'); process.exit(2); }
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: exe });
const issues = new Map();
if (argv.includes('--shots')) fs.mkdirSync(OUT, { recursive: true });
try {
  for (const pg of PAGES) for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => { try {  } catch {} });
    const page = await ctx.newPage();
    await page.goto(base + pg, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const found = [];
    const docH = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < docH; y += h) {
      await page.evaluate((yy) => scrollTo(0, yy), y);
      await page.waitForTimeout(80);
      found.push(...await page.evaluate(audit));
    }
    if (argv.includes('--shots')) { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100); await page.screenshot({ path: path.join(OUT, `${pg.replace(/\W+/g, '_')}-${w}x${h}.png`) }); }
    // Open the menu too: its contents must follow the same rules.
    const menu = page.locator(MENU_TOGGLE).first();
    if (await menu.isVisible().catch(() => false)) {
      await page.evaluate(() => scrollTo(0, 0));
      await menu.click(); await page.waitForTimeout(400);
      const fit = await page.evaluate((sel) => {
        const nav = document.querySelector(sel); if (!nav) return null;
        const last = [...nav.querySelectorAll('a, button')].pop(); if (!last) return null;
        const r = last.getBoundingClientRect(); const cs = getComputedStyle(nav);
        return { bottom: r.bottom, vh: innerHeight, scrolls: /(auto|scroll)/.test(cs.overflowY) && nav.scrollHeight > nav.clientHeight };
      }, MENU);
      if (fit && fit.bottom > fit.vh && !fit.scrolls) found.push(['mobile-menu', 'menu', `last menu item ends at ${Math.round(fit.bottom)}px on a ${fit.vh}px screen and the menu does not scroll`]);
      found.push(...(await page.evaluate(audit)).map((f) => [f[0], `menu open: ${f[1]}`, f[2]]));
      if (argv.includes('--shots')) await page.screenshot({ path: path.join(OUT, `${pg.replace(/\W+/g, '_')}-${w}x${h}-menu.png`) });
    }
    for (const [rule, where, detail] of found) {
      const key = `${pg} ${rule} ${where}`;
      if (!issues.has(key)) issues.set(key, { pg, rule, where, detail, sizes: new Set() });
      issues.get(key).sizes.add(`${w}x${h}`);
    }
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }

for (const i of issues.values()) console.log(`FAIL ${i.pg} ${i.rule}  ${i.where}  ${i.detail}  [${[...i.sizes].join(', ')}]`);
console.log(`check-mobile: ${PAGES.length} page(s) x ${SIZES.length} sizes, ${issues.size} issue(s)`);
process.exit(issues.size ? 1 : 0);
