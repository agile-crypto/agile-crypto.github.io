/* The scroll story in "What Citius lets you do" (#how). One sculpture of points re-forms into each part of the
   API while its chapter passes the middle of the screen: an intent (a sphere in its orbit), the key and its
   re-cut teeth (TransformKey), the key moving into another provider (MigrateKey), a policy (a shield of rules),
   three providers, access control (a lock) and authorization (a token).

   Native scroll is the only conductor (Meng To, scroll-scrubbed-visual-sequence): the same scroll position gives
   the same picture, forward or back. Nothing is drawn while the page is still: a frame is drawn only while the
   picture eases toward the scroll position or follows the pointer, and the loop stops when it has arrived.

   Cost, by design:
   - Everything heavy runs in a Web Worker (assets/story-worker.js, with assets/story-points.js), the nearest
     picture first, so it never holds up the page. Without module workers it runs on the page, one piece per idle
     slot.
   - 'full' motion tier (assets/tier.js), WebGL: the worker builds the point clouds; each is uploaded to the GPU
     once, and a frame binds two of them while the shader moves every point (one draw call). The page's own work
     per frame is a few numbers.
   - 'lite' tier (no hardware graphics) or no WebGL: the worker paints one still picture per chapter and hands it
     over as an image. At rest the page shows that image and has no canvas on view: without hardware graphics
     the browser re-sends every canvas to the compositor whenever anything on the page changes, while an image
     is drawn once and kept. Between two pictures the points still fly as the visitor scrolls: the worker paints
     each frame of the morph into a canvas it owns (OffscreenCanvas), the newest asked for only, and the page
     sends it a few numbers a frame. The canvas is shown only while a morph is on view. Without OffscreenCanvas
     the two images cross-fade instead.
   - Reduced motion: the pictures change without morphing or fading. No script: the chapters stand as text. */
import { IDS, floor, builder, withFloor, randoms, paintStill } from './story-points.js?v=4';

const section = document.getElementById('how');
const stage = section && section.querySelector('[data-story-stage]');
const frame = stage && stage.querySelector('.story__frame');
let canvas = stage && stage.querySelector('canvas.story__canvas');
const chapters = section ? [...section.querySelectorAll('.story__ch')] : [];
const railLinks = section ? [...section.querySelectorAll('.story__rail a')] : [];
const chips = stage ? [...stage.querySelectorAll('.story__chip')].map((el) => {
  const a = (el.dataset.at || '0,0,0').split(',').map(Number);
  const side = el.dataset.side || 'r';
  return { el, beat: +el.dataset.beat, at: [a[0], a[1], a[2] || 0], side, s: side, w: 0, on: false, x: NaN, y: NaN };
}) : [];
const rpcEl = stage && stage.querySelector('[data-story-rpc]');
const nameEl = stage && stage.querySelector('[data-story-name]');
const barEl = stage && stage.querySelector('.story__progress i');
const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
const narrowMQ = matchMedia('(max-width: 1023px)');
const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
const force2d = /[?&]story=2d\b/.test(location.search);
const T0 = performance.now();

// ---------------------------------------------------------------- the beats: one picture each, at a place in the chapters
// q counts chapters: 1.5 is the middle of the second chapter. rot is the sculpture's turn (x, y) at that beat.
const BEATS = [
  { id: 'intent',    q: 0.42, rot: [0.22, -0.42] },
  { id: 'keyA',      q: 1.2,  rot: [0.2, -0.5] },
  { id: 'keyB',      q: 1.74, rot: [0.16, 0.3] },
  { id: 'migrate',   q: 2.5,  rot: [0.42, -0.5] },
  { id: 'policy',    q: 3.5,  rot: [0.1, 0.42] },
  { id: 'providers', q: 4.5,  rot: [0.52, -0.58] },
  { id: 'lock',      q: 5.5,  rot: [0.12, 0.46] },
  { id: 'token',     q: 6.5,  rot: [0.22, -0.36] }
];
if (BEATS.some((b, i) => b.id !== IDS[i])) throw new Error('story: beats and pictures differ');
const SEED = 2035;
const N = innerWidth < 640 ? 5200 : innerWidth >= 1600 ? 10500 : 8800;
const FLOOR_STEP = innerWidth < 640 ? 0.26 : 0.2;   // a grid of faint points under every picture, the same in all
const FLOOR = floor(FLOOR_STEP);
const NF = FLOOR.length / 3, TOTAL = N + NF;
const RND = randoms(TOTAL);

