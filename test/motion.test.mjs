import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findChrome, serve } from '../tools/lib/env.mjs';

const exe = findChrome();
const opts = { skip: !exe && 'no Chrome' };
let server, browser, base;
test.before(async () => { if (!exe) return; server = await serve('.'); base = `http://127.0.0.1:${server.address().port}`; browser = await chromium.launch({ executablePath: exe }); });
test.after(async () => { await browser?.close(); server?.close(); });
const open = async (url, ctx = {}) => {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference', ...ctx })).newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(base + url);
  return page;
};
// Opacity of everything that motion hides or dims before its entrance.
const unfinished = (page) => page.evaluate(() => [...document.querySelectorAll('.qw-reveal, .qw-words > span, .qw-scene-steps > li, .qw-scene-result, .qw-scene-fig [data-qw-at], .qw-scene-fig [data-qw-draw]')].filter((e) => getComputedStyle(e).opacity !== '1').length);

test('reduced motion shows the finished page and never advances', opts, async () => {
  const p = await open('/demo/motion.html', { reducedMotion: 'reduce' });
  assert.equal(await unfinished(p), 0);
  assert.equal(await p.locator('.is-live').count(), await p.locator('.qw-depth').count()); // only the static seam
  assert.equal(await p.getAttribute('[data-steps] [data-qw-autoplay]', 'aria-pressed'), 'false');
  assert.deepEqual(p.errors, []);
});
test('without JavaScript everything is visible', opts, async () => {
  const p = await open('/demo/motion.html', { javaScriptEnabled: false });
  for (const s of ['.qw-reveal', '.qw-scene-result', '.qw-dots svg']) assert.ok(await p.locator(s).first().isVisible(), s);
});
test('the motion pause finishes the scene at once, and is remembered', opts, async () => {
  const p = await open('/demo/motion.html');
  assert.ok(await unfinished(p) > 0);
  await p.click('[data-motion-toggle]');
  await p.waitForTimeout(600);
  assert.equal(await unfinished(p), 0);
  assert.equal(await p.locator('.qw-scene.is-live').count(), 0);
  await p.reload();
  assert.equal(await p.getAttribute('[data-motion-toggle]', 'aria-pressed'), 'true');
  assert.equal(await unfinished(p), 0);
});
test('the scene walks through its steps and ends on the result', opts, async () => {
  const p = await open('/demo/motion.html');
  const at = async (f) => { await p.evaluate((k) => { const s = document.querySelector('.qw-scene'); scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * k); }, f); await p.waitForTimeout(150);
    return p.evaluate(() => (document.querySelector('.qw-scene').classList.contains('is-done') ? 'done' : [...document.querySelectorAll('[data-qw-step]')].findIndex((s) => s.classList.contains('is-on')))); };
  assert.deepEqual([await at(0.1), await at(0.35), await at(0.6), await at(0.95), await at(0.1)], [0, 1, 2, 'done', 0]);
});
test('picking a stage locks it, picking it again unlocks', opts, async () => {
  const p = await open('/demo/motion.html');
  const third = p.locator('[data-qw-stage]').nth(2);
  await third.click();
  assert.equal(await third.getAttribute('aria-pressed'), 'true');
  assert.equal(await p.locator('.qw-steps-cards > .is-focus').count(), 1);
  await third.click();
  assert.equal(await third.getAttribute('aria-pressed'), 'false');
});
test('the pill follows the pointer and returns to the active item', opts, async () => {
  const p = await open('/demo/');
  const gap = () => p.evaluate(() => { const n = document.querySelector('.qw-segnav'); return Math.round(n.querySelector('.qw-pill').getBoundingClientRect().left - n.querySelector('[aria-current]').getBoundingClientRect().left); });
  await p.waitForTimeout(700);
  assert.equal(await gap(), 0);
  await p.hover('.qw-segnav a:last-child'); await p.waitForTimeout(700);
  assert.ok(await gap() > 100);
  await p.mouse.move(640, 600); await p.waitForTimeout(700);
  assert.equal(await gap(), 0);
});
test('shortcuts: one open at a time, Escape closes and returns focus', opts, async () => {
  const p = await open('/demo/');
  const s = p.locator('.qw-glass-bar summary');
  await s.nth(0).click(); await s.nth(1).click();
  assert.equal(await p.locator('.qw-glass-bar details[open]').count(), 1);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.qw-glass-bar details[open]').count(), 0);
  assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Builders');
});
test('the bar collapses to the menu button when its content does not fit', opts, async () => {
  const p = await open('/demo/', { viewport: { width: 800, height: 700 } });
  assert.ok(await p.locator('[data-qw-menu-toggle]').isVisible());
  await p.click('[data-qw-menu-toggle]');
  await p.setViewportSize({ width: 1280, height: 700 });
  await p.waitForTimeout(200);
  assert.equal(await p.locator('[data-qw-menu-toggle]').isVisible(), false);
  assert.equal(await p.getAttribute('[data-qw-menu-toggle]', 'aria-expanded'), 'false');
});
test('filter: updates deck, status and URL, and the URL restores it', opts, async () => {
  const p = await open('/demo/');
  await p.click('[data-qw-filter="ops"]');
  await p.waitForTimeout(200);
  assert.equal(await p.textContent('[data-qw-deck-counter]'), '1 / 2');
  assert.equal(await p.textContent('[data-qw-filter-status]'), 'Showing 2 in Operations');
  await p.goto(`${base}/demo/?filter=software`);
  assert.equal(await p.textContent('[data-qw-deck-counter]'), '1 / 1');
});
test('deck: figures load only on approach, arrows move', opts, async () => {
  const p = await open('/demo/', { viewport: { width: 1280, height: 300 } });
  const waiting = () => p.locator('[data-qw-src]').count();
  await p.evaluate(() => document.getElementById('deck').scrollIntoView());
  await p.waitForTimeout(500);
  assert.equal(await waiting(), 2);
  await p.click('[data-qw-deck-next]'); await p.waitForTimeout(900);
  assert.equal(await p.textContent('[data-qw-deck-counter]'), '2 / 4');
  assert.equal(await waiting(), 1);
});
test('every canvas has drawn something', opts, async () => {
  const p = await open('/demo/motion.html', { reducedMotion: 'reduce' });
  const blank = await p.evaluate(() => [...document.querySelectorAll('canvas')].filter((c) => c.clientWidth && !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(Boolean)).length);
  assert.equal(blank, 0);
});
