/* qw-glass-kit · behaviour (no dependencies). Scroll and canvas animation lives in motion.js.
   qwDock(root, { autoplayMs }) : tabs + slides + auto-advance toggle
   qwTheme(button)              : light/dark toggle that remembers the choice
   qwSwitch(group)              : segmented single-choice buttons
   qwGlassBar(bar)              : stronger glass once the page scrolls
   qwMenu(toggle)               : phone menu: aria-expanded, Escape closes, link click closes,
                                  closes when the window grows past the phone breakpoint
   qwSectionHeads(scope?)       : replays the .qw-section-head entrance each time a head enters view
   qwPill(track, { active, hover }) : highlight that slides to the active item and follows the pointer
   qwSpy(nav, { onChange })     : marks the link of the section being read (aria-current="location")
   qwBarFit(bar)                : collapses the bar to the menu button when its content does not fit
   qwShortcuts(root)            : <details> panels, one open at a time; Escape, outside click or a choice closes
   qwFilter(group, opts)        : filter pills for cards or a deck, with ?filter= in the URL and a spoken status
   qwDeck(root)                 : swipeable card deck with peeking neighbours, counter and figures loaded on approach
   qwCopy(button)               : copies the code of its .qw-code window */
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
    document.addEventListener('qw:barfit', (e) => { if (!e.detail.collapsed && !(phone && phone.matches) && !menu.hidden) set(false); });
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

  const visible = (el) => Boolean(el && el.offsetWidth && el.getClientRects().length);

  // One highlight per track. It slides to the active item; with `hover` it also follows the
  // pointer and keyboard focus, then goes back. It jumps (no slide) under reduced motion.
  function qwPill(track, opts = {}) {
    const active = opts.active || '[aria-current], [aria-pressed="true"], [aria-selected="true"]';
    const pill = document.createElement('span');
    pill.className = 'qw-pill';
    pill.setAttribute('aria-hidden', 'true');
    track.prepend(pill);
    track.classList.add('qw-has-pill');
    let hovered = null;
    const sync = (animate = true) => {
      const el = hovered || track.querySelector(active);
      if (!visible(el)) { pill.style.opacity = '0'; return; }
      const jump = !animate || pill.style.opacity !== '1' || reduced(); // nothing to slide from yet
      if (jump) pill.style.transition = 'none';
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.height = `${el.offsetHeight}px`;
      pill.style.transform = `translate3d(${el.offsetLeft}px, ${el.offsetTop}px, 0)`;
      pill.style.opacity = '1';
      if (jump) { void pill.offsetWidth; pill.style.transition = ''; }
    };
    if (opts.hover) {
      const follow = (e) => {
        if (e.pointerType === 'touch') return;
        const item = e.target.closest(opts.hover);
        if (!item || item === hovered || (e.type === 'focusin' && !item.matches(':focus-visible'))) return;
        hovered = item;
        sync();
      };
      const release = () => { hovered = null; sync(); };
      track.addEventListener('pointerover', follow);
      track.addEventListener('focusin', follow);
      track.addEventListener('pointerleave', release);
      track.addEventListener('focusout', release);
    }
    if ('ResizeObserver' in global) new ResizeObserver(() => sync(false)).observe(track);
    // Any state change on an item moves the pill, whoever made it (qwSwitch, qwSpy, a router).
    new MutationObserver(() => sync()).observe(track, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed', 'aria-selected', 'open'] });
    sync(false);
    return { sync };
  }

  // The current section is the one crossing a line 40% down the window, whatever its height.
  // Comparing visible ratios instead favours short sections and skips tall ones.
  function qwSpy(nav, opts = {}) {
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const ids = [...new Set(links.map((a) => a.getAttribute('href').slice(1)))].filter((id) => id && document.getElementById(id));
    if (!ids.length || !('IntersectionObserver' in global)) return;
    const crossing = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => crossing[e.isIntersecting ? 'add' : 'delete'](e.target.id));
      const current = ids.find((id) => crossing.has(id));
      links.forEach((a) => {
        if (current && a.getAttribute('href') === `#${current}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      opts.onChange?.(current || null);
    }, { rootMargin: '-40% 0px -59% 0px' });
    ids.forEach((id) => io.observe(document.getElementById(id)));
  }

  // Longer labels (ES, DE) overflow the bar at widths the English one fits: measure, don't guess a breakpoint.
  function qwBarFit(bar) {
    const html = document.documentElement;
    const fit = () => {
      const was = html.classList.contains('qw-bar-collapsed');
      html.classList.remove('qw-bar-collapsed');
      const collapsed = bar.scrollWidth > bar.clientWidth + 1;
      html.classList.toggle('qw-bar-collapsed', collapsed);
      if (was !== collapsed) document.dispatchEvent(new CustomEvent('qw:barfit', { detail: { collapsed } }));
    };
    if ('ResizeObserver' in global) new ResizeObserver(fit).observe(bar.parentElement || bar);
    new MutationObserver(fit).observe(html, { attributes: true, attributeFilter: ['lang'] });
    document.fonts?.ready.then(fit);
    fit();
    return { fit };
  }

  function qwShortcuts(root) {
    const all = [...root.querySelectorAll('details')];
    all.forEach((d) => d.addEventListener('toggle', () => { if (d.open) all.forEach((o) => { if (o !== d) o.open = false; }); }));
    document.addEventListener('click', (e) => all.forEach((d) => {
      if (d.open && (!d.contains(e.target) || e.target.closest('a'))) d.open = false;
    }));
    document.addEventListener('keydown', (e) => {
      const open = e.key === 'Escape' && all.find((d) => d.open);
      if (!open) return;
      const inside = open.contains(document.activeElement);
      open.open = false;
      if (inside) open.querySelector('summary').focus();
    });
  }

  // opts: { cards, status, param, format(visible, total, label), onChange }
  function qwFilter(group, opts = {}) {
    const buttons = [...group.querySelectorAll('[data-qw-filter]')];
    const cards = [...(opts.cards || document.querySelectorAll('[data-qw-category]'))];
    const param = opts.param || 'filter';
    const format = opts.format || ((n, total, label) => (label ? `Showing ${n} in ${label}` : `Showing ${n} of ${total}`));
    const apply = (value, byUser) => {
      const chosen = buttons.some((b) => b.dataset.qwFilter === value) ? value : 'all';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.qwFilter === chosen)));
      let n = 0;
      cards.forEach((c) => {
        c.hidden = chosen !== 'all' && !c.dataset.qwCategory.split(/\s+/).includes(chosen);
        c.classList.remove('is-filter-enter');
        if (c.hidden) return;
        if (byUser) {
          c.style.setProperty('--qw-i', String(Math.min(n, 5)));
          void c.offsetWidth;                                // restart the entrance
          c.classList.add('is-filter-enter');
        }
        n += 1;
      });
      if (opts.status) {
        const b = buttons.find((x) => x.dataset.qwFilter === chosen);
        opts.status.textContent = format(n, cards.length, chosen === 'all' ? '' : b.textContent.trim());
      }
      if (byUser) {
        const url = new URL(global.location.href);
        if (chosen === 'all') url.searchParams.delete(param); else url.searchParams.set(param, chosen);
        global.history.replaceState(null, '', url);          // a filtered view can be linked and shared
      }
      opts.onChange?.(chosen);
    };
    buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.qwFilter, true)));
    apply(new URLSearchParams(global.location.search).get(param) || 'all', false);
    return { apply: (v) => apply(v, true) };
  }

  // Native scroll-snap does the swipe; the script adds arrows, the counter and lazy figures.
  function qwDeck(root) {
    const track = root.querySelector('[data-qw-deck-track]');
    const counter = root.querySelector('[data-qw-deck-counter]');
    const prev = root.querySelector('[data-qw-deck-prev]');
    const next = root.querySelector('[data-qw-deck-next]');
    const all = [...track.children];
    const shown = () => all.filter((c) => !c.hidden);
    let near = !('IntersectionObserver' in global);
    let raf = 0;

    const load = async (card) => {
      const host = card && card.querySelector('[data-qw-src]');
      if (!host) return;
      const src = host.dataset.qwSrc;
      host.removeAttribute('data-qw-src');
      const img = new Image();
      img.alt = host.dataset.qwAlt || '';
      img.className = 'qw-deck-in';
      img.onload = () => host.replaceChildren(img);
      img.onerror = () => { host.dataset.qwSrc = src; };     // tried again on the next move
      img.src = src;
    };
    const centre = (el) => el.offsetLeft + el.offsetWidth / 2;
    const current = () => {
      const mid = track.scrollLeft + track.clientWidth / 2;
      return shown().reduce((best, c, i, list) => (Math.abs(centre(c) - mid) < Math.abs(centre(list[best]) - mid) ? i : best), 0);
    };
    const sync = () => {
      raf = 0;
      const list = shown();
      const i = current();
      all.forEach((c) => c.classList.toggle('is-active', c === list[i]));
      if (counter) counter.textContent = list.length ? `${i + 1} / ${list.length}` : '0 / 0';
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i >= list.length - 1;
      if (near) [i, i + 1, i - 1].forEach((k) => load(list[k]));
    };
    const go = (i, animate = true) => {
      const list = shown();
      const card = list[Math.max(0, Math.min(list.length - 1, i))];
      if (card) track.scrollTo({ left: centre(card) - track.clientWidth / 2, behavior: animate && !reduced() ? 'smooth' : 'instant' });
      if (!raf) raf = requestAnimationFrame(sync);
    };
    prev?.addEventListener('click', () => go(current() - 1));
    next?.addEventListener('click', () => go(current() + 1));
    track.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(sync); }, { passive: true });
    if ('ResizeObserver' in global) new ResizeObserver(sync).observe(track);
    if (!near) {
      const io = new IntersectionObserver((e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        near = true;
        sync();
      }, { rootMargin: '800px 0px' });
      io.observe(root);
    }
    sync();
    return { go, reset: () => go(0, false) };
  }

  function qwCopy(button, labels = {}) {
    const idle = button.textContent;
    let timer = 0;
    button.addEventListener('click', async () => {
      const code = button.closest('.qw-code').querySelector('code').textContent;
      let ok = true;
      try { await navigator.clipboard.writeText(code); } catch { ok = false; }
      button.textContent = ok ? (labels.copied || 'Copied') : (labels.failed || 'Select and copy');
      button.classList.toggle('is-copied', ok);
      clearTimeout(timer);
      timer = setTimeout(() => { button.textContent = idle; button.classList.remove('is-copied'); }, 1800);
    });
  }

  global.qwGlassKit = { qwDock, qwTheme, qwSwitch, qwGlassBar, qwMenu, qwSectionHeads, qwPill, qwSpy, qwBarFit, qwShortcuts, qwFilter, qwDeck, qwCopy };
})(window);
