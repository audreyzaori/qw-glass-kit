#!/usr/bin/env node
// PostToolUse(Edit|Write|MultiEdit): after a CSS/HTML/JS change, run the fast interface lint on that folder.
// New problems go back to Claude (exit 2) to be fixed in the same turn.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let file = '';
try { file = String(JSON.parse(raw).tool_input?.file_path || ''); } catch { process.exit(0); }
if (!/\.(css|html|js)$/.test(file) || /[\\/](node_modules|\.claude)[\\/]/.test(file)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const r = spawnSync(process.execPath, [path.join(root, 'tools', 'check-css.mjs'), root, '--quiet'], { cwd: root, encoding: 'utf8', timeout: 20000 });
if (r.status === 1 && /^ERROR /m.test(r.stdout)) {
  process.stderr.write(`${r.stdout}\nThe interface lint found new problems after this edit. Fix them (see the glass-kit skill) or explain why they are intended.\n`);
  process.exit(2);
}
// A crash or timeout is a broken tool, not a lint finding: say so, but do not send Claude after it.
if (r.status !== 0) process.stderr.write(`post-edit-lint: check-css did not run cleanly (${r.error ? r.error.message : `exit ${r.status}`})\n`);
process.exit(0);
