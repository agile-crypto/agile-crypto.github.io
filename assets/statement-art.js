/* Mounts Standing Lines (assets/standing-lines.js) behind the statement in #principle.
   'full' motion tier (assets/tier.js): two canvases, the wall of code (drawn once per size, theme or font change)
   and the live layer over it (the squares, the policy front and its light). The front runs on a loop while the band
   is on screen, a little faster while the visitor scrolls: two sweeps (classical to hybrid, hybrid to post-quantum),
   a rest, then the squares fade back for the next round. The live layer is drawn only while the front moves.
   'lite' tier and reduced motion: one still frame in the middle of the second sweep, painted once on a canvas that
   is never put on the page and shown as an image. Without hardware graphics the browser re-sends every canvas on
   the page to the compositor whenever anything on the page changes, and an image is drawn once and kept.
   The band is below the fold, so nothing is painted until the tier is known; the art then fades in. */
(function () {
  'use strict';
  const sec = document.getElementById('principle');
  const box = sec && sec.querySelector('.statement-art');
  const cvs = box ? box.querySelectorAll('canvas') : [];
  if (cvs.length < 2 || !window.StandingLines) return;
  const [linesCv, liveCv] = cvs;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quietEls = Array.from(sec.querySelectorAll('.mo-la__type, .mo-la__sub, .statement__foot'));
  const STILL_AT = 1.6;
  // one round, in seconds: sweep, rest, sweep, rest, fade back, rest
  const SWEEP = 6, REST = 1.4, DONE = 3.2, BACK = 1.2, WAIT = 0.8;
  const ROUND = SWEEP + REST + SWEEP + DONE + BACK + WAIT;
  function frontAt(T) {
    let t = ((T % ROUND) + ROUND) % ROUND;
    if (t < SWEEP) return t / SWEEP;
    t -= SWEEP; if (t < REST) return 1;
    t -= REST; if (t < SWEEP) return 1 + t / SWEEP;
    t -= SWEEP; if (t < DONE) return 2;
    t -= DONE; if (t < BACK) return 2 + t / BACK;
    return 0;
  }
  function colours() {
    const cs = getComputedStyle(document.documentElement), v = (k, d) => cs.getPropertyValue(k).trim() || d;
    return { ink: v('--band-art-line', '#f4f4f4'), colors: [v('--band-art-1', '#6f6f6f'), v('--band-art-3', '#08bdba'), v('--band-art-2', '#4589ff')] };
  }
  const art = new window.StandingLines(Object.assign({ seed: 26 }, colours()));
  let w = 0, h = 0, dpr = 1, T = SWEEP * 0.35, last = 0, raf = 0, onScreen = false, lastY = scrollY, lastDraw = 0, drawnFront = NaN;
  let tier = null, linesCtx = null, liveCtx = null, img = null, url = '', job = 0;

  const animated = () => tier === 'full' && !still.matches;
  const running = () => onScreen && !document.hidden && animated();
  function quiet() {
    const s = sec.getBoundingClientRect();
    return quietEls.map((el) => { const r = el.getBoundingClientRect(); return [r.left - s.left, r.top - s.top, r.width, r.height]; });
  }
  function fit(cv) {
    const ctx = cv.getContext('2d');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  // the still: lines and squares on the canvas that is off the page, then into the image when it has decoded
  function paintStill() {
    if (!img) {
      img = new Image(); img.alt = ''; img.decoding = 'async';
      linesCv.remove(); liveCv.remove(); box.append(img);
    }
    const ctx = fit(linesCv);
    art.paintLines(ctx);
    art.drawLive(ctx, STILL_AT, true);
    const mine = ++job;
    linesCv.toBlob((b) => {
      if (!b || mine !== job) return;
      const next = URL.createObjectURL(b), was = url;
      const probe = new Image(); probe.src = next;
      probe.decode().catch(() => {}).then(() => {
        if (mine !== job) { URL.revokeObjectURL(next); return; }
        img.src = next; url = next; img.classList.add('is-on');
        if (was) URL.revokeObjectURL(was);
      });
    }, 'image/png');
  }
  function size() {
    if (!tier) return;
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.round(r.width); h = Math.round(r.height);
    art.layout(w, h, quiet());
    if (!animated()) { paintStill(); return; }
    linesCtx = fit(linesCv); liveCtx = fit(liveCv);
    art.paintLines(linesCtx);
    drawnFront = NaN;
    live(true);
    linesCv.classList.add('is-on'); liveCv.classList.add('is-on');
  }
  function live(force) {
    if (!w || !liveCtx) return;
    const f = frontAt(T);
    if (!force && Math.abs(f - drawnFront) < 1e-4) return;   // nothing moved: nothing to draw
    drawnFront = f;
    art.drawLive(liveCtx, f);
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const dy = Math.abs(scrollY - lastY); lastY = scrollY;
    T += dt + Math.min(0.5, (dy / Math.max(1, innerHeight)) * 3.2);   // scrolling a screen moves the front about 3 s on
    if (now - lastDraw > 14) { lastDraw = now; live(false); }        // at most about 60 draws a second, on any screen
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    if (running() && !raf) { last = 0; lastY = scrollY; raf = requestAnimationFrame(frame); }
    if (!running() && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  // a change of motion setting while the page is open: the still and the live layers trade places
  function remount() {
    if (animated() && img) { img.remove(); img = null; if (url) URL.revokeObjectURL(url); url = ''; job++; box.append(linesCv, liveCv); }
    size(); sync();
  }
  new ResizeObserver(size).observe(box);
  new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(sec);
  document.addEventListener('visibilitychange', sync);
  still.addEventListener('change', remount);
  window.addEventListener('citius:theme', () => { art.set(colours()); size(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);   // the headline settles once its font is in
  (window.CitiusTier ? window.CitiusTier.ready : Promise.resolve('full')).then((t) => { tier = t; size(); sync(); });
})();
