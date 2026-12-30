#!/usr/bin/env node
// PreToolUse(Bash and GitHub MCP writes): anything that reaches a live branch or deploys asks first.
// It asks instead of blocking, so an approved release still goes through. A reminder, not a security boundary:
// branch protection on GitHub is what enforces it.
// Configure in .claude/release-guard.json: branches, deployCommands (plain text, e.g. "wrangler deploy"), why.
import { execSync } from 'node:child_process';
import { answer, config, readCall, root } from './lib.mjs';

const { tool, input } = await readCall();
const { branches, deployCommands, why } = config();
const reasons = [];
const live = (ref) => branches.includes(ref.replace(/^\+/, '').split(':').pop().replace(/^refs\/heads\//, ''));

if (tool === 'Bash') {
  // Split on shell separators so "git add . && git push" is still caught.
  for (const part of String(input.command || '').split(/&&|\|\||[;\n|&]/)) {
    const p = part.trim().replace(/\s+/g, ' ');
    const cmd = deployCommands.find((d) => p.includes(d));
    if (cmd) reasons.push(`"${cmd}" deploys`);
    if (/\bgh pr merge\b/.test(p) || /\bgh api\b.*\/pulls\/\d+\/(merge|ccr\/auto_merge)\b/.test(p)) reasons.push('this merges a pull request');
    const m = p.match(/\bgit\b(?: -[cC] \S+| --?[\w-]+(?:=\S+)?)* push\b(.*)$/);
    if (!m) continue;
    const args = m[1].trim().split(' ').filter(Boolean);
    const flags = args.filter((a) => a.startsWith('-'));
    const refs = args.filter((a) => !a.startsWith('-')).slice(1); // the first one is the remote
    if (flags.some((a) => /^(-f|--force|--force-with-lease.*|--mirror|--all|--delete|-d)$/.test(a)) || refs.some((r) => /^[+:]/.test(r))) {
      reasons.push('this push can rewrite or delete remote branches');
    } else if (refs.some(live)) {
      reasons.push(`this pushes to ${branches.join(' or ')}`);
    } else if (!refs.length || refs.includes('HEAD')) {
      let branch = '';
      try { branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
      if (!branch || branches.includes(branch)) reasons.push(`a bare push from ${branch || 'an unknown branch'} would update it`);
    }
  }
} else {
  const name = tool.split('__').pop();
  if (name === 'merge_pull_request') reasons.push('this merges a pull request');
  if (/^(push_files|create_or_update_file|delete_file)$/.test(name) && (!input.branch || live(input.branch))) reasons.push(`this writes to ${input.branch || 'the default branch'}`);
}

if (reasons.length) answer('ask', `${why}: ${[...new Set(reasons)].join('; ')}. Continue only if the owner approved this release.`);
