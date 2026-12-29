---
name: glass-kit
description: Use when building or changing UI with qw-glass-kit (qw-* classes, tokens.css, glass.css, glass.js), or when recreating this Liquid Glass GUI in another framework (React, Next.js, Vue, Svelte, Angular, Tailwind, native), or when applying its interface rules (contrast, tap targets, hover, glass transparency, carousels, theme toggle) to a static site.
---

# qw-glass-kit

A Liquid Glass / macOS-window kit for plain HTML sites: `src/tokens.css`, `src/glass.css`, `src/glass.js`. Demo: `demo/index.html`.

**Other frameworks** (React, Next.js, Vue, Svelte, Angular, Astro, Tailwind, native): read [recreate.md](recreate.md) first. It has every token value, component measurement, ARIA contract, behaviour as state, the per-framework mapping and a port checklist.

## Components

| Class | What |
|---|---|
| `.qw-glass-bar` | sticky glass header; `qwGlassBar(el)` adds `.is-scrolled` |
| `.qw-window` + `.qw-titlebar` | macOS-style card: `.qw-traffic-lights` (decorative, `aria-hidden`), `.qw-live-pill`, `.qw-spec-tag` |
| `.qw-switch` | segmented control, `aria-pressed` per button, `qwSwitch(el, cb)` |
| `.qw-btn-primary/-secondary/-on-color` | 44px buttons; `-on-color` is for text on `.qw-color-band` |
| `.qw-dock` | carousel toolbar: `.qw-dock-toggle` (auto-advance) + `role=tablist` of `.qw-dock-tab`; `qwDock(el)` |
| `.qw-arrow` | 44px round glass icon button |
| `.qw-footer` | light footer band |
| `.qw-menu` + `.qw-menu-list` | phone menu behind `.qw-menu-toggle`; `qwMenu(toggle)` handles `aria-expanded`, Escape, link tap, and closing past the breakpoint |
| `.qw-nav-ico` | icon tile before a menu label (inline SVG, accent tint; solid on `aria-current`) |
| `.qw-section-head` | section opener: `.qw-sh-badge` (section icon on an orbit ring), `h2`, `.qw-sh-rule`; `qwSectionHeads()` adds the scroll-in entrance |

## Rules every change keeps

1. **Text contrast** 4.5:1 (3:1 for 24px+ or 18.66px+ bold) in light, dark, and with Increase Contrast. Use the `-ink` tokens for coloured small text (`--accent-ink`, `--signal-ink`), never the fill colours. `--ink-muted` is the lightest body text.
2. **Glass is a surface, not a filter.** Keep glass opacity at or above 0.84 so dark content behind it can't pull text under 4.5:1. Tokens make glass solid under `prefers-contrast: more` and `prefers-reduced-transparency: reduce`. Don't hard-code rgba glass in components; use `--glass-bg`.
3. **On a colour band**, darken behind white text (`rgba(0,0,0,.14)`); a white tint lowers contrast.
4. **Tap targets** at least 44x44px (`--tap`). Prefer no decorative look-alike controls; if kept (traffic lights), they are `aria-hidden`.
5. **Units**: `font-size` in rem, width breakpoints in em, so the browser text size scales the layout.
6. **Hover** only inside `@media (hover: hover)`; touch devices get no sticky hover.
7. **Focus**: visible `:focus-visible` ring (2px accent, 3px offset) on every control. Pair a sticky bar with `html { scroll-padding-top }`.
8. **Toggles keep one name.** `aria-pressed` carries the state; only a decorative icon changes. Never change the label *and* `aria-pressed`. The theme button is the exception: no `aria-pressed`, its label names the action ("Switch to dark theme").
9. **Carousels**: tabs have `aria-controls` to `role=tabpanel` slides; roving tabindex; Arrow/Home/End keys; auto-advance pauses on hover, focus and hidden tab (WCAG 2.2.2) and never runs with reduced motion.
10. **Theme**: restore before first paint (inline script in `<head>`), suppress transitions for the swap frame (`html.qw-theme-switching`).

