/* ═══════════════════════════════════════════════════════
   main.js — progressive enhancement. The site works without it; this adds
   the photo viewer and highlights the current section in an entry's contents.

   window.siteEnhance(root) runs the same on content added later — the column
   browser calls it after loading an entry into its pane.
   ═══════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── Photo viewer ────────────────────────────────────
  var box, img, count, lastFocus, shots = [], current = 0;

  function build() {
    box = document.createElement('div');
    box.className = 'lb';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML =
      '<div class="lb__top"><span class="lb__count"></span>' +
        '<button class="lb__close" type="button">Close ✕</button></div>' +
      '<div class="lb__stage"><img class="lb__img" alt=""></div>' +
      '<div class="lb__bottom">' +
        '<button class="lb__prev" type="button">← Prev</button>' +
        '<button class="lb__next" type="button">Next →</button></div>';
    document.body.appendChild(box);

    img = box.querySelector('.lb__img');
    count = box.querySelector('.lb__count');
    box.querySelector('.lb__close').addEventListener('click', close);
    box.querySelector('.lb__prev').addEventListener('click', function () { show(current - 1); });
    box.querySelector('.lb__next').addEventListener('click', function () { show(current + 1); });
    box.querySelector('.lb__stage').addEventListener('click', function (ev) { if (ev.target !== img) close(); });

    // Swipe between photos — there is no keyboard on a phone.
    var sx = 0, sy = 0;
    box.addEventListener('touchstart', function (ev) {
      sx = ev.changedTouches[0].clientX; sy = ev.changedTouches[0].clientY;
    }, { passive: true });
    box.addEventListener('touchend', function (ev) {
      var dx = ev.changedTouches[0].clientX - sx, dy = ev.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(current + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function show(i) {
    current = (i + shots.length) % shots.length;
    img.src = shots[current].getAttribute('data-full');
    count.textContent = pad(current + 1) + ' / ' + pad(shots.length);
    // warm the neighbours so stepping through is instant
    [current + 1, current - 1].forEach(function (n) {
      new Image().src = shots[(n + shots.length) % shots.length].getAttribute('data-full');
    });
  }

  function onKey(ev) {
    if (ev.key === 'Escape') close();
    else if (ev.key === 'ArrowRight') show(current + 1);
    else if (ev.key === 'ArrowLeft') show(current - 1);
    else return;
    ev.preventDefault();
    ev.stopPropagation();          // keep the arrows away from the column browser
  }

  function open(list, i) {
    if (!box) build();
    shots = list;
    lastFocus = document.activeElement;
    show(i);
    box.hidden = false;
    document.documentElement.style.overflow = 'hidden';   // no scrolling underneath
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.lb__close').focus();
  }

  function close() {
    box.hidden = true;
    img.removeAttribute('src');
    document.documentElement.style.overflow = '';
    document.removeEventListener('keydown', onKey, true);
    if (lastFocus) lastFocus.focus();
  }

  function bindPhotos(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-lightbox]'), function (grid) {
      var list = Array.prototype.slice.call(grid.querySelectorAll('.shot[data-full]'));
      list.forEach(function (shot, i) {
        shot.addEventListener('click', function () { open(list, i); });
      });
    });
  }

  // ── Contents: mark the section being read ───────────
  function bindToc(root) {
    var toc = root.querySelector('.toc');
    if (!toc || !('IntersectionObserver' in window)) return;
    var links = {};
    Array.prototype.forEach.call(toc.querySelectorAll('a[href*="#"]'), function (a) {
      links[decodeURIComponent(a.getAttribute('href').split('#').pop())] = a;
    });
    var heads = Object.keys(links)
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);
    var on = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        if (on) on.classList.remove('is-active');
        on = links[en.target.id];
        if (on) on.classList.add('is-active');
      });
    }, { rootMargin: '-15% 0px -70% 0px' });
    heads.forEach(function (h) { io.observe(h); });
  }

  window.siteEnhance = function (root) {
    bindPhotos(root);
    bindToc(root);
  };

  // A long path on a narrow screen: show its end, where you are.
  var path = document.querySelector('.pathbar__path');
  if (path) path.scrollLeft = path.scrollWidth;

  window.siteEnhance(document);
})();
