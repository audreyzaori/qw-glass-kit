import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { findChrome } from '../tools/lib/env.mjs';

for (const tool of ['check-mobile', 'check-contrast']) {
  test(`${tool}: a page that returns 404 exits 2`, { skip: !findChrome() && 'no Chrome' }, () => {
    const r = spawnSync(process.execPath, [`tools/${tool}.mjs`, '--root', 'demo', '--pages', '/nope/'], { encoding: 'utf8', timeout: 90000 });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, /did not load/);
  });
}
