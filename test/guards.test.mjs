import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
fs.mkdirSync(path.join(dir, '.claude'));
fs.writeFileSync(path.join(dir, '.claude', 'release-guard.json'), JSON.stringify({ deployCommands: ['wrangler deploy'], generated: [{ match: '^figures/.*\\.svg$', rebuild: 'npm run build:figures' }] }));
const page = '<p>hello</p>\n<!-- GENERATED:fig:START --><svg></svg><!-- GENERATED:fig:END -->\n';
fs.writeFileSync(path.join(dir, 'index.html'), page);
spawnSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x'], { cwd: dir });

const decide = (hook, tool_name, tool_input) => {
  const r = spawnSync(process.execPath, [path.resolve('.claude/hooks', hook)], { encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: dir }, input: JSON.stringify({ tool_name, tool_input }) });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : undefined;
};

for (const [command, want] of [
  ['git push origin main', 'ask'], ['git add . && git push origin HEAD:main', 'ask'], ['git -C /x push -u origin main', 'ask'],
  ['git push', 'ask'], ['git push --force origin feat/x', 'ask'], ['git push origin :old', 'ask'], ['npx wrangler deploy', 'ask'],
  ['gh pr merge 6 --squash', 'ask'], ['gh api -X PUT repos/o/r/pulls/6/merge', 'ask'],
  ['git push origin feat/main-menu', undefined], ['git push -u origin feat/x', undefined], ['gh pr view 6', undefined], ['npx wrangler versions upload', undefined],
]) test(`release guard: ${command} -> ${want || 'passes'}`, () => assert.equal(decide('guard-release.mjs', 'Bash', { command }), want));

for (const [tool, input, want] of [
  ['merge_pull_request', { pullNumber: 1 }, 'ask'], ['push_files', { branch: 'main' }, 'ask'], ['create_or_update_file', { path: 'a' }, 'ask'], ['push_files', { branch: 'feat/x' }, undefined],
]) test(`release guard: MCP ${tool} ${JSON.stringify(input)} -> ${want || 'passes'}`, () => assert.equal(decide('guard-release.mjs', `mcp__github__${tool}`, input), want));

const file_path = path.join(dir, 'index.html');
for (const [name, input, want] of [
  ['edit outside the block passes', { file_path, old_string: 'hello', new_string: 'hi' }, undefined],
  ['edit inside the block is denied', { file_path, old_string: '<svg></svg>', new_string: '' }, 'deny'],
  ['whole write that keeps the block passes', { file_path, content: page.replace('hello', 'hi') }, undefined],
  ['whole write that drops the block is denied', { file_path, content: '<p>hi</p>' }, 'deny'],
  ['generated file is denied', { file_path: path.join(dir, 'figures', 'a.svg'), content: '' }, 'deny'],
]) test(`generated guard: ${name}`, () => assert.equal(decide('guard-generated.mjs', 'Edit', input), want));
