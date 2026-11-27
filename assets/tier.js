/* Which motion this browser can afford, decided once per session, after the page has loaded.
   'full': a GPU draws the canvases, so the hero's weave drifts, the statement's policy front sweeps and the scroll
           story morphs its point sculpture (WebGL).
   'lite': no hardware graphics (a virtual machine, a remote desktop, a blocked driver: WebGL refuses with
           failIfMajorPerformanceCaveat) or the visitor asked to save data. Every picture is drawn once and holds
           still, and the story changes picture with a cross-fade. Drawing the same motion on the CPU costs a frame's
           whole budget, so lite looks calm instead of stuttering.
   ?motion=full or ?motion=lite forces one, for testing. Reduced motion is a separate choice that every piece reads
   itself (prefers-reduced-motion). Read it with: CitiusTier.ready.then((tier) => ...). */
(function () {
  'use strict';
  var KEY = 'citius-tier', root = document.documentElement;
  var forced = /[?&]motion=(full|lite)\b/.exec(location.search);
  var resolve, ready = new Promise(function (r) { resolve = r; });
  var api = window.CitiusTier = { ready: ready, tier: null, forced: !!forced, reason: '' };

  function probe() {
    if (forced) { api.reason = 'forced'; return forced[1]; }
    try { var s = sessionStorage.getItem(KEY); if (s === 'full' || s === 'lite') { api.reason = 'session'; return s; } } catch (e) { /* storage off */ }
    var c = navigator.connection;
    if (c && c.saveData) { api.reason = 'save-data'; return 'lite'; }
    var gl = null;
    try {
      gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true, powerPreference: 'low-power', antialias: false, depth: false, stencil: false });
    } catch (e) { gl = null; }
    if (!gl) { api.reason = 'no-hardware-webgl'; return 'lite'; }
    var info = gl.getExtension('WEBGL_debug_renderer_info');
    var name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    var lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();   // the probe's context is not kept: the story makes its own
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) { api.reason = 'software-renderer'; return 'lite'; }
    api.reason = 'gpu';
    return 'full';
  }
  function run() {
    var t = probe();
    if (!forced) { try { sessionStorage.setItem(KEY, t); } catch (e) { /* storage off */ } }
    api.tier = t;
    root.dataset.motionTier = t;
    resolve(t);
  }
  // off the critical path: once the page has loaded and the browser is idle
  function later() { (window.requestIdleCallback || function (f) { return setTimeout(f, 250); })(run, { timeout: 1200 }); }
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
})();
