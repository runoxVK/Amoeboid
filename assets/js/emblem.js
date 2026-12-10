/* ═══════════════════════════════════════════════════════
   emblem.js — a section's home-page shape, spinning small beside its title.
   <canvas class="emblem" data-src="…/ASCIIShapes/<shape>.js">
   ═══════════════════════════════════════════════════════ */

import { loadShape, noiseField, drawFrame } from './ascii.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const canvas of document.querySelectorAll('canvas.emblem[data-src]')) {
  start(canvas).catch((err) => console.warn('Emblem failed to load:', canvas.dataset.src, err));
}

async function start(canvas) {
  const { meta, render } = await loadShape(canvas.dataset.src);
  const ctx = canvas.getContext('2d');
  const noise = noiseField(meta.cols * meta.rows, 3);
  const fps = meta.fps || 30;
  let cw = 0, w = 0, h = 0, dpr = 1;

  function size() {
    const box = canvas.clientWidth;
    dpr = Math.min(2, devicePixelRatio || 1);
    cw = box / Math.max(meta.cols, meta.rows * 2);
    w = meta.cols * cw;
    h = meta.rows * 2 * cw;
    canvas.width = Math.round(box * dpr);
    canvas.height = Math.round(box * dpr);
  }
  size();
  let stopped = false;
  addEventListener('resize', () => {
    size();                       // resizing clears the canvas — draw again
    last = 0;
    if (stopped) { stopped = false; requestAnimationFrame(frame); }
  });

  // Draw only while on screen.
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);

  const born = performance.now();
  let last = 0, t = 1.5;
  function frame(now) {
    const reveal = Math.min(1, (now - born) / 900);
    if (visible && (now - last >= 1000 / fps || reveal < 1)) {
      if (!still) t += Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      const box = canvas.clientWidth;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, box, box);
      ctx.translate((box - w) / 2, (box - h) / 2);      // centre the grid in the square
      drawFrame(ctx, render(t), meta.palette, cw, { reveal: still ? 1 : reveal, noise, now });
      if (still && reveal >= 1) { stopped = true; return; }   // reduced motion: one still frame
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
