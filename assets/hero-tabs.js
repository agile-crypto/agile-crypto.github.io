/* The hero window ([data-intent-tabs]): five tabs, each one way to ask for a key in Go, and what Citius
   gives back. The application's own Sign line, under the tabs, never changes.
   - A tab list in the WAI-ARIA pattern: click or Left / Right / Home / End (focus follows the choice).
   - It goes through the tabs once by itself (each for TAB_S seconds, shown as a line filling under the
     tab), then rests on the first. The timing is a CSS animation on the chosen tab, so the page runs no
     script while it waits; it pauses while the pointer is on the window, while focus is inside it and
     while the window is off screen. The first click or key press stops it for good.
   - Under reduced motion it never moves by itself.
   The kit's system.js also wires every [role=tablist] (it sets hidden on the panels and moves on the arrow
   keys of each tab). Here a click does the same in both, so they agree; the keys are taken on the list before
   they reach a tab, so only this script moves the choice; and the panels' hidden is set here too (site.css
   keeps a hidden panel in the layout, invisible, so the window does not change height from tab to tab). */
(function () {
  'use strict';
  var win = document.querySelector('[data-intent-tabs]');
  if (!win) return;
  var TAB_S = 6.5;
  var tabs = Array.prototype.slice.call(win.querySelectorAll('[role="tab"]'));
  var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
  if (!tabs.length || panels.indexOf(null) !== -1) return;
  var list = tabs[0].parentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var cur = 0, passed = 0;

  function show(i, focus) {
    i = (i + tabs.length) % tabs.length;
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) t.removeAttribute('tabindex'); else t.tabIndex = -1;
      panels[k].classList.toggle('is-on', on);
      panels[k].hidden = !on;
    });
    cur = i;
    if (focus) tabs[i].focus({ preventScroll: true });
    // a tab row that scrolls sideways (a phone) keeps the chosen tab in view; the page itself never scrolls
    var t = tabs[i], l = t.offsetLeft, r = l + t.offsetWidth;
    if (l < list.scrollLeft) list.scrollLeft = l - 8;
    else if (r > list.scrollLeft + list.clientWidth) list.scrollLeft = r - list.clientWidth + 8;
  }
  function stop() { win.removeAttribute('data-auto'); }

  tabs.forEach(function (t, k) {
    t.addEventListener('click', function () { stop(); show(k); });
    // the line under the chosen tab has filled: the next tab, once round, then rest on the first
    t.addEventListener('animationend', function (e) {
      if (e.animationName !== 'it-run' || !win.hasAttribute('data-auto') || k !== cur) return;
      if (++passed >= tabs.length) { stop(); show(0); return; }
      show(cur + 1);
    });
  });
  list.addEventListener('keydown', function (e) {
    // Up and Down scroll the page as usual (a row of tabs), and do not reach the kit's handler either
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.stopPropagation(); return; }
    var to = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    show(to, true);
  }, true);

  if (!reduced.matches) {
    win.style.setProperty('--it-dwell', TAB_S + 's');
    win.setAttribute('data-auto', '');
  }
  reduced.addEventListener('change', function () { if (reduced.matches) stop(); });
  var seen = true;
  var away = function () { win.classList.toggle('is-away', document.hidden || !seen); };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; away(); }, { threshold: 0.3 }).observe(win);
  }
  document.addEventListener('visibilitychange', away);
})();
