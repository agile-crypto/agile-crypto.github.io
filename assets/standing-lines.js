/* Standing Lines: the statement's background (see art/standing-lines.md). A seeded wall of code, drawn as
   the minimap of several source files side by side, that never moves. At the end of some lines a square
   stands for the template that the policy selects for that call. A policy front sweeps across the wall and
   every square it passes takes the next template: classical, then hybrid, then post-quantum. Not one line
   of code moves. Plain Canvas 2D, no dependencies; the same seed and size always give the same wall.

   Two layers, so a frame never repaints what did not change:
     art.layout(widthCss, heightCss, quiet);    // quiet: [x, y, w, h] rects where the lines lie low (the text)
     art.paintLines(ctx);                       // the wall: once per size, theme or font change
     art.drawLive(ctx, front);                  // the squares, the front and its light: only while the front moves
     art.drawLive(ctx, front, true);            // the same over what is on ctx (one still picture: lines and squares)
   front counts the sweeps done, 0 to colors.length - 1, then up to colors.length while the squares fade back.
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
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix = (a, b, k) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));
  const STEPS = 5;   // alpha steps of the squares, from under the text to in the open

  const DEFAULTS = {
    seed: 26,
    pitch: 9,           // px from one line of code to the next
    weight: 2.5,        // px, the height of a line
    column: 250,        // px, the width of one file
    gutter: 44,         // px between files
    calls: 0.08,        // share of the lines that are calls, with a template square
    opacity: 0.3,       // of the lines
    quiet: 0.16,        // what is left of a line under the text
    feather: 72,        // px over which the quiet fades out
    square: 6,          // px, the template square
    ink: '#f4f4f4',
    colors: ['#6f6f6f', '#08bdba', '#4589ff'],   // classical, hybrid, post-quantum
    label: 'prod-signing'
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
    tags.sort((a, b) => a.x - b.x);   // by x, so the front's position splits them in one search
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

  StandingLines.prototype.drawLive = function (ctx, front, keep) {
    const p = this.p, n = this.rgbs.length, w = this.w, h = this.h, s = p.square, tags = this.tags;
    if (!keep) ctx.clearRect(0, 0, w, h);
    const F = Math.max(0, Math.min(n - 1e-4, front || 0));
    const back = F > n - 1 ? smooth(0, 1, F - (n - 1)) : 0;      // the fade back to the first colour
    const rev = Math.min(n - 2, Math.floor(F)), u = back ? 1 : F - rev;
    const pad = 90, fx = -pad + u * (w + 2 * pad);                // where the front is
    const live = !back && u > 0 && u < 1, next = this.rgbs[rev + 1];
    // the light the front leaves behind it
    if (live) {
      const gr = ctx.createLinearGradient(fx - 220, 0, fx, 0);
      gr.addColorStop(0, rgba(next, 0)); gr.addColorStop(1, rgba(next, 0.09));
      ctx.fillStyle = gr; ctx.fillRect(fx - 220, 0, 220, h);
    }
    // the squares: those the front has passed take the next colour; one path per colour and alpha step
    let split = 0, lo = 0, hi = tags.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tags[mid].x < fx) lo = mid + 1; else hi = mid; }
    split = lo;
    const groups = back ? [[0, tags.length, mix(this.rgbs[n - 1], this.rgbs[0], back)]] : [[0, split, next], [split, tags.length, this.rgbs[rev]]];
    for (const [a, b, col] of groups) {
      if (a >= b) continue;
      const paths = Array.from({ length: STEPS }, () => new Path2D());
      for (let i = a; i < b; i++) paths[tags[i].step].rect(tags[i].x, tags[i].y, s, s);
      ctx.fillStyle = css(col);
      paths.forEach((path, k) => { ctx.globalAlpha = 0.04 + 0.95 * (p.quiet + (1 - p.quiet) * (k / (STEPS - 1))); ctx.fill(path); });
    }
    ctx.globalAlpha = 1;
    if (!live) return;
    // a ring opens round each square the front has just passed
    ctx.strokeStyle = css(next); ctx.lineWidth = 1;
    for (let i = split - 1; i >= 0 && fx - tags[i].x < 110; i--) {
      const tg = tags[i], k = (fx - tg.x) / 110, z = Math.round(s + 16 * k);
      ctx.globalAlpha = (1 - k) * 0.85 * (p.quiet + (1 - p.quiet) * (tg.step / (STEPS - 1)));
      ctx.strokeRect(Math.round(tg.x + s / 2 - z / 2) + 0.5, Math.round(tg.y + s / 2 - z / 2) + 0.5, z, z);
    }
    // the front: a hairline with the policy's name and its new version at the foot, inside the margins, faded
    // in and out at the ends of the sweep
    ctx.globalAlpha = 0.7; ctx.fillStyle = css(next);
    ctx.fillRect(Math.round(fx), 0, 1, h);
    const label = `${p.label} v${rev + 2}`;
    ctx.font = '500 11px "IBM Plex Mono", ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 12, mg = Math.min(32, w * 0.05);
    let lx = fx + 10 + tw > w - mg ? Math.round(fx) - 10 - tw : Math.round(fx) + 10;
    lx = Math.max(mg, Math.min(w - mg - tw, lx));
    const ly = h - 26, fade = smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u));
    ctx.globalAlpha = fade; ctx.fillRect(lx, ly - 3, 6, 6);
    ctx.globalAlpha = 0.78 * fade; ctx.fillStyle = css(this.inkRgb); ctx.fillText(label, lx + 12, ly + 0.5);
    ctx.globalAlpha = 1;
  };

  StandingLines.DEFAULTS = DEFAULTS;
  root.StandingLines = StandingLines;
})(typeof window !== 'undefined' ? window : globalThis);