// ---------------------------------------------------------------- the pictures, as they arrive
const frames = new Array(BEATS.length).fill(null);   // { pos: Float32Array(TOTAL * 3), pal: Float32Array(TOTAL) }, with the floor
let renderer = null, stillGen = 0;
function got(k, pos, pal) {
  if (k < 0 || frames[k]) return;
  frames[k] = { pos, pal };
  if (renderer && renderer.upload) renderer.upload(k, frames[k]);
  kick();
}
function gotStill(gen, k, blob) {
  if (gen !== stillGen || k < 0 || !renderer || !renderer.put) return;
  renderer.put(k, URL.createObjectURL(blob));
  if (morph) kick(); else drawStill();   // no frame needed: at most an image source changes, and it decodes off the main thread
}
const nearest = (first) => IDS.map((_, i) => i).sort((a, b) => Math.abs(a - first) - Math.abs(b - first) || a - b).map((i) => IDS[i]);

// one worker for the whole visit; if it cannot run, its last request is done on the page instead
let worker = null, workerOff = false, lastAsk = null;
function getWorker() {
  if (worker || workerOff) return worker;
  try {
    worker = new Worker(new URL('./story-worker.js?v=4', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const d = e.data;
      if (d.morphed) onMorphed(d.morphed);
      else if (d.morphError) { console.warn('story: morph', d.morphError); morphOff(); }
      else if (d.error) { console.warn('story: worker', d.error); workerFails(); }
      else if (d.pos) got(IDS.indexOf(d.id), d.pos, d.pal);
      else if (d.blob) gotStill(d.gen, IDS.indexOf(d.id), d.blob);
    };
    worker.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); workerFails(); };
  } catch (e) { worker = null; workerOff = true; }
  return worker;
}
function workerFails() {
  if (worker) worker.terminate();
  worker = null; workerOff = true;
  morphOff();
  if (lastAsk) onPage(lastAsk);
}
function ask(m) {
  lastAsk = m;
  const wk = getWorker();
  if (wk) wk.postMessage(m); else onPage(m);
}
// the same work on the page, a piece per idle slot
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(() => f({ timeRemaining: () => 10 }), 60));
let pageBuild = null;
function pageFrame(k) {
  if (!frames[k]) {
    pageBuild = pageBuild || builder(N, SEED);
    const f = pageBuild(IDS[k]), c = withFloor(N, f.pos, f.pal, FLOOR);
    got(k, c.pos, c.pal);
  }
  return frames[k];
}
function onPage(m) {
  const order = m.order.slice();
  if (m.type === 'build') {
    const step = (d) => {
      do { const id = order.shift(); if (id) pageFrame(IDS.indexOf(id)); } while (order.length && d && d.timeRemaining() > 40);
      if (order.length) idle(step);
    };
    idle(step);
    return;
  }
  const cv = document.createElement('canvas');   // never on the page: it only paints the stills
  cv.width = m.w; cv.height = m.h;
  const g = cv.getContext('2d');
  const step = () => {
    if (m.gen !== stillGen || !order.length) return;
    const id = order.shift(), k = IDS.indexOf(id), f = pageFrame(k);
    paintStill(g, f.pos, f.pal, RND, Object.assign({}, m, { V: m.views[id] }));
    cv.toBlob((b) => { if (b) gotStill(m.gen, k, b); if (order.length) idle(step); }, 'image/png');
  };
  idle(step);
}

