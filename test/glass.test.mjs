import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findChrome, serve } from '../tools/lib/env.mjs';

const exe = findChrome();
const opts = { skip: !exe && 'no Chrome' };
let server, browser, page;
test.before(async () => {
  if (!exe) return;
  server = await serve('.');
  browser = await chromium.launch({ executablePath: exe });
  const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
  page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/demo/`);
});
test.after(async () => { await browser?.close(); server?.close(); });

// Fresh two-tab carousel with a fast timer, added to the demo page.
const mkDock = () => page.evaluate(() => {
  document.getElementById('t')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="t" data-qw-carousel><div id="d"><button data-qw-autoplay></button>
    <div role="tablist"><button role="tab" aria-selected="true" aria-controls="s0" id="t0">a</button><button role="tab" aria-selected="false" aria-controls="s1" id="t1">b</button></div></div>
    <div id="s0"></div><div id="s1" hidden></div></div>`);
  window.qwGlassKit.qwDock(document.getElementById('d'), { autoplayMs: 200 });
});
const selected = () => page.evaluate(() => document.querySelector('#t [aria-selected="true"]').id);
const fire = (type) => page.evaluate((t) => document.getElementById('t').dispatchEvent(new Event(t)), type);

test('autoplay advances when nothing pauses it', opts, async () => {
  await mkDock(); await page.waitForTimeout(300);
  assert.equal(await selected(), 't1');
});
test('autoplay stays paused while focus is inside, after the pointer leaves', opts, async () => {
  await mkDock();
  await page.focus('#t0'); await fire('pointerenter'); await fire('pointerleave');
  await page.waitForTimeout(600);
  assert.equal(await selected(), 't0');
});
test('page becoming visible does not clear a pointer pause', opts, async () => {
  await mkDock();
  await fire('pointerenter');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await page.evaluate(() => document.getElementById('d').classList.contains('qw-is-autoplaying')), false);
});
test('qwSwitch without value presses only the clicked button', opts, async () => {
  const pressed = await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div id="sw" data-qw-switch="plain"><button aria-pressed="true">A</button><button aria-pressed="false">B</button><button aria-pressed="false">C</button></div>');
    window.qwGlassKit.qwSwitch(document.getElementById('sw'));
    document.querySelectorAll('#sw button')[1].click();
    return [...document.querySelectorAll('#sw button')].map((b) => b.getAttribute('aria-pressed'));
  });
  assert.deepEqual(pressed, ['false', 'true', 'false']);
});
test('an invalid stored theme falls back to light or dark', opts, async () => {
  const t = await page.evaluate(() => { localStorage.setItem('theme', 'foo'); window.qwGlassKit.qwTheme.restore(); return document.documentElement.dataset.theme; });
  assert.match(t, /^(light|dark)$/);
});
