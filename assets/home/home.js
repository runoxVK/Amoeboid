/* ═══════════════════════════════════════════════════════
   home.js — the void.
   A CRT power-on, a slow ASCII starfield, and one floating ASCII shape per
   section. Each <a class="shape"> in the page names its shape module in
   data-src; that module is loaded, animated on a canvas and drifted through space.
   ═══════════════════════════════════════════════════════ */

import { GLYPH_FONT, loadShape as importShape, noiseField, drawFrame } from '../js/ascii.js';

const TAU = Math.PI * 2;
const root = document.documentElement;
const voidEl = document.querySelector('.void');
const field = voidEl.querySelector('.void__field');
const whoami = voidEl.querySelector('.whoami');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// ── Boot ──────────────────────────────────────────────
// The head script has already added .is-booting on a first visit this session.

const booting = root.classList.contains('is-booting');
const screenEl = voidEl.querySelector('.void__screen');
const bootAnim = booting ? screenEl.getAnimations()[0] : null;
const bootStart = bootAnim && bootAnim.startTime != null ? bootAnim.startTime : performance.now();
/** When shapes begin to materialise: just after the tube opens. */
let revealAt = booting ? bootStart + 1050 : performance.now() + 120;

function endBoot() {
  if (!root.classList.contains('is-booting')) return;
  root.classList.remove('is-booting');
  try { sessionStorage.setItem('vk-booted', '1'); } catch (_) {}
}
if (booting) {
  screenEl.addEventListener('animationend', endBoot, { once: true });
  // Any key or click skips straight to the void.
  const skip = () => {
    if (!root.classList.contains('is-booting')) return;
    for (const el of [screenEl, document.querySelector('.crt__beam')]) {
      for (const a of el ? el.getAnimations() : []) a.finish();
    }
    endBoot();
    revealAt = Math.min(revealAt, performance.now());
    for (const s of shapes) s.revealStart = Math.min(s.revealStart, performance.now());
  };
  addEventListener('keydown', skip, { once: true });
  addEventListener('pointerdown', skip, { once: true });
}

// ── Pointer (for parallax) ────────────────────────────

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse.tx = e.clientX / innerWidth - 0.5;
  mouse.ty = e.clientY / innerHeight - 0.5;
}, { passive: true });

// ── Starfield ─────────────────────────────────────────

const starCanvas = voidEl.querySelector('.void__stars');
const sctx = starCanvas.getContext('2d');
let W = innerWidth, H = innerHeight, DPR = 1;
let stars = [];

function seedStars() {
  const glyphs = ['.', '.', '.', '·', '·', '·', "'", '`', '+', '+', '*', ':'];
  const n = Math.round((W * H) / 6500);
  stars = Array.from({ length: n }, () => {
    const z = 0.2 + Math.random() ** 2 * 0.8;          // most stars far away
    return {
      x: Math.random(), y: Math.random(), z,
      g: glyphs[Math.floor(Math.random() * glyphs.length)],
      a: 0.1 + Math.random() * 0.45 * z + (z > 0.85 ? 0.25 : 0),
      tw: 0.3 + Math.random() * 1.4,
      ph: Math.random() * TAU,
      tint: Math.random() < 0.08,
    };
  });
}

function drawStars(t) {
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sctx.clearRect(0, 0, W, H);
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  let font = '';
  for (const s of stars) {
    const size = Math.round(8 + s.z * 7);
    const f = size + 'px ' + GLYPH_FONT;
    if (f !== font) { sctx.font = f; font = f; }
    const drift = still ? 0 : t * 3.2 * s.z;           // a slow wind to the left
    let x = (s.x * W - drift - mouse.x * 30 * s.z) % W;
    if (x < 0) x += W;
    const y = s.y * H - mouse.y * 22 * s.z;
    const tw = still ? 1 : 0.62 + 0.38 * Math.sin(t * s.tw + s.ph);
    sctx.fillStyle = s.tint ? `rgba(160, 200, 255, ${s.a * tw})` : `rgba(233, 230, 220, ${s.a * tw})`;
    sctx.fillText(s.g, x, y);
  }
}