// ---------------------------------------------------------------- matrices (column-major)
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function viewMatrix(rx, ry, dist, lift) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  // T(0, lift, -dist) * Rx(rx) * Ry(ry)
  return new Float32Array([cy, sx * sy, -cx * sy, 0, 0, cx, sx, 0, sy, -sx * cy, cx * cy, 0, 0, lift, -dist, 1]);
}
function project(P, V, x, y, z, w, h) {
  const vx = V[0] * x + V[4] * y + V[8] * z + V[12], vy = V[1] * x + V[5] * y + V[9] * z + V[13], vz = V[2] * x + V[6] * y + V[10] * z + V[14];
  const cw = -vz;
  return [(P[0] * vx / cw * 0.5 + 0.5) * w, (0.5 - P[5] * vy / cw * 0.5) * h];
}

// ---------------------------------------------------------------- WebGL: every picture on the GPU once, one draw a frame
const VS = `
precision highp float;
attribute vec3 aFrom; attribute vec3 aTo; attribute float aPalA; attribute float aPalB; attribute vec4 aRnd;
uniform mat4 uProj; uniform mat4 uView;
uniform float uMix, uSize, uDpr, uDist, uLift;
uniform vec4 uP0, uP1, uP2, uP3, uP4, uP5;
varying vec4 vCol;
vec4 pal(float i) { if (i < 0.5) return uP0; if (i < 1.5) return uP1; if (i < 2.5) return uP2; if (i < 3.5) return uP3; if (i < 4.5) return uP4; return uP5; }
void main() {
  float sweep = clamp((aFrom.x + 3.0) / 6.0, 0.0, 1.0);
  float d = 0.6 * (0.7 * sweep + 0.3 * aRnd.x);
  float t = clamp((uMix - d) / 0.4, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 p = mix(aFrom, aTo, t);
  float a = aRnd.z * 6.2831853;
  float travel = clamp(distance(aFrom, aTo) * 1.4, 0.0, 1.0);   // a point that stays put does not fly
  p += normalize(vec3(cos(a), sin(a) * 0.7, 0.8 + aRnd.w)) * sin(3.14159265 * t) * uLift * travel * (0.35 + 0.65 * aRnd.w);
  vec4 mv = uView * vec4(p, 1.0);
  gl_Position = uProj * mv;
  gl_PointSize = max(1.0, uSize * uDpr * (0.8 + 0.45 * aRnd.y) * (uDist / max(0.5, -mv.z)));
  vec4 ca = pal(aPalA), cb = pal(aPalB);
  float depth = clamp(0.64 + 0.36 * ((mv.z + uDist) / 2.2 + 0.5), 0.34, 1.0);
  vCol = vec4(mix(ca.rgb, cb.rgb, t), mix(ca.a, cb.a, t) * depth);
}`;
const FS = `
precision mediump float;
varying vec4 vCol;
void main() { gl_FragColor = vec4(vCol.rgb * vCol.a, vCol.a); }`;

function glRenderer(cv) {
  let gl = null;
  try {
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  } catch (e) { gl = null; }
  if (!gl) return null;
  // the shaders compile on the GPU driver's own thread where it can, so the page never waits for them
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS), prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  const bufs = [];
  let linked = false, U = null, L = null;
  function finish() {
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('story: ' + (gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog)));
    gl.useProgram(prog);
    U = {};
    ['uProj', 'uView', 'uMix', 'uSize', 'uDpr', 'uDist', 'uLift', 'uP0', 'uP1', 'uP2', 'uP3', 'uP4', 'uP5'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
    L = {}; ['aFrom', 'aTo', 'aPalA', 'aPalB', 'aRnd'].forEach((k) => { L[k] = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(L[k]); });
    const rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rb); gl.bufferData(gl.ARRAY_BUFFER, RND, gl.STATIC_DRAW);
    gl.vertexAttribPointer(L.aRnd, 4, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    linked = true;
  }
  const attr = (b, loc, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
  return {
    kind: 'webgl',
    canvas: cv,
    ready() {
      if (linked) return true;
      if (par && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) return false;
      finish();
      return true;
    },
    upload(k, f) {
      const pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, f.pos, gl.STATIC_DRAW);
      const pal = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pal); gl.bufferData(gl.ARRAY_BUFFER, f.pal, gl.STATIC_DRAW);
      bufs[k] = { pos, pal };
    },
    has: (k) => !!bufs[k],
    draw(s) {
      const A = bufs[s.k], B = bufs[s.k2];
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      attr(A.pos, L.aFrom, 3); attr(B.pos, L.aTo, 3); attr(A.pal, L.aPalA, 1); attr(B.pal, L.aPalB, 1);
      if (s.dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(U.uProj, false, s.P); gl.uniformMatrix4fv(U.uView, false, s.V);
      gl.uniform1f(U.uMix, s.mix); gl.uniform1f(U.uSize, s.size); gl.uniform1f(U.uDpr, s.dpr);
      gl.uniform1f(U.uDist, s.dist); gl.uniform1f(U.uLift, s.lift);
      s.colors.forEach((c, i) => gl.uniform4f(U['uP' + i], c[0], c[1], c[2], c[3]));
      gl.drawArrays(gl.POINTS, 0, TOTAL);
    }
  };
}

