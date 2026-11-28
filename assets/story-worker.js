/* The scroll story's worker (see assets/story-points.js): everything heavy in the story happens here, off the
   page's main thread, the picture the visitor is nearest first.
     { type: 'build', N, seed, step, order }   -> { id, pos, pal } per picture (with the floor), then { done }
         for WebGL, which uploads the clouds to the GPU once.
     { type: 'stills', gen, N, seed, step, order, P, views, w, h, size, dpr, dist, colors, dark }
         -> { gen, id, blob } per picture (a PNG of the still), then { gen, done }
         for the 'lite' story, which only swaps images. A newer request (a resize, a theme) replaces an older one
         between two pictures.
     { type: 'morph-canvas', canvas }   the page's morph canvas (transferControlToOffscreen), kept here
     { type: 'morph', seq, N, seed, step, a, b, mix, lift, P, V, w, h, size, dpr, dist, colors, dark }
         -> { morphed: seq } once that frame is in the canvas. The 'lite' story without a GPU: the points fly
         from picture a to picture b as the visitor scrolls. Requests that arrive while a frame is painted are
         merged: only the newest is painted, so the worker never falls behind the scroll.
   The clouds are built once and kept, so new stills after a resize or a theme change cost only their painting.
   A worker that cannot draw into an OffscreenCanvas says so, and the story builds on the page instead. */
import { builder, floor, withFloor, randoms, paintStill, paintMorph } from './story-points.js?v=4';

let key = '', build = null, F = null, rnd = null, latest = 0;
const full = {};
function picture(N, seed, step, id) {
  const k = N + ':' + seed + ':' + step;
  if (k !== key) { key = k; build = builder(N, seed); F = floor(step); rnd = null; for (const x in full) delete full[x]; }
  if (!full[id]) { const f = build(id); full[id] = withFloor(N, f.pos, f.pal, F); }
  if (!rnd) rnd = randoms(full[id].pal.length);
  return full[id];
}
const breathe = () => new Promise((r) => setTimeout(r, 0));   // lets a newer request in between two pictures

// the morph: one canvas, the newest request only
let morphCv = null, morphG = null, pending = null, painting = false;
function paintPending() {
  const m = pending;
  pending = null;
  try {
    if (morphCv.width !== m.w || morphCv.height !== m.h) { morphCv.width = m.w; morphCv.height = m.h; }
    const A = picture(m.N, m.seed, m.step, m.a), B = picture(m.N, m.seed, m.step, m.b);
    paintMorph(morphG, A.pos, B.pos, A.pal, B.pal, rnd, m);
    self.postMessage({ morphed: m.seq });
  } catch (err) {
    self.postMessage({ morphError: String((err && err.message) || err) });
  }
  if (pending) setTimeout(paintPending, 0); else painting = false;
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'morph-canvas') {
    try { morphCv = m.canvas; morphG = morphCv.getContext('2d'); } catch (err) { morphCv = null; }
    if (!morphG) self.postMessage({ morphError: 'no 2D context on the morph canvas' });
    return;
  }
  if (m.type === 'morph') {
    if (!morphG) return;
    pending = m;
    if (!painting) { painting = true; setTimeout(paintPending, 0); }
    return;
  }
  if (m.type === 'stills') latest = m.gen;
  try {
    if (typeof OffscreenCanvas !== 'function' || !new OffscreenCanvas(1, 1).getContext('2d')) throw new Error('no OffscreenCanvas 2D in a worker');
    if (m.type === 'build') {
      for (const id of m.order) {
        const f = picture(m.N, m.seed, m.step, id);
        const p = f.pos.slice(), c = f.pal.slice();   // own buffers, so each transfer leaves the kept clouds whole
        self.postMessage({ id, pos: p, pal: c }, [p.buffer, c.buffer]);
      }
      self.postMessage({ done: true });
    } else if (m.type === 'stills') {
      const cv = new OffscreenCanvas(m.w, m.h), g = cv.getContext('2d');
      for (const id of m.order) {
        if (m.gen !== latest) return;
        const f = picture(m.N, m.seed, m.step, id);
        paintStill(g, f.pos, f.pal, rnd, { P: m.P, V: m.views[id], w: m.w, h: m.h, size: m.size, dpr: m.dpr, dist: m.dist, colors: m.colors, dark: m.dark });
        const blob = await cv.convertToBlob({ type: 'image/png' });
        if (m.gen !== latest) return;
        self.postMessage({ gen: m.gen, id, blob });
        await breathe();
      }
      self.postMessage({ gen: m.gen, done: true });
    }
  } catch (err) {
    self.postMessage({ error: String((err && err.message) || err) });
  }
};
