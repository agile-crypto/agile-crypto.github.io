/* The hero background: Graceful Exchange (assets/exchange.js) behind the hero's code window.
   The weave drifts sideways, and drawing it costs about as much as a whole frame, so it is not drawn per frame.
   The canvas is wider than the hero by one strip (STRIP px). It is drawn once and slid left by a Web Animation of
   its transform, which the compositor runs by itself, one screen pixel at a time (steps), with no script per
   frame. When it has slid a whole strip (about every 22 s), the weave is drawn again from there and the slide
   starts over. A frame at offset o shows the world from x = o, so the new drawing is exactly where the slid one
   ended. The mask sits on the wrapper (.hero-art), so the fade stays put while the canvas moves under it.
   It drifts only on the 'full' motion tier (assets/tier.js) and without reduced motion. Otherwise the weave holds
   still, and the drawn canvas is swapped for an image of itself: without hardware graphics the browser re-sends
   every canvas on the page to the compositor whenever anything on the page changes, and an image is drawn once.
   Tablets and phones hide it (CSS), and it is not drawn there at all. */
(function () {
  'use strict';
  const PARAMS = {
    seed: 7, lines: 34, speed: 22, stage: 150, swap: 0.42, migrate: 0.035, curve: 0.62,
    weight: 1.25, opacity: 0.55, colors: ['#a8a8a8', '#0f62fe', '#009d9a'], background: '#ffffff'
  };
  const STRIP = 480;   // px; at 22 px a second the weave is drawn again every 22 s
  const hero = document.querySelector('.hero');
  const box = hero && hero.querySelector('.hero-art');
  const canvas = box && box.querySelector('canvas');
  if (!canvas || !window.GracefulExchange) return;
  const ctx = canvas.getContext('2d', { alpha: false });   // the weave paints its own ground
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  function themed() {
    const cs = getComputedStyle(document.documentElement), v = (k, d) => cs.getPropertyValue(k).trim() || d;
    const dark = document.documentElement.dataset.theme === 'dark';
    return Object.assign({}, PARAMS, {
      colors: [v('--art-1', PARAMS.colors[0]), v('--art-2', PARAMS.colors[1]), v('--art-3', PARAMS.colors[2])],
      background: v('--art-bg', PARAMS.background),
      opacity: dark ? 0.7 : PARAMS.opacity
    });
  }
  const art = new window.GracefulExchange(themed());
  let w = 0, h = 0, dpr = 0, base = 0, onScreen = true, tier = null, anim = null, img = null, url = '', job = 0, frozen = false;

  const drifting = () => tier === 'full' && !still.matches && typeof canvas.animate === 'function';
  const running = () => onScreen && !document.hidden && drifting() && w > 0;

  function size() {
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(box).display === 'none') { w = 0; sync(); return; }
    const nw = Math.round(r.width), nh = Math.round(r.height), nd = Math.min(window.devicePixelRatio || 1, 1.5);
    if (nw === w && nh === h && nd === dpr) return;
    w = nw; h = nh; dpr = nd;   // faint thin lines: 1.5 is sharp enough and a third of 2's pixels
    const cw = w + STRIP;
    canvas.style.width = cw + 'px'; canvas.style.height = h + 'px';
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(h * dpr);
    paint();
    sync();
  }
  function paint() {
    if (!w) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    art.draw(ctx, w + STRIP, h, base);
    if (frozen) freeze();
  }
  // the weave at rest: the canvas leaves the page and an image of it takes its place (once it has decoded)
  function freeze() {
    const mine = ++job;
    canvas.toBlob((b) => {
      if (!b || mine !== job || !frozen) return;
      const next = URL.createObjectURL(b), was = url;
      const probe = new Image(); probe.src = next;
      probe.decode().catch(() => {}).then(() => {
        if (mine !== job || !frozen) { URL.revokeObjectURL(next); return; }
        if (!img) { img = new Image(); img.alt = ''; img.decoding = 'async'; }
        img.style.width = canvas.style.width; img.style.height = canvas.style.height;
        img.src = next; url = next;
        if (canvas.isConnected) canvas.replaceWith(img);
        if (was) URL.revokeObjectURL(was);
      });
    }, 'image/png');
  }
  function thaw() {
    job++;
    if (img && img.isConnected) img.replaceWith(canvas);
    img = null;
    if (url) URL.revokeObjectURL(url);
    url = '';
  }
  function slide() {
    const px = Math.max(1, Math.round(STRIP * (window.devicePixelRatio || 1)));   // whole screen pixels: never a blur
    anim = canvas.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${-STRIP}px, 0, 0)` }],
      { duration: (STRIP / PARAMS.speed) * 1000, easing: `steps(${px}, end)`, fill: 'forwards' });
    anim.onfinish = () => { base += STRIP; paint(); anim.cancel(); slide(); };   // one task: no frame in between
  }
  function sync() {
    if (running()) { if (!anim) slide(); else if (anim.playState === 'paused') anim.play(); }
    else if (anim && anim.playState === 'running') anim.pause();
  }
  // the motion setting decides between the drifting canvas and the still image
  function settle() {
    if (!tier) return;
    if (drifting()) { frozen = false; thaw(); }
    else if (!frozen) {
      frozen = true;
      if (anim) { anim.cancel(); anim = null; base = 0; paint(); }   // back to the start of the weave, then its image
      else if (w) freeze();                                          // the weave drawn at load is the still
    }
    sync();
  }
  new ResizeObserver(size).observe(box);
  new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  still.addEventListener('change', settle);
  window.addEventListener('citius:theme', () => { const p = themed(); art.set({ colors: p.colors, background: p.background, opacity: p.opacity }); paint(); });
  (window.CitiusTier ? window.CitiusTier.ready : Promise.resolve('full')).then((t) => { tier = t; settle(); });
  size();
})();
