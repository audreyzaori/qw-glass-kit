# Motion: which animation, how to mark it up, what it must keep

`src/motion.css` + `src/motion.js` (`window.qwMotion`) are optional and load after `glass.css` / `glass.js`. Working markup for all of it: `demo/motion.html`. The small state animations (sliding pill, panels, menu, filter, deck) are in `glass.css` / `glass.js`, demo in `demo/index.html`.

## The contract

1. **The finished picture is the default.** HTML and CSS show the end state; the script adds the "before" state (`.is-armed`, `.is-live`). No JS, reduced motion, `html.qw-motion-paused` and print all show everything.
2. **Scroll is the clock.** Entrances run once, scenes and backdrops follow the scroll position, frames stop when the view has caught up. Nothing loops.
3. **The one loop has a pause.** `qwFlow` moves only while `qwSteps` plays: visible, tab in front, not hovered, not focused, not paused (WCAG 2.2.2).
4. **Transforms and opacity only** (plus canvas and the `viewBox` of a pinned figure). No layout properties.
5. **Text is never caught half-faded where it is read**: words are fully lit and sections flat before they reach the middle of the screen.
6. **Changes apply at once.** Turning on reduced motion or the pause mid-page finishes everything; theme and language changes repaint.
7. **One idea per screen.** A pinned scene, a backdrop and tilting cards on the same screen compete. Pick one.

Call `qwMotionToggle(button)` before the others, so a remembered pause applies from the start.

## Pick by purpose

| You want to | Use | Notes |
|---|---|---|
| Explain a process with a figure | `qwScene(section, { shots, doneAt })` | the strongest one; at most one per page |
| Show stages people can explore | `qwSteps(root)` + `qwFlow(canvas, steps, { stages })` | picking a stage locks it and dims the other cards |
| Let one sentence land | `qwWords(el)` | one per page; call `.refresh()` after a language switch |
| Bring in a group of cards | `.qw-reveal` + `qwReveal()` | 60 ms apart, five steps at most |
| Compare numbers | `.qw-bars` + `qwBars('.qw-bars')` | one highlighted row |
| Connect sections | `qwDepth('[data-depth]')` | tips in under 4 degrees, flat while reading |
| Give a card some life | `qwTilt('.qw-tilt')` | mouse only, under 3 degrees |
| Open the page with the brand mark | `qwDots(host)` | gathers once in under 2 s, scatters on scroll |
| Give a section personality | `qwNetwork`, `qwCurves`, `qwSurface` (section), `qwClimb` (timeline list) | decoration behind content, see "Backdrop canvases" in SKILL.md |
| Show reading position | `qwProgress(bar, article)`, `qwSpy(toc)` | long articles only |

## Pinned scene

Mark the parts of one inline SVG. Times are the scroll through the section, 0 to 1; below 0 the section is still arriving.

```html
<section class="qw-scene"><div class="qw-scene-pin">
  <div class="qw-scene-fig"><svg viewBox="0 0 620 400" role="img" aria-label="...">
    <g data-qw-at="0.27" data-qw-from="-70" data-qw-lit="1">...</g>   <!-- lands; .is-lit during step 1 -->
    <path data-qw-draw="0.24" d="..."/>                               <!-- draws itself -->
  </svg></div>
  <div class="qw-scene-copy"><h2>The visitor's problem</h2>
    <ol class="qw-scene-steps"><li data-qw-step="0">...</li><li data-qw-step="0.25">...</li></ol>
    <div class="qw-scene-result"><p class="qw-big">One number</p></div>
  </div>
</div></section>
```

- `shots: [[at, centreX, centreY, width], ...]` moves the camera. Repeat a shot to hold it while a caption is read.
- A part lands just before its caption takes over. Three or four steps; the heading is the problem, the last frame is one number.
- Section length is `--qw-scene-length` (340svh). The scene is dark in both themes.
- Two `overflow` traps: an ancestor with `overflow: hidden` disables `position: sticky` (use `clip`), and a transformed ancestor (`qwDepth`) breaks it too. Never put a scene inside a depth section.

## Workflow rail

`data-qw-stage` buttons (caption in `data-qw-caption`), an optional `data-qw-autoplay` toggle and `data-qw-stage-all`, cards in the same order in `.qw-steps-cards`. The buttons use `aria-pressed`, not tab roles: every card stays on the page. Glyphs for `qwFlow`: `gate`, `curve`, `fan`, `stack`, `bars`, `shield`. The canvas is `aria-hidden`; the caption and cards carry the meaning. Orange marks rejected items and nothing else.

## Canvas rules

- Show the canvas before measuring it, cap the backing store near 5 M pixels, clamp the frame delta at 0.
- Seed the random numbers: the finished picture is the same on every visit.
- Read colours from the `--canvas-*` tokens, so themes follow. Keep drawing off headings (`data-qw-clear`).
- Text drawn on a canvas follows the 12px floor; on phones label only the active item.

## Check

`npm run check:contrast` and `check:mobile` run with reduced motion, so they see finished states only. Also scroll the page with motion on, at 1280 and 390, light and dark, and take a screenshot per screen. `npm test` covers the contract on the demo.