## Icons and money

25. **Never text alone in a component.** Every component (title bar, card head, button, chip, stat, list row, table head, field label, empty state, notice, menu item) pairs its text with an icon. Inline SVG, one stroke style, `aria-hidden="true"`: the icon supports the words and never replaces them. Same meaning, same icon everywhere. A paragraph inside a component is covered by one icon at its start, not one per sentence.
26. **Money always shows its symbol.** Every amount carries `$` and, where more than one currency can appear, the code: `$14,896.00 USD`, `$18.29 MXN`. That includes totals, unit prices, inputs, placeholders (`$[amount]`), tables and messages. Negative: "− $13,104". Components that talk about money without a figure (receivables, payments, cost, price, margin) use a money icon. Percentages and counts are not money.

## Polish (taste rules from quantumwolf.org)

- No decorative chrome or robotic labels: no fake window dots, no "SPEC //" tags, no uppercase-mono captions. Sentence case.
- No middle dots between items on screen (print only): use a thin divider or chips.
- Negative numbers "− 60%" (minus + no-break space); never negative letter-spacing on big metrics.
- Equal padding on all sides: short-text boxes `width: fit-content`.
- Centre controls and option rows; spread sparse bars (facts, logos) across the full width.
- Title bars stay on one line: drop the secondary part first, then stack. No wrapping mid-bar, no ellipsis.
- Selector highlights are pill-rounded inside a pill track. Logos centred, never in a corner.
- Too much empty space: rearrange elements to lead the eye (move a stat, chip row or figure into the gap) rather than only cutting padding.
- Text alone saturates: pair every text block with a number, chip, icon or small figure.
- Vertical distribution: content spreads evenly top to bottom inside cards and bands; side-by-side columns are centred on each other, no hole above the footer.
- Carousels: one arrow at each edge; clicking the active tab pauses/resumes; ~12 s auto-advance.

## Colour: calm

- Neutrals plus **one** accent blue (dark theme `#2997FF`, light `#0071E3`). No neon, no rainbow or plasma/orange ramps, no extra hues for decoration.
- A warm tone (muted amber, through the `-ink` token for text) is only for signals: a status, a warning, a highlight that means something.
- Colour bands and gradients stay in the accent family (a three-stop deep-blue sweep worked; gold and terracotta were tried and dropped).
- Brand logos and tool icons keep their **full colour**. Desaturating them to calm the page made it look sad; calm the page around them instead.

## Backdrop canvases (decorative motion behind a section)

- Personality behind the content, never instead of it: the section's layout stays exactly as it was, and the drawing uses the accent blue and neutrals only.
- Cards over a live backdrop turn to glass only while the canvas runs (a class like `html.<name>-live` set by the script); a soft scrim sits under the section head. Increase Contrast makes them opaque.
- Reduced motion or the site's motion pause draws the finished frame once. Nothing loops: the animation is tied to scroll or a one-off story and stops a few seconds after scrolling stops (WCAG 2.2.2 then needs no pause control).
- Size the canvas only once it is displayed (see Known quirks) and clamp frame deltas at 0.

## Phones: horizontal to vertical

