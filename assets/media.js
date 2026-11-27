/* The site's animated figures (figure.clip[data-clip], built by tools/build_media.py). The figure shows the
   poster of the page's theme: the finished picture. The player lays the video of that theme over it and plays
   it once when the figure is well in view, then stops on the last frame, which is the poster again.
   - It plays by itself only on the 'full' motion tier (assets/tier.js), without reduced motion and on screens
     at least 720 px wide. Otherwise the button plays it; on a phone it plays full screen, where the text can
     be read.
   - The button pauses, resumes and replays. A theme switch swaps the video at the same moment of the play.
   - Nothing is fetched before the figure comes near the screen. */
(function () {
  'use strict';
  var figs = document.querySelectorAll('figure.clip[data-clip]');
  if (!figs.length || !('IntersectionObserver' in window)) return;
  var root = document.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  var wide = matchMedia('(min-width: 720px)');
  var theme = function () { return root.dataset.theme === 'dark' ? 'dark' : 'light'; };
  var tier = window.CitiusTier ? window.CitiusTier.ready : Promise.resolve('full');
  var LABEL = { idle: 'Play', playing: 'Pause', paused: 'Play', ended: 'Replay' };

  Array.prototype.forEach.call(figs, function (fig) {
    var name = fig.dataset.clip, frame = fig.querySelector('.clip__frame'), btn = fig.querySelector('.clip__btn');
    var video = null, state = 'idle', played = false, shownTheme = theme();
    var src = function (t) { return 'assets/media/' + name + '-' + t + '.mp4'; };
    function set(s) {
      state = s;
      if (!btn) return;
      btn.dataset.state = s;
      btn.textContent = LABEL[s];
      btn.setAttribute('aria-label', LABEL[s] + ' the animation');
    }
    function make() {
      if (video) return video;
      video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto';
      video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
      video.poster = 'assets/media/' + name + '-' + shownTheme + '.webp';
      video.src = src(shownTheme);
      video.addEventListener('ended', function () { set('ended'); });
      video.addEventListener('pause', function () { if (!video.ended && state === 'playing') set('paused'); });
      video.addEventListener('playing', function () { set('playing'); });
      frame.appendChild(video);
      return video;
    }
    function play(full) {
      var v = make();
      if (v.ended) v.currentTime = 0;
      var p = v.play();
      if (p && p.catch) p.catch(function () { set('idle'); });
      if (full) {
        var fs = v.requestFullscreen || v.webkitRequestFullscreen || v.webkitEnterFullscreen;
        if (fs) { try { fs.call(v); } catch (e) { /* stays in the page */ } }
      }
    }
    if (btn) {
      btn.hidden = false;
      set('idle');
      btn.addEventListener('click', function () {
        played = true;
        if (state === 'playing') video.pause(); else play(!wide.matches);
      });
    }
    // the theme changed: the same moment, in the other theme's video
    addEventListener('citius:theme', function () {
      shownTheme = theme();
      if (!video) return;
      var at = video.currentTime, going = state === 'playing', done = state === 'ended';
      video.poster = 'assets/media/' + name + '-' + shownTheme + '.webp';
      video.src = src(shownTheme);
      video.addEventListener('loadedmetadata', function once() {
        video.removeEventListener('loadedmetadata', once);
        video.currentTime = done ? video.duration : at;
        if (going) video.play();
      });
    });
    // near the screen: fetch; well in view: play once, by itself where motion is welcome
    new IntersectionObserver(function (es, io) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      tier.then(function (t) {
        if (t !== 'full' || reduced.matches || !wide.matches) return;
        make();
        new IntersectionObserver(function (es2, io2) {
          var e = es2[0];
          if (e.isIntersecting && !played) { played = true; io2.disconnect(); play(false); }
        }, { threshold: 0.6 }).observe(fig);
      });
    }, { rootMargin: '300px 0px' }).observe(fig);
    // a video that leaves the screen pauses, and resumes when it comes back
    new IntersectionObserver(function (es) {
      if (!video) return;
      if (!es[0].isIntersecting && state === 'playing') { video.pause(); fig.dataset.away = '1'; }
      else if (es[0].isIntersecting && fig.dataset.away) { delete fig.dataset.away; video.play(); }
    }).observe(fig);
  });
})();
