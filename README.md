# qw-glass-kit

A small Liquid Glass / macOS-window GUI kit for plain HTML sites, extracted from [quantumwolf.org](https://quantumwolf.org). No framework, no build step: two CSS files and one small script, plus an optional motion layer.

![Demo, light theme](docs/demo-light-1200.png)

## Why

Glass UIs look great and read badly: translucent surfaces let dark content pull text under WCAG contrast, ghost buttons on colour wash out, and carousels auto-advance under people's cursors. This kit keeps the look and fixes those by default:

- Every text token is at least **4.5:1** in light and dark, with separate `-ink` tokens for coloured small text.
- Glass turns **solid** with *Increase Contrast* and *Reduce Transparency*.
- Every control is at least **44x44px**, with a visible focus ring.
- Sizes in **rem**, breakpoints in **em**: the browser text-size setting scales the whole layout.
- Hover styles only on devices that can hover.
- Phones are designed, not squeezed: no sideways scroll, a 12px text floor, 44px touch targets, no text cut off with an ellipsis, two-column menus in landscape.
- The carousel dock follows the WAI-ARIA tabs pattern, pauses on hover and focus, and never auto-advances with reduced motion.

## Use

```html
<script>try{document.documentElement.dataset.theme=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script>
<link rel="stylesheet" href="src/tokens.css">
<link rel="stylesheet" href="src/glass.css">
...
<script src="src/glass.js"></script>
<script>
  const { qwDock, qwTheme, qwSwitch, qwGlassBar, qwMenu, qwSectionHeads } = window.qwGlassKit;
  qwDock(document.querySelector('.qw-dock'));
  qwMenu(document.querySelector('[data-qw-menu-toggle]'));
  qwSectionHeads();
</script>
```

See [`demo/index.html`](demo/index.html) for every component (`npm run demo`, then open http://localhost:8000/demo/).

| Component | Class |
|---|---|
| Segmented menu with a sliding highlight | `.qw-segnav`, `qwPill`, `qwSpy`, `qwBarFit` |
| Shortcuts by visitor | `.qw-shortcuts` |
| Filter pills and card deck | `.qw-filter`, `.qw-deck` |
| Bento card, recessed well | `.qw-bento`, `.qw-well` |
| Two doors on a colour band | `.qw-doors` |
| Article parts | `.qw-kpis`, `.qw-bars`, `.qw-callout`, `.qw-code`, `.qw-toc`, `.qw-progress` |
| Sticky glass header | `.qw-glass-bar` |
| macOS window card | `.qw-window`, `.qw-titlebar`, `.qw-traffic-lights`, `.qw-live-pill`, `.qw-spec-tag` |
| Segmented switch | `.qw-switch` |
| Buttons | `.qw-btn` + `-primary`, `-secondary`, `-on-color` |
| Phone menu | `.qw-menu`, `.qw-menu-list`, `.qw-nav-ico` |
| Section head | `.qw-section-head` |
| Carousel dock | `.qw-dock`, `.qw-dock-toggle`, `.qw-dock-tab` |
| Colour band | `.qw-color-band` |
| Round glass button | `.qw-arrow` |
| Footer | `.qw-footer` |

## Motion (optional)

![Pinned scene](docs/demo-motion-scene.png)

Add `src/motion.css` and `src/motion.js` for scroll and canvas animation. Demo: [`demo/motion.html`](demo/motion.html).

| Animation | Call |
|---|---|
| Figure that assembles while the section is pinned | `qwScene` |
| Workflow rail with a live pipeline drawing | `qwSteps`, `qwFlow` |
| Sentence that lights up word by word | `qwWords` |
| Staggered cards, growing bars, reading progress | `qwReveal`, `qwBars`, `qwProgress` |
| Depth between sections, tilt under the pointer | `qwDepth`, `qwTilt` |
| Emblem made of dots | `qwDots` |
| Backdrops: explored network, learning curves, cost surface, climbed timeline | `qwNetwork`, `qwCurves`, `qwSurface`, `qwClimb` |
| Pause all motion, remembered | `qwMotionToggle` |

Everything shows its finished state without JavaScript, with reduced motion, when paused and in print. Scroll is the clock, so nothing loops except the pipeline drawing, which has a pause.

## Phones: horizontal to vertical

The kit is built wide-first but every component has a phone form, checked at 320, 360, 390 and 430 px portrait and 844/932 px landscape:

- The glass bar keeps brand, theme and a menu button; nav and the language switch move into `.qw-menu` (`data-qw-menu`), which closes on Escape or a link tap.
- In short landscape the menu list goes to two columns so it fits without scrolling.
- Touch (`pointer: coarse`) gets 44 px targets; text never drops below 12 px.
- Decorative chrome (traffic lights, spec tags) hides on phones; the live pill wraps instead of truncating.
- Grids use `minmax(0, 1fr)` so long content can't push the page wider than the screen.
- Phones reuse the full-view components: the menu carries the bar's own language switch, stretched full width.
- Every menu item has an icon (`.qw-nav-ico`), so the menu works for someone who reads none of the site's languages.
- One menu at a time: the menu closes itself when the window grows past the phone breakpoint.
- Symmetry: footers, chip rows, option rows and short cards sit on the centre line; wrapped rows are balanced, never a row plus an orphan.

## Section heads

`.qw-section-head` opens a section with the section's icon on an orbit badge, the heading and an accent rule. `qwSectionHeads()` gives it a short entrance each time it scrolls into view, an attention reset rather than a divider. Reduced motion, `html.qw-motion-paused` and no JS show the finished state.

| Portrait | Menu open | Landscape |
|---|---|---|
| ![](docs/demo-light-390.png) | ![](docs/demo-phone-menu.png) | ![](docs/demo-phone-landscape.png) |

## Checks

```bash
npm install            # playwright-core, for the browser checks and tests
npm test               # unit tests: checks, hooks, components, motion
npm run check          # interface lint: px fonts, 12px floor, px breakpoints, bare :hover, i18n parity
npm run check:contrast # WCAG text contrast as painted, light/dark/Increase Contrast
npm run check:mobile   # phones portrait + landscape: overflow, 12px text, 44px touch, no ellipsis cuts
```

`check:contrast` hides all text, screenshots each viewport, and compares every text colour with the actual pixels behind it, so it is correct on glass, gradients and SVG labels where token math is not. Point it at any static folder: `node tools/check-contrast.mjs --root site --pages /,/projects/`.

## Claude Code

`.claude/` ships a `glass-kit` skill with the rules above and hooks that run the interface lint after every edit, ask before anything goes live (`.claude/release-guard.json`) and protect generated files, so an agent working in a project that uses the kit keeps to them. The skill also carries `recreate.md`, a framework-agnostic spec (tokens, measurements, ARIA, behaviours, React/Vue/Svelte/Angular/Tailwind/native mapping) for rebuilding the GUI outside plain HTML. A second skill, `glass-kit-audit`, audits a whole site against those rules (checks, screenshots, ranked findings) and turns the result into a fix plan.

`templates/` has a git pre-push hook and a GitHub Actions workflow (checks and a preview link on each PR, deploy from main) to copy into a site.

## License

MIT