// ---------------------------------------------------------------- lite: one still image per chapter, cross-faded
// Two <img> elements in the frame; a still arrives as an image (painted in the worker) and is shown once it has
// decoded, by swapping which of the two is on (CSS opacity). A new set (a resize, a theme) replaces each image as
// it arrives, so the old one shows until then.
function imagesRenderer(at) {
  const mk = () => { const im = new Image(); im.className = 'story__canvas'; im.alt = ''; im.decoding = 'async'; im.draggable = false; return im; };
  const a = mk(), b = mk();
  at.replaceWith(a); a.after(b);
  let front = a, back = b, shown = -1, shownUrl = '', want = -1;
  const urls = new Array(BEATS.length).fill('');
  return {
    kind: '2d',
    els: [a, b],
    shown: () => shown,
    count: () => urls.filter(Boolean).length,
    put(k, url) {
      const old = urls[k];
      urls[k] = url;
      if (k === want) this.show(k);   // the picture on view (or on its way), in its new size or colours
      if (old && old !== shownUrl && old !== back.dataset.url) URL.revokeObjectURL(old);
    },
    // true when it starts showing picture k (or already shows it)
    show(k) {
      const url = urls[k];
      if (!url) return false;
      if (k === want && (url === shownUrl || back.dataset.url === url)) return true;
      want = k;
      const el = back;
      el.dataset.url = url;
      el.src = url;
      el.decode().catch(() => {}).then(() => {
        if (want !== k || el.dataset.url !== url) return;   // a later picture was asked for meanwhile
        el.classList.add('is-on'); front.classList.remove('is-on');
        const was = shownUrl;
        back = front; front = el; shown = k; shownUrl = url;
        if (was && !urls.includes(was)) URL.revokeObjectURL(was);
        ready();
      });
      return true;
    }
  };
}

