/* Mounts Standing Lines (assets/standing-lines.js) behind the statement in #principle.
   'full' motion tier (assets/tier.js): two canvases, the wall of code (drawn once per size, theme or font change)
   and the keys over it. The story plays once, the first time most of the band is on screen: the policy gets a
   new version, then the keys move to the new template one at a time (about 8 s). It draws at most about 30
   times a second while it plays, pauses while the band is off screen or the tab is hidden, and holds its last
   frame when it ends; after that the page draws nothing for it.
   'lite' tier and reduced motion: one still frame part-way through the move, painted once on a canvas that is
   never put on the page and shown as an image. Without hardware graphics the browser re-sends every canvas on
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
  const statusEl = sec.querySelector('[data-policy-status]');
  const statusText = statusEl && statusEl.querySelector('span');
  const START_AT = 0.35;   // share of the band on screen when the story starts
  const GAP = 30;          // ms between draws, at most: about 30 a second
  function colours() {
    const cs = getComputedStyle(document.documentElement), v = (k, d) => cs.getPropertyValue(k).trim() || d;
    return { ink: v('--band-art-line', '#f4f4f4'), colors: [v('--band-art-1', '#6f6f6f'), v('--band-art-2', '#4589ff')] };
  }
  const art = new window.StandingLines(Object.assign({ seed: 26 }, colours()));
  let w = 0, h = 0, dpr = 1, T = 0, last = 0, raf = 0, lastDraw = 0, onScreen = false, started = false, done = false;
  let tier = null, liveCtx = null, img = null, url = '', job = 0;

  const animated = () => tier === 'full' && !still.matches;
  const running = () => started && !done && onScreen && !document.hidden && animated();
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
  // the still: lines and keys on the canvas that is off the page, then into the image when it has decoded
  function paintStill() {
    if (!img) {
      img = new Image(); img.alt = ''; img.decoding = 'async';
      linesCv.remove(); liveCv.remove(); box.append(img);
    }
    const ctx = fit(linesCv);
    art.paintLines(ctx);
    art.drawKeys(ctx, art.stillTime(), { keep: true, still: true });
    showStatus(art.stillTime());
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
  // the policy's state beside the legend: changed only when it changes (13 times in all)
  function showStatus(t) {
    if (!statusText || !art.tags) return;
    const st = art.status(t);
    const text = st.version === 1 ? 'prod-signing v1' : `prod-signing v2 · ${st.moved} of ${st.keys} keys moved`;
    if (statusText.textContent !== text) statusText.textContent = text;
    statusEl.classList.toggle('is-v2', st.version === 2);
  }
  function draw() { if (!liveCtx) return; const t = done ? art.duration() : T; art.drawKeys(liveCtx, t); showStatus(t); }
  function size() {
    if (!tier) return;
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (statusEl) statusEl.hidden = false;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.round(r.width); h = Math.round(r.height);
    art.layout(w, h, quiet());
    if (!animated()) { paintStill(); return; }
    const linesCtx = fit(linesCv); liveCtx = fit(liveCv);
    art.paintLines(linesCtx);
    draw();
    linesCv.classList.add('is-on'); liveCv.classList.add('is-on');
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    T += last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (T >= art.duration()) { done = true; draw(); return; }   // the last frame, held
    if (now - lastDraw >= GAP) { lastDraw = now; draw(); }
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    if (running() && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    if (!running() && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  // a change of motion setting while the page is open: the still and the live layers trade places
  function remount() {
    if (animated() && img) { img.remove(); img = null; if (url) URL.revokeObjectURL(url); url = ''; job++; box.append(linesCv, liveCv); }
    size(); sync();
  }
  new ResizeObserver(size).observe(box);
  const io = new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    onScreen = e.isIntersecting && e.intersectionRatio > 0;   // an edge that only touches the screen is not on it
    if (e.intersectionRatio >= START_AT) started = true;
    if (done) io.disconnect();
    sync();
  }, { threshold: [0, 0.01, START_AT] });
  io.observe(sec);
  document.addEventListener('visibilitychange', sync);
  still.addEventListener('change', remount);
  window.addEventListener('citius:theme', () => { art.set(colours()); size(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);   // the headline settles once its font is in
  (window.CitiusTier ? window.CitiusTier.ready : Promise.resolve('full')).then((t) => { tier = t; size(); sync(); });
})();
