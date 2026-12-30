# Recreate the glass-kit GUI in any framework

Everything needed to rebuild this look and behaviour in React, Next.js, Vue, Nuxt, Svelte, Angular, Astro, Solid, Tailwind or a native toolkit, without copying `src/`. The plain-HTML files in `src/` stay the reference implementation: when this page and the source disagree, the source wins, and this page gets fixed.

Port in this order: **tokens, then the global base, then components, then behaviours, then the checks.** Skipping the tokens step is how ports drift.

## 1. Tokens (the whole look lives here)

Port them as CSS custom properties on `:root` / `[data-theme="dark"]`, whatever the framework. CSS-in-JS, Tailwind and component libraries should *read* these variables, not copy their values, so dark mode, Increase Contrast and Reduce Transparency keep working by swapping variables only.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F5F5F7` | `#000000` | page |
| `--surface` | `#FFFFFF` | `#1C1C1E` | cards, windows, selected switch item |
| `--surface-subtle` | `#FBFBFC` | `#242426` | title bars |
| `--ink` | `#1D1D1F` | `#F5F5F7` | primary text |
| `--ink-secondary` | `#424245` | `#D1D1D6` | secondary text, inactive controls |
| `--ink-muted` | `#636368` | `#A1A1A6` | lowest allowed body text |
| `--border` | `rgba(0,0,0,.08)` | `rgba(255,255,255,.11)` | hairlines |
| `--border-strong` | `rgba(0,0,0,.14)` | `rgba(255,255,255,.20)` | secondary button edge |
| `--accent` | `#0071E3` | `#2997FF` | fills, focus ring, large text |
| `--accent-ink` | `#0066CC` | `#2997FF` | accent as **small text** |
| `--accent-tint` | `rgba(0,113,227,.09)` | `rgba(41,151,255,.16)` | icon chips, number chips |
| `--signal` | `#E85D04` | `#FF9F0A` | fills, icons |
| `--signal-ink` | `#A84300` | `#FF9F0A` | signal as text |
| `--signal-tint` | `rgba(232,93,4,.11)` | `rgba(255,159,10,.16)` | |
| `--live` | `#30D158` | same | status dot |
| `--btn-primary-bg / -fg / -hover` | `#0071E3` / `#FFF` / `#0066CC` | hover `#0A84FF` | |
| `--glass-bg` | `rgba(255,255,255,.86)` | `rgba(28,28,30,.84)` | glass surfaces |
| `--glass-bg-strong` | `rgba(255,255,255,.92)` | `rgba(28,28,30,.90)` | scrolled bar, menus |
| `--glass-border` | `rgba(255,255,255,.72)` | `rgba(255,255,255,.14)` | |
| `--glass-blur` | `saturate(180%) blur(22px)` | same | `backdrop-filter` |
| `--pill-track` | `rgba(120,120,128,.14)` | `rgba(120,120,128,.24)` | switch track, hover fill |
| `--well` | `#F2F4F8` | `#0F1014` | recessed box inside a card |
| `--specular` | `rgba(255,255,255,.95)` | `rgba(255,255,255,.14)` | 1px lit top edge of a bento card |
| `--pill-bg` | `--surface` | `#3A3A40` | sliding highlight |
| `--pill-shadow` | `0 1px 2px rgba(0,0,0,.10), 0 6px 18px rgba(0,113,227,.30)` | `inset 0 1px 0 rgba(255,255,255,.16), 0 4px 20px rgba(41,151,255,.42)` | |
| `--shadow-card` | `0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.05)` | `0 2px 8px rgba(0,0,0,.32), 0 12px 32px rgba(0,0,0,.42)` | |
| `--shadow-glass` | `0 1px 3px rgba(0,0,0,.05), 0 12px 32px rgba(0,0,0,.09)` | `0 4px 16px rgba(0,0,0,.45), 0 16px 40px rgba(0,0,0,.55)` | |