// ---------------------------------------------------------------- lite: the morph between two stills, painted by the worker
// One canvas after the two images, handed to the worker once. While a morph is on view the stage is .is-morphing:
// the canvas is on and the images are hidden; at rest on a picture the image is on and the canvas is out of the
// layout (display: none), so a still page has no canvas for the browser to re-send. The canvas is shown only once
// the worker has painted the frame asked for, and hidden only once the image of the picture is on, in the same
// task, so the switch is never seen.
let morph = null;
function setupMorph() {
  if (!renderer || renderer.kind !== '2d' || !renderer.els) return;
  const wk = getWorker();
  if (!wk || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
  const cv = document.createElement('canvas');
  cv.className = 'story__canvas story__morph';
  cv.setAttribute('aria-hidden', 'true');
  renderer.els[1].after(cv);
  try {
    const off = cv.transferControlToOffscreen();
    wk.postMessage({ type: 'morph-canvas', canvas: off }, [off]);
  } catch (e) { cv.remove(); return; }
  morph = { cv, seq: 0, acked: 0, want: false, on: false, frames: 0 };
  stage.dataset.morph = '';
}
function morphOff() {
  if (!morph) return;
  morph.cv.remove();
  morph = null;
  delete stage.dataset.morph;
  stage.classList.remove('is-morphing');
}
function morphShow(on) {
  if (!morph || morph.on === on) return;
  morph.on = on;
  morph.cv.classList.toggle('is-on', on);
  stage.classList.toggle('is-morphing', on);
}
function onMorphed(seq) {
  if (!morph) return;
  morph.acked = seq;
  morph.frames++;
  if (morph.want) morphShow(true);
}
function askMorph(k, k2, mix, V) {
  morph.want = true;
  worker.postMessage({ type: 'morph', seq: ++morph.seq, N, seed: SEED, step: FLOOR_STEP, a: IDS[k], b: IDS[k2], mix, lift: 0.55,
    P, V, w: Math.round(W * dpr), h: Math.round(H * dpr), size: innerWidth < 640 ? 2.1 : 2.3, dpr, dist, colors, dark });
}
// the rotation of the lite story between two beats: it meets each still's exactly at the ends
const liteView = (k, k2, mix) => viewAt(k, mix, BEATS[k].q + (BEATS[k2].q - BEATS[k].q) * mix, false);
// one frame of the lite story with a morph; true while it has more to do
function tickLite(dt) {
  const target = qNow();
  if (!morph || reducedMQ.matches || !worker) { morphShow(false); if (morph) morph.want = false; drawStill(); return false; }
  qShown += (target - qShown) * (1 - Math.exp(-dt * 7));
  if (Math.abs(target - qShown) < 0.0004) qShown = target;
  chapterUI(qShown);
  const [k, m] = beatAt(qShown), k2 = Math.min(k + 1, BEATS.length - 1);
  if (m <= 0 || m >= 1 || k === k2) {
    // at rest on a picture: its still, once it is there; until then the morph's last frame stays
    const beat = m < 0.5 ? k : k2;
    morph.want = false;
    const asked = renderer.show(beat);
    if (asked && renderer.shown() === beat) {
      morphShow(false);
      const key = beat + '@' + sizeKey;
      if (key !== chipsFor) { chipsFor = key; placeChips(beat, viewAt(beat, 0, BEATS[beat].q, false), 1); }
      return qShown !== target;
    }
    if (morph.on && morph.lastMix !== m) { morph.lastMix = m; askMorph(k, k2, m, liteView(k, k2, m)); morph.want = false; }
    return asked || qShown !== target;   // the image is decoding: look again next frame
  }
  const V = liteView(k, k2, m);
  morph.lastMix = m;
  askMorph(k, k2, m, V);
  chipsFor = '';
  placeChips(m < 0.5 ? k : k2, V, 1 - Math.abs(m - (m < 0.5 ? 0 : 1)) * 2);
  return qShown !== target;
}

// ---------------------------------------------------------------- the conductor
let colors, dark = false, W = 1, H = 1, dpr = 1, dist = 10, P = perspective(Math.PI / 6, 1, 0.1, 60);
let tops = [], hs = [], stageTop = 0, stageH = 0, sizeKey = '', chipsFor = '';
let qShown = 0, raf = 0, last = 0, visible = false, shownCh = -1, shownBar = -1, firstAt = 0;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

function readColors() {
  const cs = getComputedStyle(document.documentElement);
  dark = document.documentElement.dataset.theme === 'dark';
  const hex = (name, fb) => {
    const v = (cs.getPropertyValue(name).trim() || fb).replace('#', '');
    const n = parseInt(v.length === 3 ? v.replace(/./g, '$&$&') : v, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  const A = dark ? [0.5, 0.5, 0.8, 0.85, 0.32, 0.85] : [0.88, 0.82, 1, 1, 0.42, 1];
  colors = [hex('--story-ink', '#161616'), hex('--story-gray', '#8d8d8d'), hex('--story-blue', '#0f62fe'), hex('--story-teal', '#009d9a'), hex('--story-dust', '#a8a8a8'), hex('--story-red', '#da1e28')]
    .map((c, i) => [c[0], c[1], c[2], A[i]]);
}
// the chapters' places, read when the page changes size (never in a frame)
function measure() {
  const y = scrollY;
  tops = chapters.map((c) => c.getBoundingClientRect().top + y);
  hs = chapters.map((c) => Math.max(1, c.offsetHeight));
  stageTop = parseFloat(getComputedStyle(stage).top) || 0;
  stageH = stage.offsetHeight;
  for (const c of chips) c.w = c.el.offsetWidth;
}
function size() {
  const r = frame.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 640 ? 1.75 : 2);
  W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  // a canvas is cleared whenever its size is set, even to the same size: set it only when it changes
  const cv = renderer && renderer.kind === 'webgl' ? renderer.canvas : null;
  if (cv && (cv.width !== pw || cv.height !== ph)) { cv.width = pw; cv.height = ph; }
  const aspect = W / H, tan = Math.tan((30 * Math.PI) / 360);
  dist = Math.max(narrowMQ.matches ? 2.15 : 2.0, (narrowMQ.matches ? 2.75 : 2.85) / aspect) / tan;
  P = perspective((30 * Math.PI) / 180, aspect, 0.1, 60);
  const key = pw + 'x' + ph + (narrowMQ.matches ? 'n' : 'w');
  const changed = key !== sizeKey;
  sizeKey = key;
  return changed;
}
// the focus line: the middle of the screen, or on a phone the middle of what the sticky stage leaves free
function focusY() {
  if (!narrowMQ.matches) return innerHeight * 0.5;
  const bottom = stageTop + stageH;
  return bottom + (innerHeight - bottom) * 0.36;
}
function qNow() {
  const fy = scrollY + focusY(), n = chapters.length;
  for (let i = 0; i < n; i++) if (fy < tops[i] + hs[i]) return Math.max(0, i + (fy - tops[i]) / hs[i]);
  return n - 0.001;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function beatAt(q) {
  const end = BEATS.length - 1;
  if (q <= BEATS[0].q) return [0, 0];
  if (q >= BEATS[end].q) return [end - 1, 1];
  let k = 0;
  while (k < end - 1 && q >= BEATS[k + 1].q) k++;
  return [k, smooth(0.16, 0.84, (q - BEATS[k].q) / (BEATS[k + 1].q - BEATS[k].q))];
}
function viewAt(k, mix, q, follow) {
  const A = BEATS[k], B = BEATS[Math.min(k + 1, BEATS.length - 1)], m = reducedMQ.matches ? 0 : 1;
  const rx = A.rot[0] + (B.rot[0] - A.rot[0]) * mix + (follow ? -pointer.y * 0.12 * m : 0);
  const ry = A.rot[1] + (B.rot[1] - A.rot[1]) * mix + m * 0.16 * Math.sin(q * Math.PI) + (follow ? pointer.x * 0.22 * m : 0);
  return viewMatrix(rx, ry, dist, narrowMQ.matches ? -0.05 : 0.1);
}
// the chips of the picture on view follow its turn; a style is written only when it changes
function placeChips(beat, V, settle) {
  for (const c of chips) {
    const on = c.beat === beat && settle > 0.35;
    if (on !== c.on) { c.on = on; c.el.classList.toggle('is-on', on); }
    if (!on) continue;
    const p = project(P, V, c.at[0], c.at[1], c.at[2], W, H);
    const gap = 26, wide = c.w;
    let side = c.side;
    if (side === 'r' && p[0] + gap + wide > W) side = 'l';
    else if (side === 'l' && p[0] - gap - wide < 0) side = 'r';
    if (c.s !== side) { c.s = side; c.el.dataset.side = side; }
    const x = Math.round((side === 'l' ? Math.max(wide + gap, p[0]) : Math.min(W - wide - gap, p[0])) * 2) / 2;
    const y = Math.round(Math.max(22, Math.min(H - 46, p[1])) * 2) / 2;
    if (x !== c.x) { c.x = x; c.el.style.setProperty('--x', x + 'px'); }
    if (y !== c.y) { c.y = y; c.el.style.setProperty('--y', y + 'px'); }
  }
}
// the chapter in the middle of the screen, its rail entry, its RPC and the progress line
function chapterUI(q) {
  const ch = Math.min(chapters.length - 1, Math.max(0, Math.floor(q)));
  if (ch !== shownCh) {
    shownCh = ch;
    chapters.forEach((el, i) => el.classList.toggle('is-active', i === ch));
    railLinks.forEach((el, i) => { el.classList.toggle('is-active', i === ch); if (i === ch) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    if (rpcEl) rpcEl.textContent = chapters[ch].dataset.rpc || '';
    if (nameEl) nameEl.textContent = chapters[ch].dataset.name || '';
  }
  const b = Math.round(Math.min(1, q / chapters.length) * 500) / 500;
  if (barEl && b !== shownBar) { shownBar = b; barEl.style.transform = `scaleX(${b})`; }
}
function ready() {
  if (firstAt) return;
  firstAt = performance.now();
  stage.classList.add('is-ready');
  if (renderer.kind === 'webgl') renderer.canvas.classList.add('is-on');
}
// one frame of the WebGL story: 'ok', or what it waits for
function drawGL() {
  const still = reducedMQ.matches;
  const [k, m0] = beatAt(qShown), k2 = Math.min(k + 1, BEATS.length - 1);
  const mix = still ? (m0 < 0.5 ? 0 : 1) : m0;
  chapterUI(qShown);
  if (!renderer.ready()) return 'program';
  if (!renderer.has(k) || !renderer.has(k2)) return 'pictures';
  const V = viewAt(k, mix, qShown, true);
  renderer.draw({ k, k2, P, V, mix, size: innerWidth < 640 ? 1.9 : 2.15, dpr, dist, lift: still ? 0 : 0.55, colors, dark });
  placeChips(mix < 0.5 ? k : k2, V, still ? 1 : 1 - Math.abs(mix - (mix < 0.5 ? 0 : 1)) * 2);
  ready();
  return 'ok';
}
// the lite story: the still of the beat on view, swapped (and its chips placed) only when the beat changes
const beatOf = (q) => { const [k, m] = beatAt(q); return m < 0.5 ? k : Math.min(k + 1, BEATS.length - 1); };
function drawStill() {
  const q = qNow();
  chapterUI(q);
  const beat = beatOf(q);
  if (!renderer.show(beat)) return;   // not painted yet: the last picture stays until it is
  const key = beat + '@' + sizeKey;
  if (key !== chipsFor) { chipsFor = key; placeChips(beat, viewAt(beat, 0, BEATS[beat].q, false), 1); }
}
// asks the worker for a still of every beat at the current size and colours, the beat on view first
function requestStills() {
  const views = {};
  BEATS.forEach((b, i) => { views[b.id] = viewAt(i, 0, b.q, false); });
  chipsFor = '';
  ask({ type: 'stills', gen: ++stillGen, N, seed: SEED, step: FLOOR_STEP, order: nearest(beatOf(qNow())), P, views,
    w: Math.round(W * dpr), h: Math.round(H * dpr), size: innerWidth < 640 ? 2.1 : 2.3, dpr, dist, colors, dark });
}
function tick(now) {
  raf = 0;
  if (!renderer || !visible || document.hidden) { last = 0; return; }
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
  last = now;
  if (renderer.kind !== 'webgl') { if (tickLite(dt)) raf = requestAnimationFrame(tick); else last = 0; return; }
  const target = qNow(), still = reducedMQ.matches;
  qShown = still ? target : qShown + (target - qShown) * (1 - Math.exp(-dt * 7));
  if (Math.abs(target - qShown) < 0.0004) qShown = target;
  const ease = 1 - Math.exp(-dt * 5);
  pointer.x += (pointer.tx - pointer.x) * ease; pointer.y += (pointer.ty - pointer.y) * ease;
  if (Math.abs(pointer.tx - pointer.x) < 0.002) pointer.x = pointer.tx;
  if (Math.abs(pointer.ty - pointer.y) < 0.002) pointer.y = pointer.ty;
  const state = drawGL();
  // keep going only while the picture is still on its way (or the shaders are still compiling)
  if (state === 'program' || qShown !== target || pointer.x !== pointer.tx || pointer.y !== pointer.ty) raf = requestAnimationFrame(tick);
  else last = 0;
}
function kick() { if (!raf && renderer && visible && !document.hidden) raf = requestAnimationFrame(tick); }

// lite: two images take the canvas's place (a canvas that held a WebGL context cannot give a 2D one anyway)
function useImages() {
  const at = renderer && renderer.kind === 'webgl' ? renderer.canvas : canvas;
  renderer = imagesRenderer(at);
  canvas = null;
  shownCh = -1;
  stage.dataset.renderer = renderer.kind;
}
async function main() {
  if (!section || !stage || !frame || !canvas || !chapters.length) return;
  const tier = await (window.CitiusTier ? window.CitiusTier.ready : Promise.resolve('full'));
  readColors();
  if (tier === 'full' && !force2d) { try { renderer = glRenderer(canvas); } catch (e) { console.warn('story: webgl', e); renderer = null; } }
  if (renderer) stage.dataset.renderer = renderer.kind; else useImages();
  const T1 = performance.now();
  section.classList.add('is-live');
  size(); measure();
  qShown = qNow();
  if (renderer.kind === 'webgl') ask({ type: 'build', N, seed: SEED, step: FLOOR_STEP, order: nearest(beatAt(qShown)[0]) });
  else { requestStills(); setupMorph(); }
  const lite = () => renderer.kind !== 'webgl';

  // re-measure when anything on the page changes size: fonts, a picture above, the window
  let measuring = 0;
  const remeasure = () => { if (measuring) return; measuring = requestAnimationFrame(() => { measuring = 0; if (size() && lite()) requestStills(); measure(); kick(); }); };
  new ResizeObserver(remeasure).observe(document.body);
  new ResizeObserver(remeasure).observe(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  narrowMQ.addEventListener('change', remeasure);
  addEventListener('scroll', kick, { passive: true });
  document.addEventListener('visibilitychange', kick);
  reducedMQ.addEventListener('change', () => { qShown = qNow(); if (lite()) requestStills(); kick(); });
  addEventListener('citius:theme', () => { readColors(); if (lite()) requestStills(); kick(); });
  if (renderer.kind === 'webgl') renderer.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    useImages(); size(); requestStills(); setupMorph(); kick();
  });
  frame.addEventListener('pointermove', (e) => {
    if (!fineMQ.matches || reducedMQ.matches || renderer.kind !== 'webgl') return;
    const r = frame.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    kick();
  }, { passive: true });
  frame.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; kick(); });
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) kick(); }, { rootMargin: '120px 0px' }).observe(section);
  window.__story = { q: () => qShown, beat: () => beatAt(qShown), renderer: () => renderer && renderer.kind, points: TOTAL, tier,
    frames: () => frames.filter(Boolean).length, stills: () => (renderer && renderer.count ? renderer.count() : 0), shown: () => (renderer && renderer.shown ? renderer.shown() : -1),
    morph: () => (morph ? { on: morph.on, want: morph.want, asked: morph.seq, painted: morph.frames } : null),
    timing: () => ({ start: Math.round(T0), renderer: Math.round(T1 - T0), first: firstAt ? Math.round(firstAt - T0) : null }) };
}

// rail links glide to their chapter (an instant jump under reduced motion)
railLinks.forEach((a) => a.addEventListener('click', (e) => {
  const t = document.getElementById(a.getAttribute('href').slice(1));
  if (!t) return;
  e.preventDefault();
  t.scrollIntoView({ behavior: reducedMQ.matches ? 'auto' : 'smooth', block: narrowMQ.matches ? 'start' : 'center' });
  history.replaceState(null, '', a.getAttribute('href'));
}));

main().catch((e) => { console.warn('story', e); if (section) section.classList.add('story--off'); });
