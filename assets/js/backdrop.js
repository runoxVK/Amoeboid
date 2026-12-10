/* ═══════════════════════════════════════════════════════
   backdrop.js — a section's ASCII background, drawn very faintly
   behind the whole page. <canvas class="backdrop" data-src="…/ASCIIShapes/<bg>.js">

   The grid is scaled to cover the screen (cropping the overflow, like
   object-fit: cover), runs slowly, and stops when the tab is hidden.
   ═══════════════════════════════════════════════════════ */

import { loadShape, drawFrame, BLOCKS_TO_ASCII } from './ascii.js';

const canvas = document.querySelector('canvas.backdrop[data-src]');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPEED = 0.55;               // slower than the piece was written for: calm, not busy
const FPS = 20;

if (canvas) {
  loadShape(canvas.dataset.src).then(start)
    .catch((err) => console.warn('Background failed to load:', canvas.dataset.src, err));
}

function start({ meta, render }) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, cw = 0, ox = 0, oy = 0;

  function size() {
    W = innerWidth; H = innerHeight;
    dpr = Math.min(1.5, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    // cells are twice as tall as wide: cover the screen with the grid, centred
    cw = Math.max(W / meta.cols, H / (meta.rows * 2));
    ox = (W - meta.cols * cw) / 2;
    oy = (H - meta.rows * 2 * cw) / 2;
    draw(performance.now());
  }

  let t = 0, last = 0;
  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(ox, oy);
    drawFrame(ctx, render(t), meta.palette, cw, { map: BLOCKS_TO_ASCII, now });
  }

  function tick(now) {
    if (now - last >= 1000 / FPS) {
      t += Math.min(0.1, (now - (last || now)) / 1000) * SPEED;
      last = now;
      draw(now);
    }
    requestAnimationFrame(tick);
  }

  addEventListener('resize', size);
  size();
  canvas.classList.add('is-on');
  if (!still) requestAnimationFrame(tick);
}
