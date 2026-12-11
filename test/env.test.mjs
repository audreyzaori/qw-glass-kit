import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { serve } from '../tools/lib/env.mjs';

// Raw request: fetch() normalises "/../" and "%" away before sending.
const get = (port, p) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: p }, (r) => {
    let body = ''; r.on('data', (c) => (body += c)); r.on('end', () => resolve({ status: r.statusCode, body }));
  }).on('error', reject);
});

test('serve: files, index.html, sibling-prefix escape, bad escape', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'env-'));
  const root = path.join(base, 'site'); const evil = path.join(base, 'site-evil');
  fs.mkdirSync(path.join(root, 'dir'), { recursive: true }); fs.mkdirSync(evil);
  fs.writeFileSync(path.join(root, 'a.txt'), 'hello');
  fs.writeFileSync(path.join(root, 'dir', 'index.html'), '<p>idx</p>');
  fs.writeFileSync(path.join(evil, 'secret.txt'), 'secret');
  const s = await serve(root); const port = s.address().port;
  try {
    assert.deepEqual(await get(port, '/a.txt'), { status: 200, body: 'hello' });
    assert.equal((await get(port, '/dir/')).body, '<p>idx</p>');
    assert.equal((await get(port, '/../site-evil/secret.txt')).status, 404);
    assert.equal((await get(port, '/%')).status, 400);
    assert.equal((await get(port, '/a.txt')).status, 200); // server still alive
  } finally { s.close(); }
});
