/* ═══════════════════════════════════════════════════════
   emblem.js — a section's home-page shape, spinning small.
   <canvas class="emblem" data-src="…/ASCIIShapes/<shape>.js">
   Canvases in the page at load start on their own; the column browser
   mounts its own with mountEmblem() once they are in the document.
   ═══════════════════════════════════════════════════════ */

import { loadShape, noiseField, drawFrame } from './ascii.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountEmblem(canvas) {
  start(canvas).catch((err) => console.warn('Emblem failed to load:', canvas.dataset.src, err));
}

for (const canvas of document.querySelectorAll('canvas.emblem[data-src]')) mountEmblem(canvas);

async function start(canvas) {
  const { meta, render } = await loadShape(canvas.dataset.src);
  const ctx = canvas.getContext('2d');
  const noise = noiseField(meta.cols * meta.rows, 3);
  const fps = meta.fps || 30;
  let cw = 0, w = 0, h = 0, dpr = 1, box = 0;
  let last = 0, t = 1.5;

  function size() {
    box = canvas.clientWidth;
    dpr = Math.min(2, devicePixelRatio || 1);
    cw = box / Math.max(meta.cols, meta.rows * 2);
    w = meta.cols * cw;
    h = meta.rows * 2 * cw;
    canvas.width = Math.round(box * dpr);
    canvas.height = Math.round(box * dpr);
  }

  // Draw only while on screen. A canvas taken out of the page and put back
  // (the browser does this) is resized and redrawn when it reappears.
  let visible = false, stopped = false;
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && canvas.clientWidth !== box) { size(); last = 0; }
    if (visible && stopped) { stopped = false; requestAnimationFrame(frame); }
  }).observe(canvas);
  addEventListener('resize', () => {
    size();                       // resizing clears the canvas — draw again
    last = 0;
    if (stopped) { stopped = false; requestAnimationFrame(frame); }
  });
  size();

  const born = performance.now();
  function frame(now) {
    const reveal = Math.min(1, (now - born) / 900);
    if (visible && box && (now - last >= 1000 / fps || reveal < 1)) {
      if (!still) t += Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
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