11. **No sideways scroll.** Wide rows (docks, chips) scroll inside their own container; button rows stack (`.qw-btn-row`).
12. **12px text floor** (`0.75rem`); the lint fails anything smaller.
13. **Touch gets 44px**, mouse keeps compact: size controls up inside `@media (pointer: coarse)`, placed last in the stylesheet so it wins.
14. **Never cut text with an ellipsis.** Wrap it, shorten it, or drop decoration first (phones hide traffic lights and spec tag so the status pill can wrap).
15. **Header on phones**: brand, theme, menu. Secondary switches (language) move into the menu, as the **same component** the full bar uses (same `.qw-switch` pill, same flags if the bar has flags), stretched full width with each option named in its own language.
18. **Phones reuse the full-view components.** Don't build phone-only look-alikes of the nav, switches, logos or footer; restyle the real ones (stack, centre, stretch).
19. **Icons on every menu item** (`.qw-nav-ico`), so someone who reads none of the site's languages, or sees a broken machine translation, still finds their way. Use the same icon on that section's head badge. Text in an i18n element is replaced wholesale, so the icon sits beside a `<span>` that carries the translation key.
20. **One menu at a time.** The phone menu exists only while the bar is collapsed: CSS hides it above the breakpoint and `qwMenu` closes it when the window grows past it.
21. **Symmetry on phones.** Everything on the centre line: footer stacked (mark, copyright, link rows), chip rows and short cards centred, option rows centred under centred labels, equal space above and below. Long paragraphs and bullet lists stay left-aligned. Wrapped rows are balanced, never a full row plus an orphan: force a break with a `::before { flex-basis: 100%; order: 1 }` spacer, or cap the row's `max-width` to n targets behind `:has(> :nth-child(k))`.
22. **Brand marks use the room they have.** On quantumwolf.org: header emblem 61px (56 on phones; at 320px the name wraps to two lines rather than shrinking the mark or cutting the name), footer lockup 96px (128 on phones), CTA emblem 288px (180 on phones), section badges 74px, menu icons 26px in a tile with 6px padding. Favicon cropped so the mark fills the tab rather than floating in padding.
24. **Crop logo art to its own bounds.** A logo SVG whose artwork sits off-centre in a big canvas looks small and low however you size it. Set the `viewBox` to the artwork's bounding box (a few units of padding), so the box size is the mark size and it centres both ways. Then give its band equal padding above and below.
23. **Section labels** are sentence case: a small number chip in page order (01, 02, ...) and the label as words. No uppercase mono, no `//`. Keep the number out of the translation strings and renumber when sections move.
25. **Carousel controls stay together on phones.** On phones, touch tablets and landscape phones, previous, pause, counter and next sit in one centred glass pill (dots hidden; the counter says where you are). Never leave arrows in the card corners with a lone pause button. On wider screens the pill can be `display: contents` so the arrows go back to the card edges.
26. **Translated labels can wrap the header.** Longer labels (Spanish, German) can push the nav onto a second row at widths the English layout fits (quantumwolf.org: about 1200 to 1360px). Measure in JS whether the bar wraps and, if it does, collapse it to the menu button (`html.nav-fit-collapsed`); never let it break into two rows. Check every language at 1200 to 1400px.
16. **Landscape phones** are ~390px tall: menus go two-column (`.qw-menu-list`), sticky bars stay slim.
17. Check portrait 320/360/390/430 and landscape 844x390/932x430, with the menu open too: `npm run check:mobile`.

## Section heads: attention resets, not dividers

- A section head is a beat, not a rule line: `.qw-sh-badge` with the section's menu icon on a tilted orbit with one node, the heading, then `.qw-sh-rule`.
- On scroll-in (30% visible) the ring swings round and lands, the badge pops, the heading rises and the rule draws out from the centre (about 1.1 s). It replays each time the head comes back into view, so moving through the page gets a reset at every section.
- Only with `prefers-reduced-motion: no-preference` and without `html.qw-motion-paused`; no JS shows the finished state. Transforms and opacity only, nothing loops (WCAG 2.2.2 needs no pause control).

## Checks

- `npm run check` → `tools/check-css.mjs <dir>`: px font sizes, px breakpoints, bare `:hover`, i18n key parity if `i18n.js` defines `window.__I18N`, em dashes in copy (warning). Runs after every edit via the PostToolUse hook.
- `npm run check:contrast` → `tools/check-contrast.mjs --root <dir> --pages /,/about/`: Playwright reads each visible text colour, hides all text, screenshots, and compares against the painted pixels behind it, in light, dark, and both with Increase Contrast. Works on glass and SVG labels.
- `npm run check:mobile` → `tools/check-mobile.mjs --root <dir> --pages /`: overflow, 12px text, 44px touch targets, ellipsis truncation, menu fit, at six phone sizes.
- Both support a baseline file for debt that predates adoption (`--update-baseline`). Shrink it, never grow it to pass.

