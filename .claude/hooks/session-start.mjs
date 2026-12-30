#!/usr/bin/env node
// SessionStart: the facts that usually get forgotten. Branch, stale main, and which pushes go live.
import { execSync } from 'node:child_process';
import { config, root } from './lib.mjs';

const git = (args) => { try { return execSync(`git ${args}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).toString().trim(); } catch { return ''; } };
const { branches, why } = config();
const behind = Number(git(`rev-list --count HEAD..origin/${branches[0]}`) || 0);
const dirty = git('status --porcelain --untracked-files=no').split('\n').filter(Boolean).length;
const lines = [
  `Branch: ${git('rev-parse --abbrev-ref HEAD') || 'unknown'}, ${dirty} modified tracked file(s).${behind ? ` origin/${branches[0]} is ${behind} commit(s) ahead as of the last fetch: run git fetch first.` : ''}`,
  `${why}: merge or push to ${branches.join(' or ')} only with the owner's go-ahead for this release.`,
  'Interface rules and the plan-to-live workflow are in the glass-kit skill.',
];
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join('\n') } }));
