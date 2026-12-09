#!/usr/bin/env node
// WCAG text contrast check for site/ in light, dark and "Increase Contrast" (prefers-contrast: more).
// Reads what is actually painted: it records each visible text element's computed colour, hides all
// text, screenshots the page and compares the colour against the pixels behind every element. This works
// for Liquid Glass (translucent + backdrop-filter) surfaces and for SVG labels, where the
// tokens use color-mix() and a static CSS parser would be wrong.
// Targets: body text 4.5:1, large text (>= 24px, or >= 18.66px bold) 3:1, SVG figure labels 4.5:1.
// Usage: node tools/check-contrast.mjs --root <static dir> [--pages /,/about/] [--theme light|dark]
//          [--baseline contrast-baseline.json] [--update-baseline] [--keep-shots]
//   Theme is set with localStorage 'theme' and [data-theme] (see qwTheme). Exit 1 on failures not in the baseline.
// Needs Chrome: set CHROME=/path/to/chrome, or have a Playwright Chromium installed.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './lib/png.mjs';

const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const ROOT = process.cwd();
const SITE = path.resolve(arg('--root') || '.');
const OUT = path.join(ROOT, 'out', 'contrast');
const BASELINE = path.resolve(arg('--baseline') || 'contrast-baseline.json');

const PAGES = (arg('--pages') || arg('--page') || '/').split(',');
const MODES = [
  { name: 'light', theme: 'light', contrast: 'no-preference' },
  { name: 'dark', theme: 'dark', contrast: 'no-preference' },
  { name: 'light+more', theme: 'light', contrast: 'more' },
  { name: 'dark+more', theme: 'dark', contrast: 'more' },
].filter((m) => !arg('--theme') || m.theme === arg('--theme'));

