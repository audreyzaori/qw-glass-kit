# qw-glass-kit Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the correctness, accessibility and false-green problems found in the 2026-12-10 ponytail review of qw-glass-kit, and add the first tests.

**Architecture:** Pull the duplicated server and Chrome lookup into one shared module with a safe path guard. Make the checkers fail loudly. Fix the three small behaviour bugs in `src/glass.js`. Tests use `node:test` and run Chrome-dependent cases only when Chrome is found.

**Tech Stack:** Node >= 20 ESM (`.mjs`), `node:test`, `playwright-core` (already a devDependency). No runtime dependencies are added.

**Spec:** The review report in the conversation of 2026-12-10 (findings 1-10 and the Lean list). No spec file exists.

## Global Constraints

- Keep it dependency-free at runtime: no frameworks, no build step (`CLAUDE.md`).
- `src/glass.js` stays a single IIFE exposing `window.qwGlassKit = { qwDock, qwTheme, qwSwitch, qwGlassBar, qwMenu }`.
- Checker exit codes: 0 = clean, 1 = issues found, 2 = tool could not run (no Chrome, page not found).
- `npm run check` must still print `0 new error(s)` on this repo.
- No new dependencies. Use `node:test` and `node:assert/strict`.

## Review Focus

- A `--pages` path that returns 404 must make check-mobile and check-contrast exit 2, not 0 (Task 2).
- `/site-evil/x` must not be served when the root is `/site`, and `GET /%` must give 400, not crash (Task 1).
- A baseline holding one `font-size: 12px` in a file must still fail a second one in that file (Task 3).
- A crash in `check-css.mjs` (exit 1 with no `ERROR` lines) must not be sent to Claude as lint errors (Task 4).
- Pointer leaves while focus is inside the carousel: autoplay must stay paused (Task 5).
- `qwSwitch` buttons with no `value` must press only the clicked one (Task 5).

---

### Task 1: Shared checker environment (`tools/lib/env.mjs`)

**Files:**
- Create: `tools/lib/env.mjs`, `test/env.test.mjs`
- Modify: `tools/check-mobile.mjs:L28-47` and `tools/check-contrast.mjs:L34-62` (replace local copies with imports)

**Interfaces:**
- Produces: `findChrome(): string | undefined` (honours `CHROME`, `CHROME_BIN`, Playwright cache, system Chrome); `serve(root: string): Promise<http.Server>` (127.0.0.1, port 0); `MIME: Record<string,string>`.