Theme-independent: `--radius-sm 8px`, `--radius-md 14px`, `--radius-lg 22px`, `--radius-xl 26px`, `--radius-pill 999px`, `--tap 44px`, `--ease-out cubic-bezier(.22,1,.36,1)`, `--ease-pill cubic-bezier(.3,1.45,.5,1)`, `--duration-fast 160ms`, `--duration-med 240ms`.

Fonts: `--font-display` Jost (fallback Century Gothic, Futura, system), `--font-sans` system UI stack, `--font-mono` JetBrains Mono. Self-host the woff2 files; no font CDN.

**Accessibility overrides** (keep them as media queries on the variables, never per component):

- `prefers-contrast: more`: light `--ink-muted #3E4148`, `--border #B9B3AA`, `--border-strong #8E887F`, glass = `--surface`, glass border = `--border-strong`. Dark `--ink-muted #C2C5CC`, `--border #4A4E57`, `--border-strong #6B707B`, glass `#1C1C1E`.
- `prefers-reduced-transparency: reduce`: glass = `--surface` (dark `#1C1C1E`), `--glass-blur: none`.

Why the odd values: `--accent` `#0071E3` is only 4.3:1 as small text, so small text uses `--accent-ink`; glass under 0.84 opacity lets dark content behind it pull text below 4.5:1.

## 2. Global base

