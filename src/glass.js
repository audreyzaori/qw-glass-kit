/* qw-glass-kit · behaviour (no dependencies, ~6 KB)
   qwDock(root, { autoplayMs }) : tabs + slides + auto-advance toggle
   qwTheme(button)              : light/dark toggle that remembers the choice
   qwSwitch(group)              : segmented single-choice buttons
   qwGlassBar(bar)              : stronger glass once the page scrolls
   qwMenu(toggle)               : phone menu: aria-expanded, Escape closes, link click closes,
                                  closes when the window grows past the phone breakpoint
   qwSectionHeads(scope?)       : replays the .qw-section-head entrance each time a head enters view */
(function (global) {
  'use strict';
  const reduced = () => global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function qwDock(root, opts = {}) {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const slides = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const toggle = root.querySelector('[data-qw-autoplay]');
    const ms = opts.autoplayMs || 7000;
    let idx = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));
    let userPaused = reduced();          // never auto-advance for people who asked for less motion
    let pointerIn = false;
    let focusIn = false;
    let timer = null;
    root.style.setProperty('--qw-autoplay-ms', `${ms}ms`);

    function select(i, focus) {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === idx;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;        // roving tabindex: one tab stop for the whole tablist
        if (slides[k]) { slides[k].hidden = !on; slides[k].inert = !on; }
      });
      if (focus) tabs[idx].focus();
      schedule();
    }
    function schedule() {
      clearInterval(timer);
      const running = !userPaused && !pointerIn && !focusIn && !document.hidden;
      root.classList.toggle('qw-is-autoplaying', running);
      // A toggle keeps one name; aria-pressed carries the state and CSS swaps the decorative icon.
      if (toggle) toggle.setAttribute('aria-pressed', String(!userPaused));
      if (running) timer = setInterval(() => select(idx + 1, false), ms);
    }
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => select(k, false));
      t.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1, Home: -idx, End: tabs.length - 1 - idx }[e.key];
        if (step === undefined) return;
        e.preventDefault();
        select(idx + step, true);
      });
    });
    toggle?.addEventListener('click', () => { userPaused = !userPaused; schedule(); });
    // WCAG 2.2.2: pause while the person is pointing at or focused inside the carousel.
    const scope = opts.pauseScope || root.closest('[data-qw-carousel]') || root;
    scope.addEventListener('pointerenter', () => { pointerIn = true; schedule(); });
    scope.addEventListener('pointerleave', () => { pointerIn = false; schedule(); });
    // Only keyboard focus pauses: a mouse click also moves focus, and pausing on it left "resume" stuck until focus left.
    scope.addEventListener('focusin', (e) => {
      let kb = true;
      try { kb = e.target.matches(':focus-visible'); } catch { /* old browsers: treat as keyboard focus */ }
      if (kb) { focusIn = true; schedule(); }
    });
    scope.addEventListener('focusout', (e) => { if (!scope.contains(e.relatedTarget)) { focusIn = false; schedule(); } });
    document.addEventListener('visibilitychange', schedule);
    select(idx, false);
    return { select, next: () => select(idx + 1, false), prev: () => select(idx - 1, false) };
  }

  function qwTheme(button, labels = { toDark: 'Switch to dark theme', toLight: 'Switch to light theme' }) {
    const html = document.documentElement;
    const sync = () => {
      const dark = html.dataset.theme === 'dark';
      button.setAttribute('aria-label', dark ? labels.toLight : labels.toDark); // label names the action; no aria-pressed
    };
    button.addEventListener('click', () => {
      html.classList.add('qw-theme-switching');            // swap colours in one frame
      html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', html.dataset.theme); } catch {}
      sync();
      requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('qw-theme-switching')));
    });
    sync();
  }
  // Call before first paint (inline in <head>) to avoid a light flash.
  qwTheme.restore = () => {
    let t = null;
    try { t = localStorage.getItem('theme'); } catch {}
    document.documentElement.dataset.theme = (t === 'dark' || t === 'light') ? t : (global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  };

  function qwSwitch(group, onChange) {
    // Several groups can share a name (header + phone menu); they stay in sync by value.
    const val = (x) => x.value || x.textContent.trim();
    const items = () => [...document.querySelectorAll(`[data-qw-switch="${group.dataset.qwSwitch}"] button`)];
    group.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      items().forEach((o) => o.setAttribute('aria-pressed', String(val(o) === val(b))));
      onChange?.(val(b));
    }));
  }

  function qwGlassBar(bar) {
    const on = () => bar.classList.toggle('is-scrolled', global.scrollY > 8);
    global.addEventListener('scroll', on, { passive: true });
    on();
  }

  function qwMenu(toggle) {
    const menu = document.getElementById(toggle.getAttribute('aria-controls'));
    const set = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
      if (open) menu.querySelector('a, button')?.focus();
    };
    // One menu at a time: when the window grows past the phone breakpoint the
    // full bar is back, so a menu left open closes.
    const phone = global.matchMedia && global.matchMedia('(max-width: 40em)');
    if (phone && phone.addEventListener) phone.addEventListener('change', () => { if (!phone.matches && !menu.hidden) set(false); });
    toggle.addEventListener('click', () => set(menu.hidden));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { set(false); toggle.focus(); } });
    set(false);
  }

  function qwSectionHeads(scope) {
    const heads = [...(scope || document).querySelectorAll('.qw-section-head')];
    if (!heads.length || !('IntersectionObserver' in global)) return;
    if (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    heads.forEach((h) => h.classList.add('is-armed'));
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting && e.intersectionRatio >= 0.3) e.target.classList.add('is-inview');
      else if (!e.isIntersecting) e.target.classList.remove('is-inview');
    }), { threshold: [0, 0.3] });
    heads.forEach((h) => io.observe(h));
  }

  global.qwGlassKit = { qwDock, qwTheme, qwSwitch, qwGlassBar, qwMenu, qwSectionHeads };
})(window);
