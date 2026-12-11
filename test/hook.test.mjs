import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const HOOK = path.resolve('.claude/hooks/post-edit-lint.mjs');
function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-'));
  fs.mkdirSync(path.join(dir, 'tools'));
  fs.copyFileSync('tools/check-css.mjs', path.join(dir, 'tools', 'check-css.mjs'));
  for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), c);
  return dir;
}
const runHook = (dir) => spawnSync(process.execPath, [HOOK], {
  cwd: dir, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  input: JSON.stringify({ tool_input: { file_path: path.join(dir, 'a.css') } }),
});

test('real lint errors block with exit 2', () => {
  const r = runHook(project({ 'a.css': 'p{font-size:12px}' }));
  assert.equal(r.status, 2); assert.match(r.stderr, /css-px-font/);
});
test('a crashing check does not block or claim lint errors', () => {
  const r = runHook(project({ 'a.css': 'p{color:red}', 'css-baseline.json': '{not json' }));
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stderr, /found new problems/);
  assert.match(r.stderr, /did not run cleanly/);
});