- `html { scroll-padding-top: <bar height + gap, 88px in the demo> }` for the sticky bar. Do not also add `scroll-margin`.
- Theme set **before first paint**: an inline script in `<head>` (or the framework's equivalent: Next.js `<Script strategy="beforeInteractive">` / a blocking script in `app/layout`, Nuxt `useHead` with an inline script, SvelteKit `app.html`, Astro `is:inline`). It reads `localStorage.theme`, falls back to `prefers-color-scheme`, and sets `html[data-theme]`. A `useEffect`/`onMounted` theme causes a light flash; don't.
- During a theme swap add `html.qw-theme-switching` (all transitions off), remove it two animation frames later.
- Focus ring: `outline: 2px solid var(--accent); outline-offset: 3px` on `:focus-visible` for every control. Never `outline: none` without this.
- `prefers-reduced-motion: reduce`: transitions and animations to ~0, no auto-advance.
- Units: `font-size` in rem, breakpoints in em (`40em` = phone, `30em` = narrow phone, landscape phone = `(orientation: landscape) and (max-height: 32em)`). Text floor `0.75rem`.
- `:hover` only inside `@media (hover: hover)`. Touch sizing inside `@media (pointer: coarse)`, placed last so it wins.

## 3. Components (anatomy, measurements, states)

Measurements are the contract; class names are not. Rename freely, keep the numbers and the ARIA.

| Component | Anatomy and values | States / a11y |
|---|---|---|
| **Glass bar** (sticky header) | flex row, `top: 12px`, `min-height 56px`, padding `6px 12px 6px 18px`, pill radius, `--glass-bg`, `--glass-border`, `--shadow-glass`, `backdrop-filter: var(--glass-blur)` (+ `-webkit-`). Brand shrinks (`margin-right:auto; min-width:0`), everything else `flex-shrink:0`. Links 44x44 min. | `is-scrolled` (scrollY > 8) uses `--glass-bg-strong`. Wide-only items (nav, language) hidden at <= 40em and moved into the menu. |
| **Phone menu** | toggle = round glass button, shown only <= 40em. Panel: `margin-top 8px`, padding 12px, `--radius-lg`, `--glass-bg-strong`, `max-height calc(100dvh - 96px)`, scrolls inside. Rows 44px, padding `0 12px`, radius 8px, 12px gap to an icon chip 26px + 6px padding, radius 10px, `--accent-tint` bg, `--accent-ink` icon (current page: `--accent` bg, white icon). Language switch full width, items `flex:1`, full names. Landscape phones: list in two columns. | `aria-controls`, `aria-expanded`; open focuses the first item; Escape closes and returns focus; clicking a link closes; growing past 40em closes it (only one menu at a time). |
| **Window** (macOS card) | `--radius-xl`, `--surface`, 1px `--border`, `--shadow-card`, `overflow:hidden`. Title bar `min-height 46px`, padding `0 20px`, `--surface-subtle`, bottom hairline, space-between. Body padding `clamp(20px, 4vw, 40px)`. | Traffic lights (11px dots, 7px gap, `#FF5F56 #FFBD2E #27C93F`) are decorative: `aria-hidden`, `CanvasText` in forced colours, hidden on phones. Title bar stays one line: drop the secondary part first, then stack; never ellipsis. |
| **Live pill** | pill, padding `4px 12px`, `--bg`, hairline, mono `0.75rem`, `--ink-secondary`; dot 7px `--live` with a 3px `rgba(48,209,88,.22)` ring. | Wraps on phones instead of truncating. |
| **Segmented switch** | track: pill, 3px padding, 2px gap, `--pill-track`. Items 36x36 (44x44 on coarse pointer), padding `0 10px`, `600 0.8125rem` sans, `--ink-secondary`. Selected: `--surface`, `--ink`, `0 1px 3px rgba(0,0,0,.12)`. | `role="group"` + `aria-label`; each item `aria-pressed`. Several copies of one switch (bar + menu) stay in sync by value. |
| **Buttons** | 44px min height, padding `0 22px`, pill, `600 0.9375rem/1.2` display font, 8px icon gap, transition bg/border `--duration-fast --ease-out`. Primary: `--btn-primary-*`. Secondary: `--surface`, `--ink`, `--border-strong` edge (hover edge `--ink-muted`). On colour: `rgba(0,0,0,.14)` bg, white text, `rgba(255,255,255,.6)` edge (hover `.24`). | Rows stack full width at <= 30em. Never lighten behind white text. |
| **Colour band** (CTA) | `linear-gradient(135deg, #004A99, #0066CC)`, white text (>= 5.5:1 end to end), paragraphs `rgba(255,255,255,.95)`, padding `48px 52px` (phones `32px 24px`), `--radius-xl`. | Only `-on-color` buttons inside. |
| **Dock** (carousel controls) | glass pill, padding `8px 12px`, gap 12px, `overflow-x:auto` with hidden scrollbar (scrolls inside, never the page). Toggle: 44px, `--bg`, hairline, mono `500 0.75rem`. Tabs: 44px, padding `0 14px`, `600 0.8125rem` display, `--ink-secondary`; selected = `--ink` bg, `--surface` text. Progress bar under the selected tab: 36x2.5px, track `color-mix(currentColor 25%)`, fill `currentColor`, `scaleX(0→1)` over the autoplay time, linear; hidden with reduced motion. | `role="toolbar"`; tabs `role="tab"` in a `role="tablist"`, `aria-selected`, `aria-controls` to `role="tabpanel"` slides, roving tabindex, Arrow/Home/End. Toggle keeps one name, `aria-pressed` = playing; only the play/pause icon swaps. Section is `aria-roledescription="carousel"`. Hidden slides are `hidden` + `inert`. |
| **Arrow / icon button** | 44x44 circle, glass bg/border/shadow/blur, `--ink`; hover `--glass-bg-strong`. | Needs `aria-label`. Theme button: no `aria-pressed`, label names the action ("Switch to dark theme"), sun/moon icon swaps by theme. |
| **Footer** | flex wrap, space-between, gap `16px 32px`, padding `28px 0 max(40px, env(safe-area-inset-bottom))`, top hairline, `--ink-muted`, `0.875rem`. Links 44x44 min. Phones: centred. | Page tokens, not dark-band tokens. |
| **Section head** | centred. Badge 74px circle, `--glass-bg`, `--pill-track` edge, `--accent-ink` 34px icon, a tilted orbit (122x40 ellipse, 1.5px, 45% opacity, -20deg) with a 7px node. Label: number chip (mono 0.75rem, `--accent-tint`, pill) + sentence-case words in `--accent-ink`. Rule under the h2: 56x3px `--accent`, 14px gap. | Entrance replays each time it scrolls into view (>= 30% visible): badge scale .55→1 and orbit spins in (720ms `--ease-out`), h2 fades/rises 14px (delay 200ms), rule `scaleX(0→1)` (delay 380ms). Only transform and opacity; nothing loops. Reduced motion, paused motion or no JS: finished state. |
| **Segmented menu** | pill track, 3px padding, `--pill-track`; links 38px (44px hit area, 44px on touch), padding `0 14px`, `500 0.9375rem` display. One absolutely placed highlight: `--pill-bg`, `--pill-shadow`, moves `transform` and `width` in 420ms `--ease-pill`. | `aria-current` marks page or section. Highlight is `aria-hidden`, jumps under reduced motion. |
| **Visitor shortcuts** | track in `--btn-primary-bg`, one button per audience with a chevron (turns 180deg in 260ms). Panel 21rem, radius 20px, 18px below the bar, rows 60px with icon chip, name and one line of why. In the phone menu: stacked, first, opening in place. | Native `<details>`/`<summary>`. One open at a time; Escape closes and returns focus; outside click or a choice closes. |
| **Filter + deck** | filter: 44px pills in a track, scrolls inside itself. Deck: scroll-snap track, slide `min(46rem, 100% - 5rem)` so neighbours show at 60% opacity and scale .97; control pill with previous, counter, next. | `aria-pressed` per filter, polite status text. Arrows disabled at the ends. |
| **Bento / well** | card: `--surface`, `--shadow-card` + inset 1px `--specular`, `--radius-lg`, padding `clamp(18px, 2.4vw, 28px)`. Well: `--well`, `--radius-md`. | |
| **Doors** | two equal columns on the band, 24px gap, `rgba(0,32,84,.24)`, 1px `rgba(255,255,255,.28)`, `--radius-xl`, actions pushed to the bottom. One column at <= 47.5em. | |
| **Article parts** | KPI: value over label, 2px accent top edge, 2 columns then 4. Bars: 10px, one `--accent` row, the rest `--ink-muted`. Callout: 4px left edge. Code: bar with a 44px copy button. Contents: 44px rows, 2px left edge on the current one. | KPI strip is a `<dl>`. Copy button announces "Copied". |

## 4. Behaviours as state (port these, not the DOM code)

`src/glass.js` drives the DOM directly. In a framework, keep the same state and derive the attributes from it.

- **Dock / carousel**: state `index`, `userPaused` (initially = reduced motion), `pointerIn`, `focusIn`, `pageHidden`. `running = !userPaused && !pointerIn && !focusIn && !pageHidden`. While running, advance every `autoplayMs` (site: 12 s; kit default 7 s) and expose the time as `--qw-autoplay-ms` for the progress bar. Toggle flips `userPaused`. Pause scope is the whole carousel section. `focusout` clears `focusIn` only when focus leaves the scope. Listen to `visibilitychange`. Clear the timer on unmount.
- **Theme**: `theme` in `light | dark`, stored in `localStorage.theme`, applied to `html[data-theme]` (not to a component wrapper, so portals and overlays follow), restored before paint. Switching wraps the change in `qw-theme-switching`.
- **Switch**: one selected `value` per switch name, shared by every copy (context/store), `aria-pressed` derived.
- **Glass bar**: `scrolled = scrollY > 8`, passive scroll listener.
- **Menu**: `open` boolean; effects: focus first item on open, Escape closes + focuses toggle, link click closes, `matchMedia('(max-width: 40em)')` change to false closes. Route changes close it too (SPA routers).
- **Sliding highlight**: position derives from `hovered ?? active`; measure `offsetLeft/Top/Width/Height`, remeasure on resize without animating, no slide on first appearance.
- **Section spy**: `IntersectionObserver` with `rootMargin: '-40% 0px -59% 0px'`; the current section is whichever crosses that line.
- **Bar fit**: `collapsed = bar.scrollWidth > bar.clientWidth`, measured uncollapsed on resize, language change and font load.
- **Filter**: value in the URL query (`replaceState`), restored on load.
- **Motion layer**: one shared `still = reducedMotion || paused`, subscribed to, not read once. Scroll progress 0..1 per section drives scenes and canvases; request frames only while the eased value differs from its target. Details in [motion.md](motion.md).
- **Section heads**: one `IntersectionObserver`, thresholds `[0, .3]`; add `is-armed` only when JS runs and motion is allowed, so the static state is the default.

## 5. Framework mapping

| Stack | How |
|---|---|
| **React / Next.js** | Import `tokens.css` + `glass.css` globally (or port to CSS modules keeping the variables). Components own state with `useState`; timers and listeners in `useEffect` with cleanup. Theme via a blocking head script + a small context; never read `localStorage` during SSR render. Hidden slides: `hidden` + `inert` props (React 19 accepts `inert`). |
| **Vue / Nuxt** | Same CSS globally; `ref` state, `onMounted`/`onBeforeUnmount` for timers, observers and media queries; `provide/inject` for shared switches. Theme script through `useHead` with `tagPriority: 'critical'`. |
| **Svelte / SvelteKit** | Stores for theme and switch values; `$effect` / `onMount` with returned cleanup; theme script in `app.html`. |
| **Angular** | Global styles in `angular.json`; signals for state; `DestroyRef` for cleanup; `@HostListener` for Escape/scroll; theme script in `index.html`. |
| **Astro** | Plain kit files work as-is (`is:inline` theme script, `<script>` calling `qwGlassKit`); islands only for the dock if needed. |
| **Tailwind** | Keep the CSS variables; map them in the theme (`colors: { ink: 'var(--ink)', surface: 'var(--surface)', ... }`, `borderRadius`, `boxShadow: { glass: 'var(--shadow-glass)' }`). Use `backdrop-blur-[22px] backdrop-saturate-[1.8]` or a `.glass` utility reading `--glass-blur`. Make the `hover:` variant hover-capable only (Tailwind v4 does by default; v3: `future.hoverOnlyWhenSupported`). Breakpoints in em (`phone: { max: '40em' }`). |
| **shadcn / Radix / headless libs** | Use their Tabs, Toggle Group, Dialog/Sheet for the ARIA, then style them with the tokens and the measurements above. Check their defaults against the rules (focus ring, 44px, no hover on touch). |
| **Native (SwiftUI, Flutter, Compose)** | Use the same palette and radii; glass = the platform material (`.ultraThinMaterial` / `BackdropFilter`), solid when the system asks for reduced transparency or more contrast; Dynamic Type instead of rem; 44pt (iOS) / 48dp (Android) targets. |

## 6. Port checklist

- [ ] Tokens are CSS variables with light, dark, Increase Contrast and Reduce Transparency values; no component hard-codes a colour or rgba glass.
- [ ] Theme restored before paint, no flash, swap without transitions.
- [ ] Every control 44px on touch, visible focus ring, accessible name; toggles keep one name.
- [ ] Carousel: tabs/tabpanels, roving tabindex, pauses on hover, focus, hidden tab and reduced motion, never auto-advances with reduced motion.
- [ ] Phones: no sideways scroll, 12px floor, no ellipsis, header = brand + theme + menu, menu closes past 40em.
- [ ] Motion: finished state without JS, with reduced motion and when paused; nothing loops without a pause; canvases stop when idle.
- [ ] Rem fonts, em breakpoints, hover only in `(hover: hover)`.
- [ ] Run the kit checks against the built site: `node tools/check-css.mjs <dist>`, `node tools/check-contrast.mjs --root <dist> --pages /`, `node tools/check-mobile.mjs --root <dist> --pages /`. They serve a static folder and read what the browser renders, so they work for any framework that builds to static or prerendered HTML: point `--root` at the build output (`dist/`, `out/`, `build/`). Client-only SPA routes have no file per page; check `/` or prerender the routes.
- [ ] Then the polish, phone and section-head rules in `SKILL.md`, and the `glass-kit-audit` skill for a full review.
