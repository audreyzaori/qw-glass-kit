# qw-glass-kit

A small Liquid Glass / macOS-window GUI kit for plain HTML sites, extracted from [quantumwolf.org](https://quantumwolf.org). No framework, no build step: two CSS files and 2 KB of JS.

![Demo, light theme](docs/demo-light-1200.png)

## Why

Glass UIs look great and read badly: translucent surfaces let dark content pull text under WCAG contrast, ghost buttons on colour wash out, and carousels auto-advance under people's cursors. This kit keeps the look and fixes those by default:

- Every text token is at least **4.5:1** in light and dark, with separate `-ink` tokens for coloured small text.
- Glass turns **solid** with *Increase Contrast* and *Reduce Transparency*.
- Every control is at least **44x44px**, with a visible focus ring.
- Sizes in **rem**, breakpoints in **em**: the browser text-size setting scales the whole layout.
- Hover styles only on devices that can hover.
- The carousel dock follows the WAI-ARIA tabs pattern, pauses on hover and focus, and never auto-advances with reduced motion.

## Use

```html
<script>try{document.documentElement.dataset.theme=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}</script>
<link rel="stylesheet" href="src/tokens.css">
<link rel="stylesheet" href="src/glass.css">
...
<script src="src/glass.js"></script>
<script>
  const { qwDock, qwTheme, qwSwitch, qwGlassBar } = window.qwGlassKit;
  qwDock(document.querySelector('.qw-dock'));
</script>
```

See [`demo/index.html`](demo/index.html) for every component (`npm run demo`, then open http://localhost:8000/demo/).

| Component | Class |
|---|---|
| Sticky glass header | `.qw-glass-bar` |
| macOS window card | `.qw-window`, `.qw-titlebar`, `.qw-traffic-lights`, `.qw-live-pill`, `.qw-spec-tag` |
| Segmented switch | `.qw-switch` |
| Buttons | `.qw-btn` + `-primary`, `-secondary`, `-on-color` |
| Carousel dock | `.qw-dock`, `.qw-dock-toggle`, `.qw-dock-tab` |
| Colour band | `.qw-color-band` |
| Round glass button | `.qw-arrow` |
| Footer | `.qw-footer` |

## Checks

```bash
npm install            # playwright-core, for the contrast check only
npm run check          # interface lint: px fonts, px breakpoints, bare :hover, i18n parity
npm run check:contrast # WCAG text contrast as painted, light/dark/Increase Contrast
```

`check:contrast` hides all text, screenshots each viewport, and compares every text colour with the actual pixels behind it, so it is correct on glass, gradients and SVG labels where token math is not. Point it at any static folder: `node tools/check-contrast.mjs --root site --pages /,/projects/`.

## Claude Code

`.claude/` ships a `glass-kit` skill with the rules above and a PostToolUse hook that runs the interface lint after every edit, so an agent working in a project that uses the kit keeps to them.

## License

MIT
