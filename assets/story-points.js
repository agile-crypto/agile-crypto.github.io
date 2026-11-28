/* The point sculptures of the scroll story (assets/story.js): eight pictures of the same number of points, built
   from seeded generators, so a picture never changes between loads. This module has no DOM access: the story runs
   it in a Web Worker (assets/story-worker.js), so building the clouds (tens of milliseconds each, several times that
   on a phone) never holds up a scroll. A browser without module workers or OffscreenCanvas runs it on the page,
   one picture per idle slot. */

// the pictures, in story order: one per beat (assets/story.js keeps the matching positions and turns)
export const IDS = ['intent', 'keyA', 'keyB', 'migrate', 'policy', 'providers', 'lock', 'token'];
export const INK = 0, GRAY = 1, BLUE = 2, TEAL = 3, DUST = 4, RED = 5;

// ---------------------------------------------------------------- seeded generators
export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class Cloud {
  constructor(cap) { this.cap = cap; this.n = 0; this.pos = new Float32Array(cap * 3); this.pal = new Float32Array(cap); this.tag = new Int16Array(cap).fill(-1); }
  add(x, y, z, p, tag = -1) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.pal[i] = p; this.tag[i] = tag;
  }
}
// a 2D shape drawn in world units (y up) on a small canvas, read back as pixels: its area and its outline
function raster(x0, y0, x1, y1, s, draw) {
  const w = Math.ceil((x1 - x0) * s), h = Math.ceil((y1 - y0) * s);
  const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(s, 0, 0, -s, -x0 * s, y1 * s);
  g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = 'round'; g.lineCap = 'round';
  draw(g);
  const a = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 127;
  const edge = [];
  let area = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y)) continue;
    area++;
    if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) edge.push(x, y);
  }
  return { x0, y1, s, w, h, on, edge, area: area / (s * s) };
}
// a solid from a shape: its outline as a wall through the thickness, its faces as a regular dot matrix
function solid(c, R, n, rng, o) {
  const depth = o.depth ?? 0.3, pal = o.pal ?? GRAY, z0 = o.z ?? 0, tag = o.tag ?? -1;
  const ne = Math.round(n * (o.edge ?? 0.42)), nf = n - ne;
  for (let i = 0; i < ne && R.edge.length; i++) {
    const k = ((rng() * R.edge.length) / 2 | 0) * 2;
    const x = R.x0 + (R.edge[k] + rng()) / R.s, y = R.y1 - (R.edge[k + 1] + rng()) / R.s;
    c.add(x, y, z0 + (rng() - 0.5) * depth, pal, tag ?? -1);
  }
  const step = Math.sqrt((2 * R.area) / Math.max(1, nf));
  const sites = [];
  const ox = rng() * step, oy = rng() * step, xs = R.w / R.s, ys = R.h / R.s;
  for (let y = R.y1 - oy; y > R.y1 - ys; y -= step) {
    for (let x = R.x0 + ox; x < R.x0 + xs; x += step) if (R.on(((x - R.x0) * R.s) | 0, ((R.y1 - y) * R.s) | 0)) sites.push(x, y);
  }
  const m = sites.length / 2;
  if (!m) return;
  const order = Array.from({ length: m }, (_, i) => i);
  for (let i = m - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
  for (let i = 0; i < nf; i++) {
    const j = order[i % m], lap = (i / m) | 0;
    const jx = lap > 1 ? (rng() - 0.5) * step : 0, jy = lap > 1 ? (rng() - 0.5) * step : 0;
    c.add(sites[j * 2] + jx, sites[j * 2 + 1] + jy, z0 + (lap % 2 ? -1 : 1) * depth / 2, pal, tag);
  }
}
function sphere(c, n, r, pal) {
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - y * y), th = i * ga;
    c.add(Math.cos(th) * rr * r, y * r, Math.sin(th) * rr * r, pal);
  }
}
function ring(c, n, R, tiltX, tiltZ, pal, rng) {
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX), cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2, r = R + (rng() - 0.5) * 0.06;
    let x = Math.cos(th) * r, y = (rng() - 0.5) * 0.04, z = Math.sin(th) * r;
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    c.add(x * cz - y1 * sz, x * sz + y1 * cz, z1, pal);
  }
}
// a box: its twelve edges as lines of points, its six faces as a sparse lattice
function box(c, n, cx, cy, cz, w, h, d, pal, rng, edgeShare = 0.5) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const E = [];
  for (const y of [-hh, hh]) for (const z of [-hd, hd]) E.push([[-hw, y, z], [hw, y, z]]);
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) E.push([[x, -hh, z], [x, hh, z]]);
  for (const x of [-hw, hw]) for (const y of [-hh, hh]) E.push([[x, y, -hd], [x, y, hd]]);
  const len = (e) => Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1], e[1][2] - e[0][2]);
  const L = E.reduce((s, e) => s + len(e), 0), ne = Math.round(n * edgeShare);
  for (const e of E) {
    const k = Math.round((ne * len(e)) / L);
    for (let i = 0; i < k; i++) {
      const t = (i + 0.5) / k;
      c.add(cx + e[0][0] + (e[1][0] - e[0][0]) * t, cy + e[0][1] + (e[1][1] - e[0][1]) * t, cz + e[0][2] + (e[1][2] - e[0][2]) * t, pal);
    }
  }
  const F = [['x', w, h, d], ['y', w, d, h], ['z', h, d, w]];
  const area = 2 * (w * h + w * d + h * d), nf = Math.max(0, n - ne), step = Math.sqrt(area / Math.max(1, nf));
  for (const [ax] of F) {
    for (const sgn of [-1, 1]) {
      const [uMax, vMax] = ax === 'x' ? [w, h] : ax === 'y' ? [w, d] : [h, d];
      for (let u = step / 2; u < uMax; u += step) for (let v = step / 2; v < vMax; v += step) {
        if (rng() > 0.92) continue;
        const a = u - uMax / 2, b = v - vMax / 2;
        if (ax === 'x') c.add(cx + a, cy + b, cz + sgn * hd, pal);       // front and back
        else if (ax === 'y') c.add(cx + a, cy + sgn * hh, cz + b, pal);  // top and bottom
        else c.add(cx + sgn * hw, cy + a, cz + b, pal);                  // the two ends
      }
    }
  }
}
function arc(c, n, p0, p1, p2, pal, rng) {
  for (let i = 0; i < n; i++) {
    const t = i / n;
    if ((t * 18) % 1 > 0.62) continue;   // dashes
    const u = 1 - t;
    c.add(u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1], (rng() - 0.5) * 0.05, pal);
  }
}
function dust(c, n, rng) {
  for (let i = 0; i < n; i++) {
    const u = rng() * 2 - 1, th = rng() * Math.PI * 2, r = 2.3 + rng() * 1.4, s = Math.sqrt(1 - u * u);
    c.add(Math.cos(th) * s * r * 1.15, u * r * 0.55, Math.sin(th) * s * r * 0.6, DUST);
  }
}
// the morph pairs points by their place along a Z-order curve, so a point travels to a near place in the next picture
function zorder(c) {
  const n = c.n, key = new Float64Array(n), idx = new Uint32Array(n);
  const part = (v) => { v &= 0x3ff; v = (v | (v << 8)) & 0x00ff00ff; v = (v | (v << 4)) & 0x0f0f0f0f; v = (v | (v << 2)) & 0x33333333; return (v | (v << 1)) & 0x55555555; };
  for (let i = 0; i < n; i++) {
    const x = Math.max(0, Math.min(1023, ((c.pos[i * 3] + 3.4) / 6.8) * 1023)) | 0;
    const y = Math.max(0, Math.min(1023, ((c.pos[i * 3 + 1] + 2.6) / 5.2) * 1023)) | 0;
    key[i] = part(x) | (part(y) << 1); idx[i] = i;
  }
  idx.sort((a, b) => key[a] - key[b]);
  const pos = new Float32Array(c.cap * 3), pal = new Float32Array(c.cap), tag = new Int16Array(c.cap).fill(-1);
  for (let k = 0; k < n; k++) { const i = idx[k]; pos.set(c.pos.subarray(i * 3, i * 3 + 3), k * 3); pal[k] = c.pal[i]; tag[k] = c.tag[i]; }
  c.pos = pos; c.pal = pal; c.tag = tag;
  return c;
}

