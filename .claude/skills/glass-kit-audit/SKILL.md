---
name: glass-kit-audit
description: Use when asked to audit, evaluate or review a whole site or screen built with qw-glass-kit, or to plan the next round of interface work on it. Runs the kit's checks, reviews the rendered pages against the glass-kit rules and the interfaces review skills, and returns one ranked report plus a fix plan. Read-only until the owner picks what to fix.
---

# Audit and plan a glass-kit interface

The review loop used on quantumwolf.org (Apple HIG pass, then `interfaces:better-interface`). It finds what is wrong, ranks it, and turns it into a plan that feeds the glass-kit **Workflow: from plan to live**. It does not edit files.

## 1. Scope

Name the pages or flow being audited (for a whole site: every page in the nav, plus the phone menu). If that is too much to inspect properly, take the entry page and one complete flow, and say what was left out. Never imply a page was reviewed when it was not.

## 2. Read what the project already decided

`CLAUDE.md`, the project's design skill, and the `glass-kit` skill. A documented choice settles questions of taste. It never excuses a broken rule below.

## 3. Run the checks

```
npm run check            # px fonts, px breakpoints, bare :hover, i18n parity, em dashes
npm run check:contrast   # painted contrast, light / dark / Increase Contrast
npm run check:mobile     # overflow, 12px floor, 44px targets, ellipsis, menu fit
```

Report each command and its result. A check that cannot run (no Chrome, set `CHROME=`) is **Not verified**, not a pass. Baseline issues are debt, list the count, not each one.

## 4. Look at the rendered pages

Screenshots at 1200px light, 1200px dark, 1200px with Increase Contrast, 390px portrait and 844x390 landscape with the menu open. The checks run with reduced motion, so also scroll once with motion on, one screenshot per screen. Visual claims need a screenshot; code claims need `file:line`.

## 5. Review, in this order

Foundations first, so polish does not hide a blocker:

1. **Accessibility**: names, focus ring, keyboard paths, reduced motion, carousels (glass-kit "Rules every change keeps").
2. **Layout and phones**: no sideways scroll, reading order, the glass-kit phone rules, vertical distribution, empty space used to lead the eye.
3. **Writing**: sentence case, no em dashes, no robotic labels, errors that say how to recover.
4. **Typography**: rem sizes, 12px floor, measure 62-70ch, `text-wrap`.
5. **Colour and glass**: tokens only, `-ink` tokens for small coloured text, glass opacity >= 0.84, solid under `prefers-contrast` and `prefers-reduced-transparency`.
6. **Polish**: the glass-kit Polish list (equal padding, centred controls, one-line title bars, pill selectors, text paired with an anchor).
7. **Motion**: purpose, duration, pauses (WCAG 2.2.2), and the contract in the glass-kit `motion.md`: load each page with JavaScript off, with reduced motion and with the pause on, and list anything that stays hidden or keeps moving.
8. **Page story**: the glass-kit "Pages: what goes where" rules. Does each case open with the visitor's problem, do counts agree between pages, can each audience reach its own path from the bar?

If the `interfaces` plugin is installed (`npx skills add jakubkrehel/skills`, or the `interfaces@interfaces` plugin), run `better-interface` for the cross-discipline pass and merge its findings here. If it is not, say which domains got only the glass-kit pass.

## 6. Rank

- **HIGH**: blocks a task, hides content or a control, or breaks a hard rule: no accessible name, no visible focus, pointer-only control, motion ignoring reduced motion, clipped at 320px or 200% zoom, text under its contrast ratio, meaning by colour alone, truncation with no way to the full text.
- **MEDIUM**: hurts reading, speed or consistency.
- **LOW**: isolated polish.

One root cause is one finding with every location listed; a token or shared component fix outranks the same symptom in one place. At most 15 findings, HIGH ones are never cut. For each fix take the cheapest that works: delete, use the platform, reuse a token, correct a value, and only then add.

## 7. Report and plan

```
Scope: pages and states covered; what was left out
Checks: command -> result (or Not verified, why)

| # | Severity | Finding | Where (file:line / screenshot) | Fix |

Plan: fixes grouped into branches, in order (HIGH first, shared fixes before leaves),
each with the pages it touches and the check that proves it.
```

End with the question for the owner: which groups to do now. Then each group goes through the Workflow (branch, checks, PR with preview, merge on go-ahead, confirm deploy, hard refresh, record). New rules learned in the audit go into the project's design skill (and back into `glass-kit` if they are general).