function findChrome() {
  if (process.env.CHROME || process.env.CHROME_BIN) return process.env.CHROME || process.env.CHROME_BIN;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || '', 'ms-playwright') : path.join(os.homedir(), '.cache', 'ms-playwright')].filter(Boolean);
  for (const r of roots) {
    if (!fs.existsSync(r)) continue;
    for (const d of fs.readdirSync(r).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
      for (const exe of [['chrome-win64', 'chrome.exe'], ['chrome-win', 'chrome.exe'], ['chrome-linux', 'chrome'], ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium']]) {
        const p = path.join(r, d, ...exe);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe']) if (fs.existsSync(p)) return p;
  return undefined;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };

// Runs in the page: list visible text elements with their colour and box.
function collectText() {
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
  const items = [];
  const describe = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) { s += `#${e.id}`; parts.unshift(s); break; }
      const cls = [...e.classList].filter((c) => !/^is-|active/.test(c)).slice(0, 2).join('.');
      if (cls) s += `.${cls}`;
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION'].includes(el.tagName)) continue;
    const isSvgText = el instanceof SVGTextElement || el.tagName === 'tspan';
    if (el.closest('svg') && !isSvgText) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (!own) continue;
    if (el.closest('[aria-hidden="true"], [hidden], [inert], .sr-only, .visually-hidden')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;
    let op = 1;
    for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    if (op < 0.98) continue; // dimmed carousel peeks and fading slides are not reading text
    const cs = getComputedStyle(el);
    // Measure the glyphs, not the element box: padding and rounded corners are not behind the text.
    let r = el.getBoundingClientRect();
    if (!isSvgText) {
      const range = document.createRange();
      let box = null;
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        range.selectNodeContents(n);
        const b = range.getBoundingClientRect();
        if (!b.width) continue;
        box = box ? { left: Math.min(box.left, b.left), top: Math.min(box.top, b.top), right: Math.max(box.right, b.right), bottom: Math.max(box.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
      }
      if (box) r = { ...box, width: box.right - box.left, height: box.bottom - box.top };
    }
    if (r.width < 2 || r.height < 2) continue;
    if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) continue; // checked when scrolled into view
    // Skip text that something else covers (e.g. content scrolled under the sticky glass header).
    const scope = isSvgText ? el.closest('svg') : el;
    const cx = (r.left + r.right) / 2;
    const covered = [r.top + 1, (r.top + r.bottom) / 2, r.bottom - 1].some((py) => {
      const hit = document.elementFromPoint(cx, py);
      return !hit || !(scope.contains(hit) || hit.contains(scope));
    });
    if (covered) continue;
    const color = parse(isSvgText ? cs.fill : (cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color && !cs.webkitTextFillColor.includes('0, 0, 0, 0') ? cs.webkitTextFillColor : cs.color));
    if (!color || color[3] === 0) continue;
    // Font size in CSS px as rendered (SVG labels are scaled by the viewBox).
    let size = parseFloat(cs.fontSize);
    if (isSvgText) { const ctm = el.getScreenCTM(); if (ctm) size *= Math.sqrt(Math.abs(ctm.a * ctm.d - ctm.b * ctm.c)); }
    items.push({
      x: r.left, y: r.top, w: r.width, h: r.height,
      color, size, weight: Number(cs.fontWeight) || 400, svg: isSvgText,
      where: describe(el), text: own.replace(/\s+/g, ' ').slice(0, 60),
    });
  }
  return items;
}

const HIDE_TEXT = `*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; caret-color: transparent !important; }
svg text, svg tspan { fill: transparent !important; stroke: transparent !important; }
*, *::before, *::after { transition: none !important; animation: none !important; }`;

async function run() {
  const exe = findChrome();
  if (!exe) { console.error('check-contrast: no Chrome found (set CHROME=...)'); process.exit(2); }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: exe, args: ['--force-color-profile=srgb', '--disable-lcd-text'] });
  const failures = [];
  let checked = 0;
  fs.mkdirSync(OUT, { recursive: true });
  try {
    for (const pg of PAGES) {
      for (const mode of MODES) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', contrast: mode.contrast });
        await ctx.addInitScript((theme) => { try { localStorage.setItem('theme', theme);  } catch {} }, mode.theme);
        const page = await ctx.newPage();
        await page.goto(base + pg, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        // Bring lazy and reveal-on-scroll content in, then return to the top.
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
        await page.waitForTimeout(600);
        // Check one viewport at a time: a full-page screenshot resizes the viewport, which moves
        // anything sized in vh and puts the recorded boxes over the wrong pixels.
        await page.addStyleTag({ content: HIDE_TEXT });
        await page.evaluate(() => { const s = [...document.querySelectorAll('style')].pop(); s.id = 'qw-hide-text'; s.disabled = true; });
        const docH = await page.evaluate(() => document.documentElement.scrollHeight);
        const tag = `${pg.replace(/\W+/g, '_') || 'home'}-${mode.name.replace('+', '-')}`;
        for (let y = 0, n = 0; y < docH; y += 800, n++) {
          await page.evaluate((yy) => scrollTo(0, yy), y);
          await page.waitForTimeout(250);
          const items = await page.evaluate(collectText);
          await page.evaluate(() => { document.getElementById('qw-hide-text').disabled = false; });
          await page.waitForTimeout(60);
          const png = await page.screenshot();
          await page.evaluate(() => { document.getElementById('qw-hide-text').disabled = true; });
          if (argv.includes('--keep-shots')) fs.writeFileSync(path.join(OUT, `${tag}-${n}.png`), png);
          const img = decodePng(png);
          const scale = img.width / 1280;
          for (const it of items) {
            const x0 = Math.max(0, Math.floor(it.x * scale)), y0 = Math.max(0, Math.floor(it.y * scale));
            const x1 = Math.min(img.width - 1, Math.ceil((it.x + it.w) * scale)), y1 = Math.min(img.height - 1, Math.ceil((it.y + it.h) * scale));
            if (x1 <= x0 || y1 <= y0) continue;
            const ratios = [];
            const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 400)));
            for (let yy = y0; yy <= y1; yy += step) for (let x = x0; x <= x1; x += step) {
              const i = (yy * img.width + x) * 3;
              const bg = [img.rgb[i], img.rgb[i + 1], img.rgb[i + 2]];
              const a = it.color[3];
              const fg = [0, 1, 2].map((k) => it.color[k] * a + bg[k] * (1 - a));
              ratios.push(ratio(fg, bg));
            }
            ratios.sort((p, q) => p - q);
            // HTML text: 10th percentile, so only stray edge pixels are ignored. Figure labels sit on faces that
            // thin edge strokes cross; judge them against the face (40th percentile), the strokes are not their background.
            const worst = ratios[Math.floor(ratios.length * (it.svg ? 0.4 : 0.1))];
            const large = it.size >= 24 || (it.size >= 18.66 && it.weight >= 700);
            const need = it.svg ? 4.5 : large ? 3 : 4.5;
            checked++;
            if (worst + 0.005 < need) {
              failures.push({ page: pg, mode: mode.name, where: it.where, text: it.text, ratio: Math.round(worst * 100) / 100, need, size: Math.round(it.size * 10) / 10 });
            }
          }
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  const keyOf = (f) => `${f.page} | ${f.mode} | ${f.where} | ${f.text}`;
  const worstBy = new Map();
  for (const f of failures) { const k = keyOf(f); if (!worstBy.has(k) || worstBy.get(k).ratio > f.ratio) worstBy.set(k, f); }
  const uniq = [...worstBy.values()];
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ checked, failures: uniq }, null, 2));
  if (argv.includes('--update-baseline')) {
    fs.writeFileSync(BASELINE, JSON.stringify(uniq.map(keyOf).sort(), null, 2) + '\n');
    console.log(`check-contrast: baseline written with ${uniq.length} known issue(s)`);
    return 0;
  }
  const known = new Set(fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : []);
  const fresh = uniq.filter((f) => !known.has(keyOf(f)));
  for (const f of fresh) console.log(`FAIL ${f.page} [${f.mode}] ${f.ratio}:1 < ${f.need}:1  ${f.where}  "${f.text}" (${f.size}px)`);
  const fixed = [...known].filter((k) => !uniq.some((f) => keyOf(f) === k)).length;
  console.log(`check-contrast: ${checked} text checks, ${fresh.length} new failure(s), ${uniq.length - fresh.length} known (baseline)` +
    (fixed ? `; ${fixed} baseline issue(s) now fixed, run --update-baseline` : '') + `. Report: out/contrast/report.json`);
  return fresh.length ? 1 : 0;
}

run().then((code) => process.exit(code), (e) => { console.error(e); process.exit(2); });