// ---------------------------------------------------------------- the pictures
const TEETH_X = [-0.72, -0.36, 0, 0.36, 0.72, 1.08, 1.44], TOOTH_W = 0.24, BLADE_Y = -0.2;
const TEETH_A = [0.3, 0.52, 0.36, 0.6, 0.34, 0.5, 0.4];     // ECDSA's cut
const TEETH_B = [0.58, 0.28, 0.62, 0.34, 0.6, 0.3, 0.54];   // ML-DSA's cut
function keyShape(c, n, rng, o = {}) {
  const sc = o.scale || 1, dx = o.x || 0, dy = o.y || 0, bodyPal = o.body ?? INK, teethPal = o.teeth ?? GRAY;
  const cut = o.cut || TEETH_A;
  const body = raster(-2.5, -0.85, 2.45, 0.85, 90, (g) => {
    g.beginPath(); roundRect(g, -2.45, -0.75, 1.5, 1.5, 0.36); g.moveTo(-1.38, 0); g.arc(-1.7, 0, 0.32, 0, Math.PI * 2, true); g.fill('evenodd');
    g.beginPath(); g.moveTo(-1.02, -0.2); g.lineTo(2.05, -0.2); g.lineTo(2.4, 0); g.lineTo(2.05, 0.2); g.lineTo(-1.02, 0.2); g.closePath(); g.fill();
  });
  const teeth = raster(-1.0, -0.9, 1.7, -0.15, 90, (g) => {
    g.beginPath();
    TEETH_X.forEach((x, i) => g.rect(x - TOOTH_W / 2, BLADE_Y - cut[i], TOOTH_W, cut[i] + 0.04));
    g.fill();
  });
  const start = c.n;
  solid(c, body, Math.round(n * 0.74), rng, { depth: 0.22, pal: bodyPal, edge: 0.44 });
  const t0 = c.n;
  solid(c, teeth, n - (c.n - start), rng, { depth: 0.2, pal: teethPal, edge: 0.5 });
  for (let i = t0; i < c.n; i++) {   // each tooth's points know their tooth, so a re-cut can stretch them
    const x = c.pos[i * 3];
    let k = 0, best = 9;
    TEETH_X.forEach((tx, j) => { const d = Math.abs(x - tx); if (d < best) { best = d; k = j; } });
    c.tag[i] = k;
  }
  for (let i = start; i < c.n; i++) { c.pos[i * 3] = c.pos[i * 3] * sc + dx; c.pos[i * 3 + 1] = c.pos[i * 3 + 1] * sc + dy; c.pos[i * 3 + 2] *= sc; }
}
function roundRect(g, x, y, w, h, r) {
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

// each picture is built the first time it is needed: the one on view at once, the others while the browser
// is idle. Every builder has its own seed, so a picture is the same whichever order they run in.
function makers(N, seed) {
  return {
    // intent: a sphere in its orbit (the request says what it needs, nothing more)
    intent(out) {
      const r = rng32(seed + 1), c = new Cloud(N);
      sphere(c, Math.round(N * 0.6), 1.12, INK);
      ring(c, Math.round(N * 0.2), 1.85, 1.18, 0.38, BLUE, r);
      dust(c, N - c.n, r);
      out.intent = zorder(c);
    },
    // the key, cut for ECDSA, then the same points re-cut for ML-DSA (identity kept: only the teeth move)
    key(out) {
      const r = rng32(seed + 2), c = new Cloud(N);
      keyShape(c, Math.round(N * 0.8), r, { body: INK, teeth: GRAY });
      dust(c, N - c.n, r);
      out.keyA = zorder(c);
      const b = new Cloud(N);
      b.n = N; b.pos.set(out.keyA.pos); b.pal.set(out.keyA.pal); b.tag.set(out.keyA.tag);
      for (let i = 0; i < N; i++) {
        const k = b.tag[i];
        if (k < 0) continue;
        const y = b.pos[i * 3 + 1], depthA = BLADE_Y - y;   // how far under the blade, in A's tooth
        b.pos[i * 3 + 1] = BLADE_Y - depthA * (TEETH_B[k] / TEETH_A[k]);
        b.pal[i] = BLUE;
      }
      out.keyB = b;
    },
    // migration: the key, now version 2, inside the target provider; the source provider empty behind it
    migrate(out) {
      const r = rng32(seed + 3), c = new Cloud(N);
      box(c, Math.round(N * 0.2), -1.55, -0.1, 0, 1.4, 1.4, 1.4, GRAY, r, 0.62);
      box(c, Math.round(N * 0.22), 1.55, -0.1, 0, 1.4, 1.4, 1.4, BLUE, r, 0.62);
      keyShape(c, Math.round(N * 0.3), r, { scale: 0.27, x: 1.6, y: -0.06, body: INK, teeth: BLUE, cut: TEETH_B });
      arc(c, Math.round(N * 0.08), [-1.55, 0.78], [0, 2.1], [1.55, 0.78], BLUE, r);
      dust(c, N - c.n, r);
      out.migrate = zorder(c);
    },
    // policy: a shield holding its rules, two allowed and one refused
    policy(out) {
      const r = rng32(seed + 4), c = new Cloud(N);
      const shield = raster(-1.4, -1.65, 1.4, 1.5, 80, (g) => {
        g.beginPath(); g.moveTo(-1.3, 1.25); g.quadraticCurveTo(0, 1.55, 1.3, 1.25); g.lineTo(1.3, 0.1);
        g.quadraticCurveTo(1.2, -1.0, 0, -1.6); g.quadraticCurveTo(-1.2, -1.0, -1.3, 0.1); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-1.02, 1.0); g.quadraticCurveTo(0, 1.24, 1.02, 1.0); g.lineTo(1.02, 0.12);
        g.quadraticCurveTo(0.94, -0.8, 0, -1.26); g.quadraticCurveTo(-0.94, -0.8, -1.02, 0.12); g.closePath();
        g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over';
      });
      solid(c, shield, Math.round(N * 0.42), r, { depth: 0.34, pal: GRAY, edge: 0.5 });
      const bar = (y, w) => raster(-0.8, y - 0.12, 0.8, y + 0.12, 90, (g) => { g.fillRect(-0.7, y - 0.07, w, 0.14); });
      solid(c, bar(0.55, 1.4), Math.round(N * 0.08), r, { depth: 0.12, pal: BLUE, edge: 0.4, z: 0.04 });
      solid(c, bar(0.1, 1.2), Math.round(N * 0.08), r, { depth: 0.12, pal: BLUE, edge: 0.4, z: 0.04 });
      solid(c, bar(-0.35, 1.0), Math.round(N * 0.07), r, { depth: 0.12, pal: RED, edge: 0.4, z: 0.04 });
      dust(c, N - c.n, r);
      out.policy = zorder(c);
    },
    // providers: three units, the same call on each; the FIPS one is in use
    providers(out) {
      const r = rng32(seed + 5), c = new Cloud(N);
      [[0.95, GRAY], [0, GRAY], [-0.95, BLUE]].forEach(([y, p]) => {
        box(c, Math.round(N * 0.22), 0, y, 0, 3.5, 0.52, 1.5, p, r, 0.5);
        for (let k = 0; k < 3; k++) for (let j = 0; j < 14; j++) c.add(1.25 + k * 0.17 + (r() - 0.5) * 0.05, y + (r() - 0.5) * 0.08, 0.76, TEAL);
      });
      dust(c, N - c.n, r);
      out.providers = zorder(c);
    },
    // access control: a lock; the key names it lets through are patterns in the caller's token
    lock(out) {
      const r = rng32(seed + 6), c = new Cloud(N);
      const body = raster(-1.15, -1.45, 1.15, 0.35, 90, (g) => {
        g.beginPath(); roundRect(g, -1.05, -1.35, 2.1, 1.6, 0.16);
        g.moveTo(0.2, -0.4); g.arc(0, -0.4, 0.2, 0, Math.PI * 2, true);
        g.rect(-0.08, -0.95, 0.16, 0.45); g.fill('evenodd');
      });
      solid(c, body, Math.round(N * 0.5), r, { depth: 0.6, pal: GRAY, edge: 0.4 });
      const shackle = raster(-0.95, 0.1, 0.95, 1.45, 90, (g) => {
        g.beginPath(); g.lineWidth = 0.26; g.moveTo(-0.66, 0.15); g.lineTo(-0.66, 0.68); g.arc(0, 0.68, 0.66, Math.PI, 0, true); g.lineTo(0.66, 0.15); g.stroke();
      });
      solid(c, shackle, Math.round(N * 0.18), r, { depth: 0.26, pal: INK, edge: 0.5 });
      const hole = raster(-0.4, -1.1, 0.4, -0.1, 120, (g) => { g.beginPath(); g.lineWidth = 0.05; g.arc(0, -0.4, 0.28, 0, Math.PI * 2); g.stroke(); });
      solid(c, hole, Math.round(N * 0.04), r, { depth: 0.04, pal: BLUE, edge: 0.6, z: 0.31 });
      dust(c, N - c.n, r);
      out.lock = zorder(c);
    },
    // authorization: a token that grants one operation at a time
    token(out) {
      const r = rng32(seed + 7), c = new Cloud(N);
      const disc = raster(-1.45, -1.45, 1.45, 1.45, 80, (g) => { g.beginPath(); g.arc(0, 0, 1.38, 0, Math.PI * 2); g.moveTo(1.12, 0); g.arc(0, 0, 1.12, 0, Math.PI * 2, true); g.fill('evenodd'); });
      solid(c, disc, Math.round(N * 0.34), r, { depth: 0.24, pal: GRAY, edge: 0.5 });
      const inner = raster(-1.15, -1.15, 1.15, 1.15, 80, (g) => { g.beginPath(); g.arc(0, 0, 1.0, 0, Math.PI * 2); g.fill(); });
      solid(c, inner, Math.round(N * 0.22), r, { depth: 0.08, pal: INK, edge: 0.3 });
      const check = raster(-0.8, -0.7, 0.8, 0.7, 100, (g) => { g.beginPath(); g.lineWidth = 0.2; g.moveTo(-0.52, 0.0); g.lineTo(-0.14, -0.4); g.lineTo(0.58, 0.42); g.stroke(); });
      solid(c, check, Math.round(N * 0.14), r, { depth: 0.12, pal: BLUE, edge: 0.4, z: 0.12 });
      dust(c, N - c.n, r);
      out.token = zorder(c);
    },
  };
}
const GROUP = { intent: 'intent', keyA: 'key', keyB: 'key', migrate: 'migrate', policy: 'policy', providers: 'providers', lock: 'lock', token: 'token' };
// the floor: one grid of faint points under every picture, the same in all of them, so it never moves but turns
export function floor(step) {
  const pts = [];
  for (let x = -3.2; x <= 3.2 + 1e-6; x += step) for (let z = -2.2; z <= 2.2 + 1e-6; z += step) pts.push(x, -1.95, z);
  return new Float32Array(pts);
}


