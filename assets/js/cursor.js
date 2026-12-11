/* ═══════════════════════════════════════════════════════
   cursor.js — the Stand Arrow cursor, animated, on every page.

   Browsers don't play .ani cursors, so the eight frames of
   assets/cursor/stand-arrow.ani are unpacked to PNGs beside it and stepped
   through here at the original timing (7 jiffies, then 12 each; 1/60 s apiece).
   The arrow's tip — the click point — is the top-left corner.
   ═══════════════════════════════════════════════════════ */

(function () {
  'use strict';

  var me = document.currentScript;
  if (!me) return;
  var dir = me.src.replace(/js\/cursor\.js(?:\?.*)?$/, 'cursor/');
  var TIMES = [117, 200, 200, 200, 200, 200, 200, 200];
  var frames = TIMES.map(function (_, i) { return dir + 'stand-arrow-' + i + '.png'; });
  var root = document.documentElement;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function show(i) {
    root.style.setProperty('--cursor', 'url("' + frames[i] + '") 0 0, auto');
  }

  show(0);
  var style = document.createElement('style');
  // everything, links and buttons included, wears the arrow
  style.textContent = '*, *::before, *::after { cursor: var(--cursor) !important; }';
  document.head.appendChild(style);
  if (still) return;

  // Start the shimmer once every frame is loaded, so a swap never flashes the default.
  var ready = 0;
  frames.forEach(function (src) {
    var img = new Image();
    img.onload = img.onerror = function () { if (++ready === frames.length) step(0); };
    img.src = src;
  });

  var timer = 0;
  function step(i) {
    show(i);
    timer = setTimeout(function () { step((i + 1) % frames.length); }, TIMES[i]);
  }
  document.addEventListener('visibilitychange', function () {
    clearTimeout(timer);
    if (!document.hidden && ready === frames.length) step(0);
  });
})();
