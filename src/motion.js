/* qw-glass-kit · motion (no dependencies; styles in motion.css)
   Entrances    qwReveal(scope?)  qwWords(el)  qwBars(list)
   Scroll       qwScene(section, { shots })  qwDepth(sections)  qwProgress(bar, article)
   Pointer      qwTilt(cards)
   Workflow     qwSteps(root, { stepMs })  qwFlow(canvas, steps, { stages })
   Canvas       qwDots(host)  qwNetwork(section)  qwCurves(section)  qwSurface(section)  qwClimb(list)
   Control      qwMotionToggle(button) : pause all motion on the site, remembered

   One contract for all of them: reduced motion or html.qw-motion-paused shows the finished picture,
   and changing either while the page is open takes effect at once. Scroll is the clock; frames stop
   when nothing moves. Only qwFlow loops, and only while qwSteps is playing. */
(function (global) {
  'use strict';
  const html = document.documentElement;
  const mq = global.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => mq.matches || html.classList.contains('qw-motion-paused');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const out = (t) => 1 - (1 - t) ** 3;
  const smooth = (t) => t * t * (3 - 2 * t);
  const list = (x) => (typeof x === 'string' ? [...document.querySelectorAll(x)] : x instanceof Element ? [x] : [...x]);

  // Calls back only when "may things move?" changes, not on every class change.
  const onMotion = (fn) => {
    let was = still();
    const check = () => { if (still() !== was) { was = !was; fn(was); } };
    mq.addEventListener('change', check);
    new MutationObserver(check).observe(html, { attributes: true, attributeFilter: ['class'] });
  };
  const onRestyle = (fn) => new MutationObserver(() => requestAnimationFrame(fn)).observe(html, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  // At most one call per frame, however many scroll events arrive.
  const onScroll = (fn) => {
    let raf = 0;
    const ask = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fn(); }); };
    global.addEventListener('scroll', ask, { passive: true });
    global.addEventListener('resize', ask, { passive: true });
    return ask;
  };
  const seenOnce = (els, cls, opts) => {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add(cls); io.unobserve(e.target); }
    }), opts);
    els.forEach((el) => io.observe(el));
  };

  /* ── Control ─────────────────────────────────────────────────────────── */
  function qwMotionToggle(button) {
    const KEY = 'qwMotionPaused';
    const set = (paused) => {
      html.classList.toggle('qw-motion-paused', paused);
      button.setAttribute('aria-pressed', String(paused));   // one name ("Pause motion"); the state is aria-pressed
    };
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    set(saved === '1');
    button.addEventListener('click', () => {
      const paused = !html.classList.contains('qw-motion-paused');
      set(paused);
      try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch {}
    });
  }

  /* ── Entrances ───────────────────────────────────────────────────────── */
  function armed(els, opts) {
    if (still() || !('IntersectionObserver' in global)) return;
    els.forEach((el) => el.classList.add('is-armed'));
    seenOnce(els, 'is-in', opts);
    onMotion((stop) => { if (stop) els.forEach((el) => el.classList.remove('is-armed')); });
  }
  // Siblings enter one after the other (60 ms apart, at most five steps, so nobody waits).
  function qwReveal(scope) {
    const els = [...(scope || document).querySelectorAll('.qw-reveal')];
    const count = new Map();
    els.forEach((el) => {
      const n = count.get(el.parentElement) || 0;
      count.set(el.parentElement, n + 1);
      el.style.setProperty('--qw-i', String(Math.min(n, 5)));
    });
    armed(els, { threshold: 0.05, rootMargin: '0px 0px -16px 0px' });
  }
  const qwBars = (els) => armed(list(els), { threshold: 0.2 });

  // Fully lit before the text reaches the middle of the screen, where it is read.
  function qwWords(el) {
    let words = [];
    const paint = () => {
      const top = el.getBoundingClientRect().top;
      const vh = global.innerHeight;
      const lit = Math.round(clamp((vh * 0.96 - top) / (vh * 0.4)) * words.length);
      words.forEach((w, i) => w.classList.toggle('is-lit', still() || i < lit));
    };
    const split = () => {
      words = el.textContent.trim().split(/\s+/).map((t) => Object.assign(document.createElement('span'), { textContent: t }));
      el.replaceChildren(...words.flatMap((w, i) => (i ? [' ', w] : [w])));
      paint();
    };
    split();
    el.classList.add('is-armed');
    onScroll(paint);
    onMotion(paint);
    return { refresh: split };                               // call after replacing the text (language switch)
  }

  /* ── Scroll ──────────────────────────────────────────────────────────── */
  function qwProgress(bar, article) {
    const fill = bar.firstElementChild;
    const paint = () => {
      const total = Math.max(1, article.offsetHeight - global.innerHeight * 0.7);
      fill.style.transform = `scaleX(${clamp(-article.getBoundingClientRect().top / total).toFixed(4)})`;
    };
    onScroll(paint);
    paint();
  }

  // Sections tip in as they arrive and recede as they leave; in the reading zone they are flat.
  function qwDepth(sections) {
    const els = list(sections).map((sec) => ({ sec, inner: sec.querySelector('.qw-depth-inner') || sec.firstElementChild }));
    const paint = () => {
      const vh = global.innerHeight;
      const enter = Math.min(vh * 0.42, 340);
      const exit = Math.min(vh * 0.35, 280);
      els.forEach(({ sec, inner }) => {
        const r = sec.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const a = still() ? 0 : clamp((r.top - (vh - enter)) / enter) ** 2;
        const b = still() || a ? 0 : clamp((exit - r.bottom) / exit) ** 2;
        // No transform at rest: a leftover one breaks position: fixed and sticky inside, and blurs text.
        inner.style.transform = a || b
          ? `perspective(1200px) translate3d(0, ${(a * 18 - b * 12).toFixed(1)}px, 0) rotateX(${(a * 3.4 - b * 2.6).toFixed(2)}deg) scale(${(1 - a * 0.024 - b * 0.02).toFixed(4)})`
          : '';
        sec.style.setProperty('--qw-seam', (1 - a * 0.68 - b * 0.5).toFixed(3));
        sec.style.setProperty('--qw-seam-op', (0.72 - a * 0.55 - b * 0.45).toFixed(3));
      });
    };
    els.forEach(({ sec }) => sec.classList.add('is-live'));
    onScroll(paint);
    onMotion(paint);
    paint();
  }

  /* A figure that assembles while the section is pinned. Mark the parts in the SVG (times are 0..1 of the scroll;
     below 0 = while the section is still arriving):
       data-qw-at="0.3" [data-qw-len="0.07"] [data-qw-from="-70"]   lands from above
       <path data-qw-draw="0.24">                                   draws itself
       data-qw-lit="2"                                              gets .is-lit during step 2
     Steps: <li data-qw-step="0.23">. shots: [[at, centreX, centreY, width], ...] moves the camera (the viewBox). */
  function qwScene(section, opts = {}) {
    const svg = section.querySelector('.qw-scene-fig svg');
    const steps = [...section.querySelectorAll('[data-qw-step]')];
    const stops = steps.map((s) => Number(s.dataset.qwStep));
    const num = (el, key, d) => (el.dataset[key] === undefined ? d : Number(el.dataset[key]));
    const drops = [...svg.querySelectorAll('[data-qw-at]')].map((el) => ({ el, at: num(el, 'qwAt'), len: num(el, 'qwLen', 0.07), from: num(el, 'qwFrom', -70) }));
    const wires = [...svg.querySelectorAll('[data-qw-draw]')].map((el) => ({ el, at: num(el, 'qwDraw'), len: el.getTotalLength() }));
    const lit = [...svg.querySelectorAll('[data-qw-lit]')];
    const home = svg.getAttribute('viewBox');
    const [, , vw, vh] = home.split(/[\s,]+/).map(Number);
    const shots = opts.shots || [];
    const doneAt = opts.doneAt || 0.86;
    let live = false;

    const camera = (p) => {
      if (shots.length < 2) return;
      let k = 0;
      while (k < shots.length - 2 && p > shots[k + 1][0]) k += 1;
      const t = smooth(clamp((p - shots[k][0]) / (shots[k + 1][0] - shots[k][0])));
      const [cx, cy, w] = [1, 2, 3].map((n) => shots[k][n] + (shots[k + 1][n] - shots[k][n]) * t);
      const h = (w * vh) / vw;
      svg.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].map((v) => v.toFixed(1)).join(' '));
    };
    const draw = () => {
      if (!live) return;
      const box = section.getBoundingClientRect();
      const p = clamp(-box.top / Math.max(1, box.height - global.innerHeight), -0.3, 1);
      drops.forEach((d) => {
        const t = out(clamp((p - d.at) / d.len));
        d.el.style.opacity = t;
        d.el.style.translate = t === 1 ? '' : `0 ${((1 - t) * d.from).toFixed(2)}px`;
      });
      wires.forEach((w) => {
        const t = clamp((p - w.at) / 0.06);
        w.el.style.strokeDasharray = `${w.len} ${w.len}`;
        w.el.style.strokeDashoffset = w.len * (1 - t);
        w.el.style.opacity = t ? 1 : 0;                      // round caps leave a dot at length 0
      });
      camera(p);
      const step = Math.max(0, stops.filter((at) => p >= at).length - 1);
      steps.forEach((el, i) => el.classList.toggle('is-on', i === step));
      lit.forEach((el) => el.classList.toggle('is-lit', Number(el.dataset.qwLit) === step));
      section.classList.toggle('is-done', p >= doneAt);
    };
    const sync = () => {
      live = !still();
      section.classList.toggle('is-live', live);
      if (live) { draw(); return; }
      svg.setAttribute('viewBox', home);
      [...drops, ...wires].forEach(({ el }) => ['opacity', 'translate', 'stroke-dasharray', 'stroke-dashoffset'].forEach((k) => el.style.removeProperty(k)));
      lit.forEach((el) => el.classList.remove('is-lit'));
    };
    onScroll(draw);
    onMotion(sync);
    sync();
  }

  /* ── Pointer ─────────────────────────────────────────────────────────── */
  function qwTilt(cards) {
    if (!global.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    list(cards).forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        if (still()) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--qw-rx', `${((0.5 - y) * 5.2).toFixed(2)}deg`);
        card.style.setProperty('--qw-ry', `${((x - 0.5) * 5.2).toFixed(2)}deg`);
        card.style.setProperty('--qw-mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--qw-my', `${(y * 100).toFixed(1)}%`);
        card.classList.add('is-tilting');
      });
      card.addEventListener('pointerleave', () => card.classList.remove('is-tilting'));
    });
  }

  /* ── Workflow rail ───────────────────────────────────────────────────────
     Unlocked it walks through the stages; picking one locks it and dims the other cards; picking it again unlocks.
     Pauses on hover, keyboard focus, a hidden tab and off screen; never advances with motion off. */
  function qwSteps(root, opts = {}) {
    const ms = opts.stepMs || 4200;
    const btns = [...root.querySelectorAll('[data-qw-stage]')];
    const cards = root.querySelector('.qw-steps-cards');
    const all = root.querySelector('[data-qw-stage-all]');
    const toggle = root.querySelector('[data-qw-autoplay]');
    const caption = root.querySelector('.qw-steps-caption');
    const track = root.querySelector('.qw-steps-track > span');
    const subs = new Set();
    const state = { stage: 0, locked: false, playing: false };
    let userPaused = false, pointerIn = false, focusIn = false, inView = false, timer = 0;
    root.style.setProperty('--qw-steps', btns.length);

    const render = () => {
      btns.forEach((b, i) => {
        b.classList.toggle('is-current', i === state.stage);
        b.classList.toggle('is-passed', i < state.stage);
        b.setAttribute('aria-pressed', String(state.locked && i === state.stage));
      });
      if (track) track.style.setProperty('--qw-steps-at', String(state.stage / Math.max(1, btns.length - 1)));
      if (caption) caption.textContent = btns[state.stage].dataset.qwCaption || '';
      if (all) all.setAttribute('aria-pressed', String(!state.locked));
      if (cards) {
        cards.classList.toggle('is-locked', state.locked);
        [...cards.children].forEach((c, i) => c.classList.toggle('is-focus', state.locked && i === state.stage));
      }
      subs.forEach((fn) => fn(state));
    };
    const schedule = () => {
      clearInterval(timer);
      state.playing = inView && !userPaused && !pointerIn && !focusIn && !document.hidden && !still();
      if (toggle) toggle.setAttribute('aria-pressed', String(!userPaused && !still()));
      if (state.playing && !state.locked) timer = setInterval(() => { state.stage = (state.stage + 1) % btns.length; render(); }, ms);
      subs.forEach((fn) => fn(state));
    };
    const pick = (i) => {
      state.locked = !(i === null || (state.locked && state.stage === i));
      if (i !== null) state.stage = i;
      render();
      schedule();
    };
    btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    all?.addEventListener('click', () => pick(null));
    toggle?.addEventListener('click', () => { userPaused = !userPaused; schedule(); });
    root.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { pointerIn = true; schedule(); } });
    root.addEventListener('pointerleave', () => { pointerIn = false; schedule(); });
    root.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { focusIn = true; schedule(); } });
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) { focusIn = false; schedule(); } });
    document.addEventListener('visibilitychange', schedule);
    new IntersectionObserver((e) => { inView = e[e.length - 1].isIntersecting; schedule(); }).observe(root);
    onMotion(schedule);
    render();
    schedule();
    return { state, pick, onChange: (fn) => { subs.add(fn); fn(state); } };
  }

  /* ── Canvas helpers ──────────────────────────────────────────────────── */
  // Measured only once shown (a hidden canvas is 0x0) and capped near 5 M pixels, for phone memory.
  const fitCanvas = (cv) => {
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const dpr = Math.min(2, global.devicePixelRatio || 1, Math.sqrt(5e6 / Math.max(1, W * H)));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const cx = cv.getContext('2d');
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { cx, W, H };
  };
  const palette = (el) => {
    const cs = getComputedStyle(el);
    const v = (n) => cs.getPropertyValue(n).trim();
    return { line: v('--canvas-line'), dim: v('--canvas-dim'), hi: v('--canvas-marble-hi'), lo: v('--canvas-marble-lo'), ink: v('--ink'), ink2: v('--ink-secondary'), surface: v('--surface'), bg: v('--bg'), signal: v('--signal'), font: v('--font-sans') };
  };
  const dot = (cx, x, y, r, fill) => { cx.fillStyle = fill; cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.fill(); };
  const marble = (cx, x, y, r, c) => {
    const halo = cx.createRadialGradient(x, y, 0, x, y, r * 3.4);
    halo.addColorStop(0, `rgba(${c.line}, 0.45)`);
    halo.addColorStop(1, `rgba(${c.line}, 0)`);
    dot(cx, x, y, r * 3.4, halo);
    const ball = cx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    ball.addColorStop(0, c.hi);
    ball.addColorStop(1, c.lo);
    dot(cx, x, y, r, ball);
  };
  // Same numbers on every visit, so the finished picture never changes.
  const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  /* A view value eases towards the scroll progress of `area`; frames run only while it moves.
     build(size) lays the picture out; draw(size, v, colours) paints it at v (0..1). */
  function scrollCanvas(cv, area, build, draw, span = 0.7) {
    let size, colours, view = 0, last = 0, raf = 0, shown = false;
    const target = () => {
      if (still()) return 1;
      const r = area.getBoundingClientRect();
      const ih = global.innerHeight;
      return clamp((ih * 0.85 - r.top) / Math.max(1, r.height + ih * (span - 0.7)));
    };
    const paint = () => { size.cx.clearRect(0, 0, size.W, size.H); draw(size, view, colours); };
    const step = (now) => {
      raf = 0;
      const dt = clamp((now - last) / 1000, 0, 0.05);        // rAF time can be older than performance.now(): never negative
      last = now;
      const goal = target();
      view += (goal - view) * (1 - Math.exp(-dt * 3.2));
      if (still() || Math.abs(goal - view) < 0.0005) view = goal;
      paint();
      if (view !== goal) kick();
    };
    const kick = () => {
      if (raf || !shown) return;
      if (!last || performance.now() - last > 100) last = performance.now();
      raf = requestAnimationFrame(step);
    };
    const layout = () => {
      size = fitCanvas(cv);
      if (!size.W || !size.H) return;
      colours = palette(cv);
      build(size);
      paint();
    };
    view = target();
    layout();
    new ResizeObserver(layout).observe(cv);
    new IntersectionObserver((e) => { shown = e[e.length - 1].isIntersecting; kick(); }).observe(area);
    global.addEventListener('scroll', kick, { passive: true });
    onMotion(() => { if (still()) { view = 1; paint(); } else kick(); });
    onRestyle(layout);
  }
  const backdrop = (section) => section.querySelector('canvas.qw-backdrop');

  /* ── Backdrops ───────────────────────────────────────────────────────── */
  // A network explored from under the heading, nearest first; a third is pruned, the best route brightens at the end.
  function qwNetwork(section) {
    let nodes, edges, best;
    const build = ({ W, H }) => {
      const rand = seeded(20261213);
      const cell = W < 700 ? 64 : 96;
      const cols = Math.max(3, Math.round(W / cell));
      const rows = Math.max(4, Math.round(H / cell));
      const box = section.getBoundingClientRect();
      const head = section.querySelector('[data-qw-clear]')?.getBoundingClientRect();
      const keep = (x, y) => !head || x < head.left - box.left - 24 || x > head.right - box.left + 24 || y < head.top - box.top - 8 || y > head.bottom - box.top + 8;
      nodes = [{ x: W / 2, y: head ? head.bottom - box.top + 16 : H * 0.12, d: 0, prev: -1 }];
      for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
        const gap = rand() < 0.22;                           // holes, so it reads as a graph and not a grid
        const x = (i + 0.5 + (rand() - 0.5) * 0.8) * (W / cols);
        const y = (j + 0.5 + (rand() - 0.5) * 0.8) * (H / rows);
        if (!gap && keep(x, y)) nodes.push({ x, y, d: Infinity, prev: -1 });
      }
      const adj = nodes.map(() => new Map());
      nodes.forEach((a, i) => nodes
        .map((b, k) => [k, Math.hypot(a.x - b.x, a.y - b.y)])
        .filter(([k]) => k !== i).sort((p, q) => p[1] - q[1]).slice(0, 3)
        .forEach(([k, len]) => { adj[i].set(k, len); adj[k].set(i, len); }));
      const open = new Set([0]);
      const done = new Set();
      while (open.size) {                                    // Dijkstra: shortest distance first
        const u = [...open].reduce((a, b) => (nodes[b].d < nodes[a].d ? b : a));
        open.delete(u);
        done.add(u);
        adj[u].forEach((len, k) => {
          const d = nodes[u].d + len;
          if (!done.has(k) && d < nodes[k].d) { nodes[k].d = d; nodes[k].prev = u; open.add(k); }
        });
      }
      const far = Math.max(1, ...nodes.map((n) => n.d).filter(Number.isFinite));
      nodes.forEach((n) => { n.t = Number.isFinite(n.d) ? 0.04 + 0.81 * (n.d / far) : 2; });
      const score = (n) => (n.t > 1 ? -Infinity : n.y - 0.6 * Math.abs(n.x - W / 2));
      best = new Set();
      for (let k = nodes.reduce((b, n, i) => (score(n) > score(nodes[b]) ? i : b), 0); k >= 0; k = nodes[k].prev) best.add(k);
      nodes.forEach((n, i) => { n.pruned = rand() < 0.35 && !best.has(i); });
      edges = [];
      adj.forEach((m, a) => m.forEach((_, b) => {
        if (nodes[a].t > nodes[b].t || (nodes[a].t === nodes[b].t && a > b)) return;
        const tree = nodes[b].prev === a;
        edges.push({ a: nodes[a], b: nodes[b], tree, best: tree && best.has(a) && best.has(b) });
      }));
    };
    const draw = ({ cx }, v, c) => {
      const fin = clamp((v - 0.88) / 0.12);
      edges.forEach(({ a, b, tree, best: top }) => {
        const s = tree ? clamp((v - a.t) / Math.max(0.01, b.t - a.t)) : Number(b.t <= v);
        if (a.t > v || !s) return;
        const grey = b.pruned && b.t <= v;
        cx.strokeStyle = `rgba(${grey ? c.dim : c.line}, ${top ? 0.55 + 0.4 * fin : tree ? (grey ? 0.26 : 0.45) : 0.14})`;
        cx.lineWidth = top ? 1.4 + 0.8 * fin : 1.1;
        cx.beginPath();
        cx.moveTo(a.x, a.y);
        cx.lineTo(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s);
        cx.stroke();
      });
      nodes.forEach((n, i) => {
        const on = n.t <= v;
        dot(cx, n.x, n.y, best.has(i) ? 3.8 + 1.2 * fin : 3, `rgba(${on && !n.pruned ? c.line : c.dim}, ${on ? (n.pruned ? 0.45 : 0.8) : 0.22})`);
      });
    };
    scrollCanvas(backdrop(section), section, build, draw);
  }

  // Learning curves that rise left to right.
  function qwCurves(section) {
    scrollCanvas(backdrop(section), section, () => {}, ({ cx, W, H }, v, c) => {
      cx.lineWidth = 1;
      for (let k = 0; k < 6; k += 1) {
        cx.strokeStyle = `rgba(${c.line}, ${0.34 - 0.03 * k})`;
        cx.beginPath();
        for (let x = 0; x <= W * clamp(v * 1.15); x += 6) {
          cx.lineTo(x, H * (0.92 - 0.035 * k) - (H * (0.5 + 0.03 * k)) / (1 + Math.exp((-(x - W * (0.3 + 0.07 * k)) * 14) / W)));
        }
        cx.stroke();
      }
    });
  }

  // A cost surface: the marble rolls into a shallow valley, gets stuck, jumps out and settles in the deep one.
  function qwSurface(section) {
    const z = (x, y) => 0.55 + 0.18 * (x * x + y * y)
      - 0.38 * Math.exp(-((x + 0.5) ** 2 + (y - 0.4) ** 2) / 0.09)
      - 0.75 * Math.exp(-((x - 0.42) ** 2 + (y + 0.35) ** 2) / 0.16)
      + 0.05 * Math.sin(3.2 * x) * Math.cos(2.6 * y);
    const descend = (x, y, n) => {
      const path = [[x, y]];
      const h = 1e-3;
      for (let i = 0; i < n; i += 1) {
        const gx = (z(x + h, y) - z(x - h, y)) / (2 * h);
        const gy = (z(x, y + h) - z(x, y - h)) / (2 * h);
        const len = Math.max(0.25, Math.hypot(gx, gy));
        x -= (0.035 * gx) / len;
        y -= (0.035 * gy) / len;
        path.push([x, y]);
      }
      return path;
    };
    const first = descend(-0.95, 0.95, 40);
    const stuck = first[first.length - 1];
    const land = [-0.05, 0.1];
    const second = descend(...land, 55);
    const low = z(...second[second.length - 1]);
    const along = (path, s) => {
      const f = clamp(s) * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(f));
      return [0, 1].map((k) => path[i][k] + (path[i + 1][k] - path[i][k]) * (f - i));
    };
    const route = (t) => {                                   // [x, y, lift]
      if (t < 0.34) return [...along(first, out(t / 0.34)), 0];
      if (t < 0.46) return [...stuck, 0];
      if (t < 0.6) { const s = (t - 0.46) / 0.14; return [...along([stuck, land], s), Math.sin(Math.PI * s) * 0.28]; }
      return [...along(second, out(clamp((t - 0.6) / 0.35))), 0];
    };
    const N = 26;
    const draw = ({ cx, W, H }, v, c) => {
      const yaw = -0.55 + v * 0.8;
      const S = Math.min(W * (W < 700 ? 0.5 : 0.44), H * 0.62);
      const project = (x, y, h) => {
        const X = x * Math.cos(yaw) - y * Math.sin(yaw);
        const Y = x * Math.sin(yaw) + y * Math.cos(yaw);
        return [W / 2 + X * S, H * 0.5 + (Y * Math.sin(0.95) - h * Math.cos(0.95)) * S * 0.75 - h * S * 0.55, Y];
      };
      const at = (i) => -1 + (2 * i) / N;
      const quads = [];
      for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) {
        const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const h = z(at(a), at(b)); return [...project(at(a), at(b), h), h]; });
        quads.push({ pts, y: pts[0][2] + pts[2][2], h: (pts[0][3] + pts[2][3]) / 2 });
      }
      quads.sort((a, b) => a.y - b.y).forEach(({ pts, h }) => {   // far quads first
        cx.beginPath();
        pts.forEach((p) => cx.lineTo(p[0], p[1]));
        cx.closePath();
        cx.fillStyle = c.bg;
        cx.fill();
        cx.lineWidth = 0.8;
        cx.strokeStyle = `rgba(${c.line}, ${(0.14 + 0.4 * (1 - clamp((h - low) / (0.95 - low))) ** 2).toFixed(3)})`;
        cx.stroke();
      });
      const place = (t) => { const [x, y, lift] = route(t); return project(x, y, z(x, y) + lift + 0.05); };
      for (let t = 0; t < v; t += 0.02) { const p = place(t); dot(cx, p[0], p[1], 1.8, `rgba(${c.dim}, 0.4)`); }
      const p = place(v);
      marble(cx, p[0], p[1], Math.max(7, Math.min(W, H) * 0.014), c);
    };
    scrollCanvas(backdrop(section), section, () => {}, draw);
  }

  // A marble climbs from the last item (oldest) to the first (newest) and fills each node it passes.
  function qwClimb(listEl) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    // An <ol>/<ul> may only hold <li>: the canvas goes in the .qw-climb wrapper around it.
    const host = listEl.closest('.qw-climb');
    host.prepend(cv);
    let ys = [];
    const build = () => {
      const top = host.getBoundingClientRect().top;
      ys = [...listEl.children].map((li) => li.getBoundingClientRect().top - top + 20).reverse();
    };
    const draw = ({ cx, H }, v, c) => {
      const x = 18;
      const low = Math.min(H - 8, ys[0] + 60);
      const high = ys[ys.length - 1];
      const y = low + (high - low) * smooth(v);
      cx.lineWidth = 1.5;
      cx.strokeStyle = `rgba(${c.dim}, 0.55)`;
      cx.setLineDash([2, 5]);
      cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x, high); cx.stroke();
      cx.setLineDash([]);
      cx.lineWidth = 2.5;
      cx.strokeStyle = `rgba(${c.line}, 0.95)`;
      cx.beginPath(); cx.moveTo(x, low); cx.lineTo(x, y); cx.stroke();
      ys.forEach((ny) => {
        if (y <= ny + 1) { dot(cx, x, ny, 6, `rgb(${c.line})`); return; }
        dot(cx, x, ny, 6, c.bg);
        cx.strokeStyle = `rgba(${c.dim}, 0.7)`;
        cx.beginPath(); cx.arc(x, ny, 6, 0, Math.PI * 2); cx.stroke();
      });
      marble(cx, x, y, 7, c);
    };
    scrollCanvas(cv, host, build, draw);
  }

  /* ── Dot emblem ──────────────────────────────────────────────────────────
     Host: .qw-dots with a static <svg> (what people see without JS or motion). Its <path data-qw-dots="fill"> are
     filled with dots, its <path data-qw-dots="line"> become a dotted line. The dots gather once on load (under 2 s)
     and scatter as the emblem leaves the screen. */
  function qwDots(host, opts = {}) {
    const svg = host.querySelector('svg');
    const cv = host.appendChild(document.createElement('canvas'));
    cv.setAttribute('aria-hidden', 'true');
    const VIEW = svg.viewBox.baseVal.width;
    const step = opts.step || VIEW / 73;
    const rand = seeded(7);
    const probe = document.createElement('canvas').getContext('2d');
    const fills = [...svg.querySelectorAll('[data-qw-dots="fill"]')].map((p) => new Path2D(p.getAttribute('d')));
    const dots = [];
    const add = (x, y, accent) => {
      const a = Math.atan2(y - VIEW / 2, x - VIEW / 2) + (rand() - 0.5) * 0.9;
      dots.push({ x, y, accent, sx: rand() * VIEW, sy: (rand() * 1.5 - 0.25) * VIEW, delay: rand() * 450, vx: Math.cos(a), vy: Math.sin(a), far: 0.7 + rand() * 1.1 });
    };
    for (let row = 0, y = step / 2; y < VIEW; row += 1, y += step) {
      for (let x = row % 2 ? 0 : step / 2; x < VIEW; x += step) if (fills.some((p) => probe.isPointInPath(p, x, y, 'evenodd'))) add(x, y, false);
    }
    svg.querySelectorAll('[data-qw-dots="line"]').forEach((p) => {
      const len = p.getTotalLength();
      for (let d = 0; d < len; d += step * 1.15) { const q = p.getPointAtLength(d); add(q.x, q.y, true); }
    });

    let started = 0, gathered = false, size, c, raf = 0;
    const draw = (now) => {
      raf = 0;
      if (!size?.W) return;
      const { cx, W, H } = size;
      started = started || now;
      const box = host.getBoundingClientRect();
      const away = out(clamp((global.innerHeight * 0.1 - box.top) / (box.height * 0.9)));
      const k = Math.min(W, H) / VIEW;
      let busy = false;
      cx.clearRect(0, 0, W, H);
      dots.forEach((d) => {
        const raw = gathered ? 1 : clamp((now - started - d.delay) / 1300);
        busy = busy || raw < 1;
        const t = out(raw);
        const push = away * VIEW * 0.6 * d.far;
        cx.globalAlpha = t * (1 - away);
        dot(cx, (d.sx + (d.x - d.sx) * t + d.vx * push) * k, (d.sy + (d.y - d.sy) * t + d.vy * push) * k, step * 0.28 * k * (0.4 + 0.6 * t), d.accent ? `rgb(${c.line})` : c.ink);
      });
      cx.globalAlpha = 1;
      if (busy) ask(); else gathered = true;
    };
    const ask = () => { if (!raf && !still()) raf = requestAnimationFrame(draw); };
    const layout = () => { size = fitCanvas(cv); c = palette(host); ask(); };
    const sync = () => { host.classList.toggle('is-live', !still()); layout(); };   // shown first, then measured
    sync();
    onScroll(ask);
    new ResizeObserver(layout).observe(host);
    onMotion(sync);
    onRestyle(layout);
  }

  /* ── Live pipeline ───────────────────────────────────────────────────────
     Messy items arrive on the left, the first stage rejects the bad ones, the rest move on in order.
     stages: [{ label, glyph }], glyph = gate | curve | fan | stack | bars | shield. Draws only while steps play. */
  function qwFlow(canvas, steps, opts) {
    const stages = opts.stages;
    const fan = stages.findIndex((s) => s.glyph === 'fan');
    const packets = Array.from({ length: 34 }, (_, i) => ({
      phase: i / 34 + ((i * 7) % 13) * 0.011, speed: 0.07 + (i % 5) * 0.012, lane: (i % 3) - 1,
      off: ((i * 37) % 100) / 100 - 0.5, turn: (((i * 53) % 100) / 100 - 0.5) * 2, bad: i % 7 === 0, r: 4 + (i % 3) * 1.3,
    }));
    let size, c, t = 4, last = 0, raf = 0;
    const box = (cx, x, y, w, h, r) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); };
    const GLYPH = {
      gate: (cx) => [-8, 0, 8].forEach((y, i) => { cx.globalAlpha = i === 1 ? 1 : 0.45; box(cx, -14, y - 2, 28, 4, 2); cx.fill(); }),
      curve: (cx) => { cx.beginPath(); cx.moveTo(-16, 12); cx.bezierCurveTo(-4, 12, -2, -10, 16, -12); cx.stroke(); },
      fan: (cx) => [-10, 0, 10].forEach((y) => { cx.beginPath(); cx.moveTo(-14, 0); cx.lineTo(10, y); cx.stroke(); cx.beginPath(); cx.arc(13, y, 3, 0, 7); cx.fill(); }),
      stack: (cx) => [-9, 0, 9].forEach((y, i) => { cx.globalAlpha = 1 - i * 0.28; box(cx, -14, y - 3, 28, 6, 3); cx.fill(); }),
      bars: (cx) => [10, 18, 14, 24].forEach((h, i) => { cx.globalAlpha = i === 3 ? 1 : 0.5; box(cx, -14 + i * 8, 12 - h, 5.5, h, 2); cx.fill(); }),
      shield: (cx) => { cx.beginPath(); cx.moveTo(0, -14); cx.lineTo(12, -9); cx.quadraticCurveTo(12, 8, 0, 14); cx.quadraticCurveTo(-12, 8, -12, -9); cx.closePath(); cx.stroke(); cx.beginPath(); cx.moveTo(-5, 0); cx.lineTo(-1, 4); cx.lineTo(6, -4); cx.stroke(); },
    };
    const paint = () => {
      if (!size?.W) return;
      const { cx, W, H } = size;
      const small = W < 620;
      const n = stages.length;
      const pad = Math.max(34, W * 0.075);
      const xs = stages.map((_, i) => pad + ((W - 2 * pad) * i) / (n - 1));
      const cy = H * 0.46;
      const lane = small ? 14 : 38;
      const half = small ? Math.min(21, (xs[1] - xs[0]) * 0.4) : 34;
      const active = steps.state.stage;
      const curve = (x) => (fan >= 0 && fan < n - 1 && x > xs[fan] && x < xs[fan + 1] ? Math.sin(((x - xs[fan]) / (xs[fan + 1] - xs[fan])) * Math.PI) : 0);
      cx.clearRect(0, 0, W, H);
      const glow = cx.createRadialGradient(xs[active], cy, 8, xs[active], cy, 130);
      glow.addColorStop(0, `rgba(${c.line}, 0.2)`);
      glow.addColorStop(1, `rgba(${c.line}, 0)`);
      cx.fillStyle = glow;
      cx.fillRect(0, 0, W, H);
      cx.lineWidth = 1.6;
      for (let i = 0; i < n - 1; i += 1) (i === fan ? [-1, 0, 1] : [0]).forEach((l) => {
        cx.strokeStyle = `rgba(${i < active ? c.line : c.dim}, ${i < active ? 0.9 : 0.35})`;
        cx.beginPath();
        for (let x = xs[i]; x <= xs[i + 1] + 0.1; x += (xs[i + 1] - xs[i]) / 24) cx.lineTo(x, cy + l * lane * curve(x));
        cx.stroke();
      });
      packets.forEach((p) => {
        const x = ((p.phase + t * p.speed) % 1) * W;
        const before = clamp(1 - x / xs[0]);
        const past = (x - xs[0]) / 60;
        if (p.bad && past > 1) return;
        const raw = x < xs[0];
        cx.save();
        cx.translate(x, raw ? cy + p.off * H * 0.8 * before : p.bad ? cy + (p.off < 0 ? -1 : 1) * (half + 10 + past * 40) : cy + p.lane * lane * curve(x));
        cx.rotate(p.turn * before);
        cx.globalAlpha = p.bad && !raw ? 1 - past : 0.9;
        cx.fillStyle = p.bad ? c.signal : raw ? `rgb(${c.dim})` : `rgb(${c.line})`;   // signal means "rejected", nothing else
        box(cx, -p.r, -p.r * 0.65, p.r * 2, p.r * 1.3, 2);
        cx.fill();
        cx.restore();
      });
      stages.forEach((s, i) => {
        const on = i === active;
        cx.save();
        cx.translate(xs[i], cy - (on ? 4 : 0));
        cx.fillStyle = c.surface;
        cx.strokeStyle = on ? `rgb(${c.line})` : `rgba(${c.dim}, 0.4)`;
        cx.lineWidth = on ? 2 : 1;
        box(cx, -half, -half, half * 2, half * 2, 13);
        cx.fill();
        cx.stroke();
        cx.save();
        if (small) cx.scale(0.8, 0.8);
        cx.fillStyle = cx.strokeStyle = `rgb(${on ? c.line : c.dim})`;
        cx.lineWidth = 1.8;
        cx.lineJoin = cx.lineCap = 'round';
        GLYPH[s.glyph]?.(cx);
        cx.restore();
        if (!small || on) {                                  // phones: only the active label, at a readable size
          cx.font = `600 13px ${c.font}`;
          cx.textAlign = 'center';
          const w = cx.measureText(s.label).width / 2 + 4;
          cx.fillStyle = on ? c.ink : c.ink2;
          cx.fillText(s.label, clamp(xs[i], w, W - w) - xs[i], half + 22);
        }
        cx.restore();
      });
    };
    const frame = (now) => {
      raf = 0;
      t += clamp((now - last) / 1000, 0, 0.05);
      last = now;
      paint();
      run();
    };
    const run = () => { if (steps.state.playing && !raf) raf = requestAnimationFrame(frame); };
    const layout = () => { size = fitCanvas(canvas); c = palette(canvas); paint(); };
    layout();
    new ResizeObserver(layout).observe(canvas);
    onRestyle(layout);
    steps.onChange(() => { last = performance.now(); if (steps.state.playing) run(); else paint(); });
  }

  global.qwMotion = { qwMotionToggle, qwReveal, qwWords, qwBars, qwProgress, qwDepth, qwScene, qwTilt, qwSteps, qwFlow, qwNetwork, qwCurves, qwSurface, qwClimb, qwDots };
})(window);