## Workflow: from plan to live

The loop that shipped quantumwolf.org. Use it for every UI change on a site built with the kit.

1. **Plan.** A few lines: what changes, which pages and sections, which rules above apply. Ask the owner only when the choice changes what the site says or its overall look.
2. **Branch.** Never edit on main. Fetch first, then branch (or a worktree) from the latest `origin/main`. A local `main` on a synced or shared drive is often stale; if that shell can't reach the remote, work from a fresh clone instead of trusting the local ref.
3. **Build.** Tokens only, regenerate generated files instead of hand-editing them, keep line endings as they are. New copy goes into every language in the same change. Before editing a list the CI guards (experience roles, CV items), count its entries; afterwards check they all survived. Removing one on purpose means also editing the required-content list, never skipping the check.
4. **Checks.** `npm run check`, `npm run check:contrast`, `npm run check:mobile`: green, or only baseline issues. Screenshots in light, dark and 390px.
5. **PR with preview.** Push the branch and open a PR. Let CI rerun the checks and publish a preview of the branch that leaves the live site alone (on Cloudflare Workers: `wrangler versions upload --preview-alias pr-<n>`, link posted on the PR). Open the preview yourself (if your sandbox can't reach the preview or live host, serve the folder locally and render it with Playwright and system Chrome, and say the preview was not opened), then send the owner the PR, the preview link, screenshots and the checks' result, and ask before merging.
6. **Merge.** Only with the owner's go-ahead for this release (a yes for one PR does not cover the next); on most setups merging to main deploys. Squash-merge. If another PR landed while this one was open, rebase onto `origin/main`, rerun the checks and merge only when CI is green again: PRs that each append a block to the end of the same stylesheet conflict there.
7. **Confirm the deploy.** Watch the deploy job until it succeeds and note the version it prints.
8. **Hard refresh.** Open the live site with a hard refresh (Ctrl+Shift+R / Cmd+Shift+R; bump the `?v=` on favicons, the link-preview image and other long-cached assets) and check the changed sections in light, dark and at phone width. A soft reload can show cached CSS/JS and look like a failed deploy.
9. **Record.** Note date, PR, commit, deployed version and anything left open where the project keeps its log.

## Known quirks (add new ones here)

- A canvas measured while it is `display: none` reports 0x0 and draws nothing. Add the class that shows it before measuring.
- The `requestAnimationFrame` timestamp can be older than a `performance.now()` taken just before it, so the first `dt` can be negative. Clamp it at 0, or eased values go below 0 and index `path[-1]`.
- Symbols like ⏸ ▶ are missing from many web fonts and render as tofu squares. Draw control glyphs with CSS or inline SVG.
- Pausing auto-advance on every `focusin` also pauses on a mouse click, so "resume" stays paused until focus leaves. Pause only for `:focus-visible` focus (`qwDock` does).
- One component's phone rules can sit in several media blocks and fight each other. Grep the selector across the whole stylesheet before changing it.
- An anchor to an element inside a clipped (`overflow: hidden`) carousel scrolls the viewport sideways and breaks transform maths. Reset `viewport.scrollLeft = 0` after jumping.
- A `<button>` styled as a text link must use `font-family: inherit`, not `font: inherit`, which resets the link weight.
- A sticky header with `pointer-events: none` outside its controls is invisible to `elementFromPoint`, so a contrast check reads text under the bar as if it were on the page. Skip text under the bar (plus its shadow) and overlap the screenshots.
- Playwright: a mouse parked at (5,5) can sit inside a full-bleed hero under a floating header and pause its carousel. Dispatch `mouseleave` in tests.
- Adding a row of carousel dots: 7 or more 44px targets wrap at 320px. Check the narrowest phone, or show a counter instead of dots.
