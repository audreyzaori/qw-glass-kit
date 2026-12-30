#!/usr/bin/env node
// PreToolUse(Edit|Write|MultiEdit): generated files and blocks are rebuilt, never edited by hand.
// Files: .claude/release-guard.json  "generated": [{ "match": "^site/figures/.*\\.svg$", "rebuild": "npm run build:figures" }]
// Blocks: anything between <!-- GENERATED:name:START --> and <!-- GENERATED:name:END -->.
import fs from 'node:fs';
import path from 'node:path';
import { answer, config, readCall, root } from './lib.mjs';

const { input } = await readCall();
const abs = path.resolve(root, String(input.file_path || ''));
const file = path.relative(root, abs).replace(/\\/g, '/');
const rule = config().generated.find((g) => new RegExp(g.match).test(file));

const blocks = (text) => [...text.matchAll(/<!-- GENERATED:([\w-]+):START -->[\s\S]*?<!-- GENERATED:\1:END -->/g)].map((m) => ({ name: m[1], text: m[0], from: m.index, to: m.index + m[0].length }));

if (rule) {
  answer('deny', `${file} is generated. Change its source and run: ${rule.rebuild}`);
} else if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
  const now = fs.readFileSync(abs, 'utf8');
  const mine = blocks(now);
  let hit;
  if (typeof input.content === 'string') {
    // A whole-file write is fine as long as every block survives unchanged.
    hit = mine.find((b) => !input.content.includes(b.text));
  } else {
    for (const { old_string: old } of input.edits || [input]) {
      if (!old) continue;
      for (let at = now.indexOf(old); at >= 0 && !hit; at = now.indexOf(old, at + 1)) hit = mine.find((b) => at < b.to && at + old.length > b.from);
    }
  }
  if (hit) answer('deny', `${file}: the block GENERATED:${hit.name} is generated. Edit outside it, or change its source and rebuild.`);
}
