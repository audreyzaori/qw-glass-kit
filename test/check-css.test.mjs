import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const TOOL = path.resolve('tools/check-css.mjs');
function lint(files, ...flags) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'css-'));
  const write = (fl) => { for (const [n, c] of Object.entries(fl)) fs.writeFileSync(path.join(dir, n), c); };
  write(files);
  const run = (...f) => spawnSync(process.execPath, [TOOL, dir, ...f], { cwd: dir, encoding: 'utf8' });
  return { dir, write, run, first: run(...flags) };
}

test('bare :hover fails', () => {
  const r = lint({ 'a.css': 'a:hover{color:red}' }).first;
  assert.equal(r.status, 1); assert.match(r.stdout, /css-bare-hover/);
});
test(':hover inside @media (hover: hover) passes', () => {
  assert.equal(lint({ 'a.css': '@media (hover: hover){a:hover{color:red}}' }).first.status, 0);
});
test('px font-size and px media query fail', () => {
  const r = lint({ 'a.css': 'p{font-size:12px}\n@media (min-width: 600px){p{color:red}}' }).first;
  assert.equal(r.status, 1); assert.match(r.stdout, /css-px-font/); assert.match(r.stdout, /css-px-media/);
});
test('baseline hides old errors but not a new identical one', () => {
  const t = lint({ 'a.css': 'p{font-size:12px}\nq{font-size:12px}' });
  assert.equal(t.run('--update-baseline').status, 0);
  assert.equal(t.run().status, 0);
  t.write({ 'a.css': 'p{font-size:12px}\nq{font-size:12px}\nr{font-size:12px}' });
  const r = t.run();
  assert.equal(r.status, 1); assert.match(r.stdout, /1 new error/);
});
test('i18n key missing in a language fails', () => {
  const r = lint({ 'i18n.js': "window.__I18N={en:{a:'x'},es:{}};" }).first;
  assert.equal(r.status, 1); assert.match(r.stdout, /i18n-parity/);
});
test('text under 12px fails', () => {
  const r = lint({ 'a.css': 'p{font-size:.7rem}\nq{font-size:0.75rem}' }).first;
  assert.equal(r.status, 1); assert.match(r.stdout, /css-tiny-font/); assert.match(r.stdout, /1 new error/);
});
