/* Standing Lines: the statement's background (see art/standing-lines.md). A seeded wall of code, drawn as
   the minimap of several source files side by side, that never moves. At the end of some lines a square
   stands for the key that the call uses, in the colour of the key's template. Several lines use the same
   key. The story is told once: the policy gets a new version that puts a new template first, then the keys
   move to it one at a time, and every square of a key changes together. Not one line of code moves.
   Plain Canvas 2D, no dependencies; the same seed and size always give the same wall and the same keys.

   Two layers, so a frame never repaints what did not change:
     art.layout(widthCss, heightCss, quiet);    // quiet: [x, y, w, h] rects where the lines lie low (the text)
     art.paintLines(ctx);                       // the wall: once per size, theme or font change
     art.drawKeys(ctx, t);                      // the squares at t seconds into the story
     art.status(t);                             // { version, moved, keys }: the page shows it beside the legend
     art.drawKeys(ctx, t, { keep: true, still: true });   // over what is on ctx, without rings (one picture)
     art.duration();                            // seconds from the first frame to the last
     art.stillTime();                           // a moment part-way through, for a still picture
   A square's colour and alpha are batched: one path per colour and alpha step, not one fill per square. */
(function (root) {
  'use strict';

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rgb(hex) {
    const h = String(hex).trim().replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (a, b, k) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));
  const STEPS = 5;   // alpha steps of the squares, from under the text to in the open

  const DEFAULTS = {
    seed: 26,
    pitch: 9,           // px from one line of code to the next
    weight: 2.5,        // px, the height of a line
    column: 250,        // px, the width of one file
    gutter: 44,         // px between files
    calls: 0.08,        // share of the lines that are calls, with a key square
    opacity: 0.3,       // of the lines
    quiet: 0.16,        // what is left of a line under the text
    feather: 72,        // px over which the quiet fades out
    square: 6,          // px, the key square
    ink: '#f4f4f4',
    colors: ['#6f6f6f', '#4589ff'],   // the old template (classical), the new one (post-quantum)
    // the story, in seconds
    keys: 12,           // keys the wall's calls use (never more than there are squares)
    hold: 1.2,          // policy v1, before it changes
    lead: 0.8,          // from the new policy version to the first key that moves
    step: 0.45,         // from one key's move to the next
    turn: 0.35,         // a key's squares change colour
    ring: 0.8,          // a ring opens round each square of a key that has just moved, and fades
    stillKeys: 7        // the still picture: this many keys moved
  };

  function StandingLines(params) { this.set(params || {}); }

  StandingLines.prototype.set = function (params) {
    this.p = Object.assign({}, DEFAULTS, this.p || {}, params);
    this.inkRgb = rgb(this.p.ink);
    this.rgbs = this.p.colors.map(rgb);
  };

  // the wall: files side by side, each a run of blocks (a header, a body one level in, sometimes a nested
  // run, a closing line, a blank), the odd comment above a block; a call ends some body lines
  StandingLines.prototype.layout = function (w, h, quiet) {
    const p = this.p, r = rng(p.seed);
    this.w = w; this.h = h; this.quietRects = quiet || [];
    const span = p.column + p.gutter, cols = Math.ceil(w / span) + 2;
    const x0 = ((w - (Math.ceil(w / span) * span - p.gutter)) / 2) - span;   // centred, a partial file at each edge
    const unit = p.column * 0.075;
    const segs = [], tags = [];
    const m = (x, y) => this.calm(x, y);
    for (let c = 0; c < cols; c++) {
      const cx = x0 + c * span;
      let y = -r() * p.pitch * 14, lastCall = -9, row = 0;
      const line = (indent, len, alpha, call) => {
        const x = cx + indent * unit, full = Math.max(10, len * p.column - indent * unit);
        // a line is one to three tokens with a small gap between them
        const parts = r() < 0.55 ? 1 : (r() < 0.7 ? 2 : 3);
        let at = x, left = full;
        for (let k = 0; k < parts; k++) {
          const wk = k === parts - 1 ? left : Math.max(6, left * (0.25 + r() * 0.5));
          if (wk > 2) segs.push([at, y, wk, alpha * m(at + wk / 2, y)]);
          at += wk + 5; left -= wk + 5;
          if (left < 6) break;
        }
        if (call && row - lastCall > 3) {
          const tx = Math.min(cx + p.column + 4, at + 4), k = m(at, y);
          tags.push({ x: Math.round(tx), y: Math.round(y - p.square / 2), step: Math.min(STEPS - 1, Math.round(((k - p.quiet) / (1 - p.quiet)) * (STEPS - 1))) });
          lastCall = row;
        }
        y += p.pitch; row++;
      };
      while (y < h + p.pitch) {
        const base = r() < 0.65 ? 0 : 1;
        if (r() < 0.22) { const nc = 1 + (r() < 0.4 ? 1 : 0); for (let k = 0; k < nc; k++) line(base, 0.4 + r() * 0.5, 0.55, false); }
        line(base, 0.35 + r() * 0.45, 1, false);
        const body = 2 + Math.floor(r() * 8);
        for (let b = 0; b < body; b++) {
          if (r() < 0.18) {   // a nested run
            const nest = 1 + Math.floor(r() * 3);
            line(base + 1, 0.3 + r() * 0.3, 0.9, false);
            for (let k = 0; k < nest; k++) line(base + 2, 0.25 + r() * 0.55, 1, r() < p.calls * 1.5);
            line(base + 1, 0.05, 0.75, false);
          } else line(base + 1, 0.25 + r() * 0.6, 1, r() < p.calls);
        }
        line(base, 0.05, 0.75, false);
        y += p.pitch * (1 + (r() < 0.3 ? 1 : 0));
        row++;
      }
    }
    // the keys: the squares in a seeded order, dealt to the keys in turn, so every key is used in several
    // places across the wall and its squares change together. A second generator, so the wall is the same.
    const rk = rng(p.seed * 7919 + 13), order = tags.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rk() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    this.keyCount = Math.min(p.keys, tags.length);
    order.forEach((ti, i) => { tags[ti].key = i % Math.max(1, this.keyCount); });
    this.segs = segs; this.tags = tags;
  };

  // how much of the art is left at (x, y): low under the text, full a feather away from it
  StandingLines.prototype.calm = function (x, y) {
    const p = this.p;
    let k = 1;
    for (const q of this.quietRects) {
      const dx = Math.max(q[0] - x, 0, x - (q[0] + q[2])), dy = Math.max(q[1] - y, 0, y - (q[1] + q[3]));
      k = Math.min(k, p.quiet + (1 - p.quiet) * smooth(0, p.feather, Math.hypot(dx, dy)));
    }
    return k;
  };

  // the lines: one path per alpha step (8 of them), never one fill per line
  StandingLines.prototype.paintLines = function (ctx) {
    const p = this.p, n = 8, paths = Array.from({ length: n }, () => new Path2D());
    for (const s of this.segs) {
      const k = Math.max(0, Math.min(n - 1, Math.round(s[3] * (n - 1))));
      paths[k].rect(Math.round(s[0]), Math.round(s[1] - p.weight / 2), Math.round(s[2]), p.weight);
    }
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = css(this.inkRgb);
    paths.forEach((path, k) => { if (!k) return; ctx.globalAlpha = p.opacity * (k / (n - 1)); ctx.fill(path); });
    ctx.globalAlpha = 1;
  };

  // the story's clock: when key j starts to move, the whole length, and a moment part-way through
  StandingLines.prototype.moveAt = function (j) { const p = this.p; return p.hold + p.lead + j * p.step; };
  StandingLines.prototype.duration = function () {
    const p = this.p, n = this.keyCount || 0;
    return n ? this.moveAt(n - 1) + Math.max(p.turn, p.ring) : p.hold + p.lead;
  };
  StandingLines.prototype.stillTime = function () {
    const k = Math.max(1, Math.min(this.p.stillKeys, this.keyCount || 1));
    return this.moveAt(k - 1) + this.p.turn + 0.01;   // key k - 1 has turned, key k has not started
  };

  StandingLines.prototype.drawKeys = function (ctx, t, opts) {
    const o = opts || {}, p = this.p, w = this.w, h = this.h, s = p.square, tags = this.tags, n = this.keyCount || 0;
    const from = this.rgbs[0], to = this.rgbs[this.rgbs.length - 1];
    if (!o.keep) ctx.clearRect(0, 0, w, h);
    // each key's progress: 0 on the old template, 1 on the new one
    const prog = [];
    for (let j = 0; j < n; j++) { const a = this.moveAt(j); prog.push(smooth(a, a + p.turn, t)); }
    // the squares, one path per colour and alpha step: the keys still on the old template, those on the new
    // one, and each key that is turning
    const groups = new Map();
    const group = (key, col) => { let g = groups.get(key); if (!g) { g = { col, paths: Array.from({ length: STEPS }, () => new Path2D()) }; groups.set(key, g); } return g; };
    for (const tg of tags) {
      const k = prog[tg.key] || 0;
      const g = k <= 0 ? group('from', from) : k >= 1 ? group('to', to) : group(tg.key, mix(from, to, k));
      g.paths[tg.step].rect(tg.x, tg.y, s, s);
    }
    for (const g of groups.values()) {
      ctx.fillStyle = css(g.col);
      g.paths.forEach((path, k) => { ctx.globalAlpha = 0.04 + 0.95 * (p.quiet + (1 - p.quiet) * (k / (STEPS - 1))); ctx.fill(path); });
    }
    // a ring opens round each square of a key that has just moved
    if (!o.still) {
      ctx.strokeStyle = css(to); ctx.lineWidth = 1;
      for (const tg of tags) {
        const k = (t - this.moveAt(tg.key)) / p.ring;
        if (!(k > 0 && k < 1)) continue;
        const z = Math.round(s + 16 * k);
        ctx.globalAlpha = (1 - k) * 0.85 * (p.quiet + (1 - p.quiet) * (tg.step / (STEPS - 1)));
        ctx.strokeRect(Math.round(tg.x + s / 2 - z / 2) + 0.5, Math.round(tg.y + s / 2 - z / 2) + 0.5, z, z);
      }
    }
    ctx.globalAlpha = 1;
  };

  // where the story is at t: the policy's version (1, then 2), and how many keys have moved
  StandingLines.prototype.status = function (t) {
    const p = this.p, n = this.keyCount || 0;
    let moved = 0;
    for (let j = 0; j < n; j++) if (t >= this.moveAt(j) + p.turn) moved++;
    return { version: t >= p.hold ? 2 : 1, moved, keys: n };
  };

  StandingLines.DEFAULTS = DEFAULTS;
  root.StandingLines = StandingLines;
})(typeof window !== 'undefined' ? window : globalThis);