// ── Shapes ────────────────────────────────────────────

const shapes = [];
let active = null;

async function loadShape(el, i) {
  const { meta, render } = await importShape(el.dataset.src);
  const canvas = document.createElement('canvas');
  canvas.className = 'shape__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  el.insertBefore(canvas, el.querySelector('.shape__label'));
  return {
    el, i, meta, render, canvas,
    ctx: canvas.getContext('2d'),
    pal: meta.palette,
    fps: meta.fps || 30,
    noise: noiseField(meta.cols * meta.rows, i + 7),
    t: 2 + i * 3.3,              // own clock, so shapes are never in step
    speed: 1, acc: 1,
    hover: 0,
    revealStart: Infinity,
    // float: a slow Lissajous wander, different for each shape
    wx: TAU / (13 + i * 4.1), wy: TAU / (9.5 + i * 2.7), ph: i * 1.9,
    depth: 1 + i * 0.35,
    name: el.querySelector('.shape__name'),
  };
}

/** Where each shape sits, and how large — recomputed on resize. */
function layout() {
  W = innerWidth; H = innerHeight;
  DPR = Math.min(2, devicePixelRatio || 1);
  starCanvas.width = Math.round(W * DPR);
  starCanvas.height = Math.round(H * DPR);

  const n = shapes.length;
  if (!n) return;
  const portrait = W / H < 0.9;
  // Portrait stacks the shapes; each gets an equal slot with room for its name below.
  const LABEL = 60;
  // on a phone the about-me sits at the bottom: stack the shapes above it
  const usable = portrait && whoami ? H - whoami.offsetHeight - 28 : H;
  const slot = (usable * 0.9) / n;
  const size = portrait
    ? clamp(Math.min(W * 0.72, slot - LABEL), 110, 520)
    : clamp(Math.min((W * 0.74) / n, H * 0.56), 180, 560);

  shapes.forEach((s, i) => {
    let fx, fy;
    const at = s.el.dataset.at && !portrait ? s.el.dataset.at.split(',').map(Number) : null;
    if (at) [fx, fy] = at;
    else if (portrait) { fx = 0.5 + (i % 2 ? 0.07 : -0.07); fy = (usable * 0.05 + i * slot + (slot - LABEL) / 2) / H; }
    else { fx = 0.1 + ((i + 0.5) / n) * 0.8; fy = i % 2 ? 0.55 : 0.42; }
    s.cx = fx * W;
    s.cy = fy * H;

    // Cells are twice as tall as wide; fit the grid's longer side to `size`.
    const { cols, rows } = s.meta;
    const cw = size / Math.max(cols, rows * 2);
    s.cw = cw;
    s.w = cols * cw;
    s.h = rows * 2 * cw;
    s.el.style.width = s.w + 'px';
    s.el.style.height = s.h + 'px';
    s.canvas.width = Math.round(s.w * DPR);
    s.canvas.height = Math.round(s.h * DPR);
    s.amp = size * (portrait ? 0.03 : 0.045);
    s.acc = 1;                    // redraw at the new size straight away
  });
}

function drawShape(s, now) {
  const ctx = s.ctx;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, s.w, s.h);
  if (now < s.revealStart) return;               // not arrived yet
  const reveal = clamp((now - s.revealStart) / 1100, 0, 1);
  drawFrame(ctx, s.render(s.t), s.pal, s.cw, { reveal, noise: s.noise, now });
}

// ── Labels: the name decodes out of noise ─────────────

