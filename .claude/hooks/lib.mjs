// Shared by the hooks: read the tool call from stdin, read .claude/release-guard.json, answer.
import fs from 'node:fs';
import path from 'node:path';

export const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

export async function readCall() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try { const c = JSON.parse(raw); return { tool: c.tool_name || '', input: c.tool_input || {} }; } catch { process.exit(0); }
}

export function config() {
  const defaults = { branches: ['main'], deployCommands: [], why: 'A push to this branch goes live', generated: [] };
  try { return { ...defaults, ...JSON.parse(fs.readFileSync(path.join(root, '.claude', 'release-guard.json'), 'utf8')) }; } catch { return defaults; }
}

export function answer(permissionDecision, permissionDecisionReason) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } }));
}