// build(N, seed, id) -> { pos: Float32Array(N * 3), pal: Float32Array(N) }; keyA and keyB come from one builder
export function builder(N, seed) {
  const make = makers(N, seed), out = {};
  return (id) => {
    if (!out[id]) make[GROUP[id]](out);
    const c = out[id];
    return { pos: c.pos.subarray(0, N * 3), pal: c.pal.subarray(0, N) };
  };
}

// ---------------------------------------------------------------- one still picture, painted in 2D
// The 'lite' story shows one still per beat. It is painted here (in the worker, or on the page without one) with
// the same projection as the WebGL shader at rest: each point a small square, sized by its depth, batched into
// one path per colour, so a picture is six fills, not ten thousand.
//   g: a 2D context of s.w x s.h device pixels; pos, pal: the picture with the floor; rnd: 4 numbers per point
//   s: { P, V (column-major 4x4), w, h, size, dpr, dist, colors: [[r, g, b, a] 0..1], dark }
export function paintStill(g, pos, pal, rnd, s) {
  const P = s.P, V = s.V, w = s.w, h = s.h, base = s.size * s.dpr, n = pal.length;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = s.dark ? 'lighter' : 'source-over';
  const paths = s.colors.map(() => new Path2D());
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], cw = -(V[2] * x + V[6] * y + V[10] * z + V[14]);
    if (cw < 0.1) continue;
    const q = base * (0.8 + 0.45 * rnd[i * 4 + 1]) * (s.dist / Math.max(0.5, cw));
    paths[pal[i] | 0].rect((P[0] * vx / cw * 0.5 + 0.5) * w - q / 2, (0.5 - P[5] * vy / cw * 0.5) * h - q / 2, q, q);
  }
  paths.forEach((p, i) => {
    const c = s.colors[i];
    g.fillStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
    g.globalAlpha = c[3] * 0.85;
    g.fill(p);
  });
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// ---------------------------------------------------------------- one frame of a morph, painted in 2D
// The 'lite' story without a GPU: the points of picture A fly to their places in picture B as the visitor scrolls,
// with the WebGL shader's own timing (a sweep from left to right, a little random delay, a lift in flight), and
// painted like a still: a small square per point, one path per colour. At mix 0 it is A's still, at mix 1 B's.
//   a, b: pos of the two pictures (with the floor); pa, pb: their palettes; s: as paintStill, plus mix and lift
export function paintMorph(g, a, b, pa, pb, rnd, s) {
  const P = s.P, V = s.V, w = s.w, h = s.h, base = s.size * s.dpr, n = pa.length, mix = s.mix, lift = s.lift;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = s.dark ? 'lighter' : 'source-over';
  const paths = s.colors.map(() => new Path2D());
  for (let i = 0; i < n; i++) {
    const j = i * 3, r = i * 4;
    const ax = a[j], ay = a[j + 1], az = a[j + 2], dx = b[j] - ax, dy = b[j + 1] - ay, dz = b[j + 2] - az;
    const sweep = Math.min(1, Math.max(0, (ax + 3) / 6));
    const d = 0.6 * (0.7 * sweep + 0.3 * rnd[r]);
    let t = Math.min(1, Math.max(0, (mix - d) / 0.4));
    t = t * t * (3 - 2 * t);
    let x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
    if (t > 0 && t < 1) {
      const travel = Math.min(1, Math.hypot(dx, dy, dz) * 1.4);
      if (travel > 0) {
        const ang = rnd[r + 2] * 6.2831853, ux = Math.cos(ang), uy = Math.sin(ang) * 0.7, uz = 0.8 + rnd[r + 3];
        const k = Math.sin(Math.PI * t) * lift * travel * (0.35 + 0.65 * rnd[r + 3]) / Math.hypot(ux, uy, uz);
        x += ux * k; y += uy * k; z += uz * k;
      }
    }
    const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], cw = -(V[2] * x + V[6] * y + V[10] * z + V[14]);
    if (cw < 0.1) continue;
    const q = base * (0.8 + 0.45 * rnd[r + 1]) * (s.dist / Math.max(0.5, cw));
    paths[(t < 0.5 ? pa[i] : pb[i]) | 0].rect((P[0] * vx / cw * 0.5 + 0.5) * w - q / 2, (0.5 - P[5] * vy / cw * 0.5) * h - q / 2, q, q);
  }
  paths.forEach((p, i) => {
    const c = s.colors[i];
    g.fillStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
    g.globalAlpha = c[3] * 0.85;
    g.fill(p);
  });
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
// the points every picture shares, after its own: the floor grid, in the dust colour; and the per-point random
// numbers (size, delay, direction of flight), the same on the page and in the worker
export function withFloor(N, pos, pal, F) {
  const P = new Float32Array(N * 3 + F.length), C = new Float32Array(N + F.length / 3);
  P.set(pos); P.set(F, N * 3); C.set(pal); C.fill(DUST, N);
  return { pos: P, pal: C };
}
export function randoms(total) { const r = rng32(99), a = new Float32Array(total * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
