/* The light and dark themes. <html data-theme> is set before the first paint by the inline line in <head>
   (the visitor's own choice from localStorage, else the system's preference); this switches it from the
   button in the bar, follows the system while the visitor has not chosen, and tells the canvases
   (the hero's weave, the statement's field, the scroll story) through a citius:theme event. */
(function () {
  'use strict';
  var KEY = 'citius-theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function stored() { try { var t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; } }
  function label() {
    var dark = root.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(dark));
      b.title = dark ? 'Switch to the light theme' : 'Switch to the dark theme';
      var l = b.querySelector('.theme-toggle__label');
      if (l) l.textContent = dark ? 'Light theme' : 'Dark theme';
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#161616' : '#ffffff');
  }
  function apply(theme, save) {
    if (save) { try { localStorage.setItem(KEY, theme); } catch (e) { /* private mode: the choice lasts this page */ } }
    if (root.dataset.theme === theme) { label(); return; }
    // the switch is instant: no colour on the page runs its own transition while the theme changes
    root.classList.add('theme-switching');
    root.dataset.theme = theme;
    root.dataset.tone = theme;
    label();
    window.dispatchEvent(new CustomEvent('citius:theme', { detail: { theme: theme } }));
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('theme-switching'); }); });
  }
  function init() {
    root.dataset.tone = root.dataset.theme || 'light';
    label();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () { apply(root.dataset.theme === 'dark' ? 'light' : 'dark', true); });
    });
    if (mq) {
      var follow = function (e) { if (!stored()) apply(e.matches ? 'dark' : 'light', false); };
      if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
    }
    // another tab changed the choice
    window.addEventListener('storage', function (e) { if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) apply(e.newValue, false); });
    // a page brought back by Back or Forward was frozen while the visitor chose on another page: it takes that choice
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      apply(stored() || (mq && mq.matches ? 'dark' : 'light'), false);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