const SCRAMBLE = '!<>-_\\/[]{}=+*^?#%';
function decode(el, delay = 0) {
  if (!el) return;
  const text = el.dataset.text || (el.dataset.text = el.textContent);
  const t0 = performance.now() + delay;
  const dur = 260 + text.length * 22;
  cancelAnimationFrame(el._raf);
  const step = (now) => {
    const p = clamp((now - t0) / dur, 0, 1);
    let out = '';
    for (let k = 0; k < text.length; k++) {
      const ch = text[k];
      out += ch === ' ' || k / text.length < p ? ch : SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)];
    }
    el.textContent = p <= 0 ? '' : out;
    if (p < 1) el._raf = requestAnimationFrame(step);
    else el.textContent = text;
  };
  el._raf = requestAnimationFrame(step);
}

function setActive(s) {
  if (active === s) return;
  if (active) active.el.classList.remove('is-active');
  active = s;
  voidEl.classList.toggle('has-active', !!s);
  if (s) {
    s.el.classList.add('is-active');
    decode(s.name);
  }
}

// ── Main loop ─────────────────────────────────────────

let lastNow = performance.now();
let clock = 0;

let arrived = false;

function tick(now) {
  // the about-me fades in once the shapes have begun to arrive
  if (!arrived && now >= revealAt + 500) { arrived = true; voidEl.classList.add('is-arrived'); }

  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  clock += dt;

  mouse.x = ease(mouse.x, still ? 0 : mouse.tx, 2.2, dt);
  mouse.y = ease(mouse.y, still ? 0 : mouse.ty, 2.2, dt);
  drawStars(clock);

  for (const s of shapes) {
    const on = active === s;
    s.hover = ease(s.hover, on ? 1 : 0, 6, dt);
    // the hovered shape spins up; the rest slow down and recede
    s.speed = ease(s.speed, on ? 1.7 : active ? 0.45 : 1, 3, dt);
    if (!still) s.t += dt * s.speed;

    const revealing = now < s.revealStart + 1100;
    s.acc += dt;
    if (s.acc >= 1 / s.fps || (revealing && now >= s.revealStart)) {
      s.acc = still && !revealing ? -Infinity : 0;   // reduced motion: draw once, then hold
      drawShape(s, now);
    }

    const ft = still ? 0 : clock;
    const ox = Math.sin(ft * s.wx + s.ph) * s.amp - mouse.x * 18 * s.depth;
    const oy = Math.sin(ft * s.wy + s.ph * 0.7) * s.amp * 1.2 - mouse.y * 14 * s.depth;
    const scale = 1 + s.hover * 0.05;
    s.el.style.transform =
      `translate3d(${(s.cx - s.w / 2 + ox).toFixed(1)}px, ${(s.cy - s.h / 2 + oy).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  }
  requestAnimationFrame(tick);
}

// ── Start ─────────────────────────────────────────────

const links = [...field.querySelectorAll('.shape[data-src]')];
const loaded = await Promise.allSettled(links.map(loadShape));
loaded.forEach((r, i) => {
  if (r.status === 'fulfilled') shapes.push(r.value);
  else console.warn('Shape failed to load:', links[i].dataset.src, r.reason);
});

if (shapes.length) {
  seedStars();
  layout();
  shapes.forEach((s, k) => { s.revealStart = Math.max(revealAt, performance.now()) + k * 260; });
  voidEl.classList.add('is-live');

  for (const s of shapes) {
    s.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setActive(s); });
    s.el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && active === s) setActive(null); });
    s.el.addEventListener('focus', () => setActive(s));
    s.el.addEventListener('blur', () => { if (active === s) setActive(null); });
  }
  // On touch screens the labels are always shown — decode them as the shapes arrive.
  if (matchMedia('(hover: none)').matches) {
    shapes.forEach((s) => {
      const wait = Math.max(0, s.revealStart - performance.now()) + 500;
      decode(s.name, wait);
    });
  }

  let resizeRaf = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => { seedStars(); layout(); });
  });
  requestAnimationFrame((now) => { lastNow = now; tick(now); });
} else {
  root.classList.add('void-fallback');
  endBoot();
}
