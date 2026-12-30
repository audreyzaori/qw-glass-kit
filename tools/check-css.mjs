#!/usr/bin/env node
// Fast interface lint for a static site folder (no browser, < 1 s).
// Usage: node tools/check-css.mjs <dir> [--quiet] [--update-baseline]
//   Exit 1 on any ERROR that is not in css-baseline.json (known debt that predates
//   this check). Fixing a baseline issue is always welcome: rerun with --update-baseline to shrink it.
// Rules (see .claude/skills/glass-kit):
//   css-px-font      font-size must be rem/em/%/clamp of rem (browser text size must scale the site)
//   css-tiny-font    no font-size under 0.75rem (12px)
//   css-px-media     width breakpoints in em, not px
//   css-bare-hover   :hover only inside @media (hover: hover)
//   i18n-parity      (if <dir>/i18n.js defines window.__I18N) every key exists in every language
//   i18n-missing     every data-i18n* key used in a page exists in the first language
//   copy-em-dash     (warning) no em dashes in visible copy
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const SITE = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || '.');
const quiet = process.argv.includes('--quiet');
const errors = [];
const warnings = [];
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', '.git', 'out'].includes(e.name)) walk(p, out); }
    else out.push(p);
  }
  return out;
}
const files = walk(SITE);

// ---------- CSS ----------
for (const f of files.filter((f) => f.endsWith('.css'))) {
  const raw = fs.readFileSync(f, 'utf8');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')); // keep offsets
  for (const m of css.matchAll(/font-size\s*:\s*([^;}]*)/g)) {
    if (/\d(\.\d+)?px/.test(m[1])) errors.push(`${rel(f)}:${lineOf(css, m.index)} css-px-font  font-size: ${m[1].trim()} (use rem)`);
    const rem = m[1].match(/^\s*([\d.]+)rem\s*(!important)?\s*$/);
    if (rem && Number(rem[1]) < 0.75) errors.push(`${rel(f)}:${lineOf(css, m.index)} css-tiny-font  font-size: ${m[1].trim()} (12px floor: 0.75rem)`);
  }
  for (const m of css.matchAll(/@media[^{]*\b(min|max)-width\s*:\s*[\d.]+px/g)) {
    errors.push(`${rel(f)}:${lineOf(css, m.index)} css-px-media  ${m[0].trim()} (use em)`);
  }
  // Track which blocks sit inside @media (hover: hover).
  const stack = [];
  let sel = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      const prelude = sel.trim();
      const hoverMedia = /^@media[^{]*\(\s*hover\s*:\s*hover\s*\)/.test(prelude);
      const inHover = hoverMedia || stack.some((s) => s.hover);
      if (!prelude.startsWith('@') && /:hover\b/.test(prelude) && !inHover) {
        errors.push(`${rel(f)}:${lineOf(css, i)} css-bare-hover  ${prelude.replace(/\s+/g, ' ').slice(0, 80)} (wrap in @media (hover: hover))`);
      }
      stack.push({ hover: hoverMedia });
      sel = '';
    } else if (c === '}') {
      stack.pop();
      sel = '';
    } else if (c === ';' ) {
      sel = '';
    } else sel += c;
  }
}

// ---------- i18n ----------
const i18nFile = path.join(SITE, 'i18n.js'); // optional: window.__I18N = { en, es, ... }
let en = null;
if (fs.existsSync(i18nFile)) {
  const win = {};
  const ctx = { window: win, document: { documentElement: {}, addEventListener() {}, querySelectorAll: () => [] }, localStorage: { getItem() {}, setItem() {} }, navigator: { language: 'en' }, console };
  try {
    vm.runInNewContext(fs.readFileSync(i18nFile, 'utf8'), ctx, { timeout: 2000 });
  } catch (e) {
    errors.push(`${rel(i18nFile)} i18n-load  could not evaluate: ${e.message}`);
  }
  const flat = (o, pre = '', out = new Map()) => {
    for (const [k, v] of Object.entries(o || {})) {
      const key = pre ? `${pre}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, out);
      else out.set(key, Array.isArray(v) ? v.length : v);
    }
    return out;
  };
  const t = win.__I18N;
  if (t) {
    const langs = Object.keys(t).map((l) => [l, flat(t[l])]); // every language must have every key
    const all = new Set(langs.flatMap(([, m]) => [...m.keys()]));
    for (const key of all) {
      const missing = langs.filter(([, m]) => !m.has(key)).map(([l]) => l);
      if (missing.length) errors.push(`${rel(i18nFile)} i18n-parity  __I18N.${key} missing in ${missing.join(', ')}`);
    }
    en = langs[0][1];
  }
}

// ---------- HTML ----------
for (const f of files.filter((f) => f.endsWith('.html'))) {
  const html = fs.readFileSync(f, 'utf8');
  if (en) {
    for (const m of html.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)) {
      const key = m[1];
      if (!en.has(key)) errors.push(`${rel(f)}:${lineOf(html, m.index)} i18n-missing  "${key}" is not in __I18N.en`);
    }
  }
  const visible = html
    .replace(/<!-- (ANATOMY|RENDERS)[\s\S]*?<!-- \1[^>]*END -->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  for (const m of visible.matchAll(/—/g)) {
    warnings.push(`${rel(f)}:${lineOf(visible, m.index)} copy-em-dash  em dash in visible copy (use a comma, colon or period)`);
  }
}

// ---------- baseline ----------
// Known debt is stored as { "<error without line number>": count }. A file may keep the old count
// of an error, but one more of the same kind is new.
const BASELINE = path.join(ROOT, 'css-baseline.json');
const keyOf = (e) => e.replace(/^([^:\s]+):\d+/, '$1'); // drop line numbers, they drift
const tally = (list) => list.reduce((m, e) => m.set(keyOf(e), (m.get(keyOf(e)) || 0) + 1), new Map());
if (process.argv.includes('--update-baseline')) {
  fs.writeFileSync(BASELINE, JSON.stringify(Object.fromEntries([...tally(errors)].sort()), null, 2) + '\n');
  console.log(`check-css: baseline written with ${errors.length} known issue(s)`);
  process.exit(0);
}
const saved = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
const allowed = new Map(Array.isArray(saved) ? saved.map((k) => [k, Infinity]) : Object.entries(saved)); // legacy array: any count
const seen = new Map();
const fresh = errors.filter((e) => { const k = keyOf(e); const n = (seen.get(k) || 0) + 1; seen.set(k, n); return n > (allowed.get(k) || 0); });
const old = errors.length - fresh.length;
const now = tally(errors);
const fixed = [...allowed].filter(([k, n]) => (now.get(k) || 0) < n).length;

const out = [...fresh.map((e) => `ERROR ${e}`), ...(quiet ? [] : warnings.map((w) => `WARN  ${w}`))];
for (const l of out) console.log(l);
console.log(`check-css: ${fresh.length} new error(s), ${old} known (baseline), ${warnings.length} warning(s)` +
  (fixed ? `; ${fixed} baseline issue(s) now fixed, run --update-baseline` : ''));
process.exit(fresh.length ? 1 : 0);