- [ ] **Step 1: Write failing tests** in `test/env.test.mjs`: `serve(tmpdir)` with a sibling folder `<tmp>-evil/secret.txt`; assert `GET /../<tmp-basename>-evil/secret.txt` returns 404; `GET /%` returns 400; `GET /a.txt` returns 200 with the file body; `GET /dir/` serves `dir/index.html`.
- [ ] **Step 2: Run** `node --test test/env.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `tools/lib/env.mjs` by moving the existing `findChrome`, `MIME` and `serve` bodies from `tools/check-contrast.mjs` (it is the superset). Change the guard to `const rel = path.relative(root, f); if (rel.startsWith('..') || path.isAbsolute(rel)) -> 404`. Wrap `decodeURIComponent` in try/catch and answer 400.
- [ ] **Step 4: Replace** the local copies in both checkers with `import { findChrome, serve } from './lib/env.mjs'`. Call `serve(SITE)`.
- [ ] **Step 5: Run** `node --test test/env.test.mjs`. Expected: PASS. Then `npm run check`. Expected: `0 new error(s)`.
- [ ] **Step 6: Commit** `refactor: share checker server and chrome lookup, fix path guard`

### Task 2: Checkers fail on a missing page

**Files:**
- Modify: `tools/check-mobile.mjs:L97`, `tools/check-contrast.mjs:L153`
- Test: `test/missing-page.test.mjs`

**Interfaces:**
- Consumes: `findChrome`, `serve` from Task 1.

- [ ] **Step 1: Write failing test.** If `findChrome()` is undefined, `t.skip()`. Otherwise spawn each of `tools/check-mobile.mjs` and `tools/check-contrast.mjs` with `--root demo --pages /nope/`. Assert `status === 2` and stderr matches `/404/`.
- [ ] **Step 2: Run** `node --test test/missing-page.test.mjs`. Expected: FAIL (status 0).
- [ ] **Step 3: Implement** in both files: `const res = await page.goto(...)`; if `!res || !res.ok()`, print `check-<name>: ${pg} returned ${res?.status()}` to stderr and `process.exit(2)`. Make sure the browser and server are closed first (use the existing `finally`, or set `process.exitCode` and break).
- [ ] **Step 4: Run the test.** Expected: PASS. Then `npm run check:mobile`. Expected: unchanged result for `/demo/`.
- [ ] **Step 5: Commit** `fix: checkers exit 2 when a page does not load`

### Task 3: check-css baseline counts, cleanup and tests

**Files:**
- Modify: `tools/check-css.mjs` (header L2-3; i18n block L72-90; baseline block L121-135)
- Create: `test/check-css.test.mjs`
- Delete from `tools/check-mobile.mjs`: the empty `addInitScript` line.

**Interfaces:**
- Produces: `css-baseline.json` format changes from `string[]` to `Record<string, number>` (error key without line number, mapped to its count). A legacy array is read as count 1 per key.

- [ ] **Step 1: Write failing tests.** Each test makes a temp dir, writes files, runs `node tools/check-css.mjs <tmp>` with `cwd: tmp`, and asserts the exit status and stdout.
  - `bare :hover fails`: `a:hover{color:red}` gives status 1 and `css-bare-hover`.
  - `wrapped :hover passes`: `@media (hover: hover){a:hover{color:red}}` gives status 0.
  - `px font-size and px media fail`.
  - `baseline masks old, not new`: write two 12px declarations, run `--update-baseline`, add a third, run again; expect status 1 and one new error.
  - `i18n key missing in a language fails` (an `i18n.js` that sets `window.__I18N={en:{a:'x'},es:{}}`).
- [ ] **Step 2: Run** `node --test test/check-css.test.mjs`. Expected: the baseline test fails, the rest pass.
- [ ] **Step 3: Implement the baseline change.** Count errors per `keyOf`. `--update-baseline` writes the counts. Filtering keeps the first `known[key]` occurrences of each key and reports the rest as new. Fix the `old` and `fixed` counters to use the counts.
- [ ] **Step 4: Remove dead code.** Delete the `else if (false) { ... }` block and the single-item `for (const name of ['__I18N'])` loop (inline it). Replace the `site/i18n.js` labels with `rel(i18nFile)`. Fix the header lines to name `tools/check-css.mjs` only.
- [ ] **Step 5: Run** `node --test test/check-css.test.mjs` (PASS) and `npm run check` (`0 new error(s)`).
- [ ] **Step 6: Commit** `fix: baseline counts duplicates; test and tidy check-css`

### Task 4: Hook only blocks on real lint errors

**Files:**
- Modify: `.claude/hooks/post-edit-lint.mjs:L17-21`
- Test: `test/hook.test.mjs`

- [ ] **Step 1: Write failing tests.** Spawn the hook with JSON on stdin `{"tool_input":{"file_path":"x.css"}}` and `CLAUDE_PROJECT_DIR` set to a temp project containing a copy of `tools/` and a bad CSS file. Assert exit 2 and that stderr contains `css-px-font`. Second case: a temp project whose `css-baseline.json` is `{not json`. Assert exit 0 and a stderr warning that does not contain "found new problems".
- [ ] **Step 2: Run.** Expected: the second case FAILS (exit 2).
- [ ] **Step 3: Implement.** Block (exit 2) only when `r.status === 1 && /^ERROR /m.test(r.stdout)`. For any other non-zero status, or `r.error` or a null status, write one line to stderr, `post-edit-lint: check-css did not run cleanly (<status|error>)`, and exit 0.
- [ ] **Step 4: Run** `node --test test/hook.test.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `fix: lint hook ignores crashes and timeouts`

### Task 5: `glass.js` behaviour fixes

**Files:**
- Modify: `src/glass.js` (qwDock L47-52, qwTheme.restore L65-68, qwSwitch L74-77); header size note "~2 KB" becomes "~6 KB"
- Test: `test/glass.test.mjs` (Playwright, skipped without Chrome)

**Interfaces:**
- Consumes: `findChrome`, `serve` (Task 1).
- Produces: unchanged public API. Internal `schedule()` derives `paused = userPaused || pointerIn || focusIn || document.hidden`.

- [ ] **Step 1: Write failing tests.** Load `/demo/` through `serve('.')` (repo root) in a page with `reducedMotion: 'no-preference'`.
  - `autoplay stays paused while focus is inside after pointer leaves`: focus a tab, dispatch `pointerenter` then `pointerleave` on the carousel, wait `autoplayMs + 500`, assert the selected tab did not change.
  - `visibility change does not clear a hover pause`: dispatch `pointerenter`, then fake `visibilitychange` with `document.hidden = false`, and assert `qw-is-autoplaying` is not on the root.
  - `valueless switch presses only the clicked button`: build a group of 3 buttons with no `value`, call `qwSwitch`, click the second, assert the `aria-pressed` values are `false,true,false`.
  - `invalid stored theme falls back`: set `localStorage.theme='foo'`, call `qwTheme.restore()`, assert `data-theme` is `light` or `dark`.
- [ ] **Step 2: Run** `node --test test/glass.test.mjs`. Expected: all four FAIL.
- [ ] **Step 3: Implement.**
  - In `qwDock`, replace `hoverPaused` with `pointerIn` and `focusIn`. The handlers set only their own flag. `visibilitychange` just calls `schedule()`.
  - In `qwSwitch`, add `const val = (x) => x.value || x.textContent.trim()`. Compare `val(o) === val(b)` and pass `val(b)` to `onChange`.
  - In `qwTheme.restore`, accept the stored value only if it is `'dark'` or `'light'`.
- [ ] **Step 4: Run** `node --test test/glass.test.mjs` (PASS), then `npm run check:mobile` (no new issues).
- [ ] **Step 5: Commit** `fix: carousel pause flags, valueless switch, stored theme validation`

### Task 6: Wire up tests and packaging

**Files:**
- Modify: `package.json`, `CLAUDE.md`

- [ ] **Step 1:** Add the script `"test": "node --test test/"`. Move `playwright-core` to `peerDependencies` with `peerDependenciesMeta: { "playwright-core": { "optional": true } }`, keeping it in `devDependencies` too for local runs.
- [ ] **Step 2:** In `CLAUDE.md`, add `npm test` to the "After a change" line.
- [ ] **Step 3: Run** `npm test && npm run check`. Expected: all pass (Chrome tests skipped if there is no Chrome, and the output must say so).
- [ ] **Step 4: Commit** `chore: add npm test, make playwright-core an optional peer`

---

## Self-Review

- **Coverage:** Finding 1 is Task 2. Finding 2 is Task 5. Finding 3 is Task 5. Finding 4 is Task 4. Finding 5 is Task 3. Finding 6 is Task 3. Finding 7 is Task 1. Finding 8 is Task 5. Finding 10 is Task 6. The Lean items are in Tasks 1, 3 and 5. Finding 9 (`:not(:hover)` false alarm, range-syntax media queries) is deliberately left out: it is "do when someone hits it".
- **Types:** `findChrome` and `serve` have the same names and signatures everywhere. The baseline is `Record<string, number>` in Task 3 only.
- **Proportion:** This is 6 tasks for about 10 small fixes, with no code bodies except guard logic that the tests do not pin down.
