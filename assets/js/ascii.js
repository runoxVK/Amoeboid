/* ═══════════════════════════════════════════════════════
   ascii.js — loading and drawing the shapes in ASCIIShapes/.
   Shared by the home page and the section emblems.
   ═══════════════════════════════════════════════════════ */

export const GLYPH_FONT = '"Cascadia Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace';

/** Block shading drawn as plain ASCII, densest last. */
export const BLOCKS_TO_ASCII = { '░': '.', '▒': ':', '▓': '+', '█': '#', '▀': '"', '▄': '_', '·': '.' };
const STATIC = '.:-=+*#%@/\\|';

/** Import a shape module (path relative to the page) and start its animation. */
export async function loadShape(src) {
  const mod = await import(new URL(src, document.baseURI).href);
  return { meta: mod.meta, render: mod.default() };
}

/** A fixed pseudo-random value per cell — the order cells appear in as a shape arrives. */
export function noiseField(n, seed) {
  const out = new Float32Array(n);
  let s = (seed * 2654435761) >>> 0 || 1;
  for (let i = 0; i < n; i++) {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    out[i] = s / 4294967296;
  }
  return out;
}

/**
 * Draw one frame into a 2D context already scaled to CSS pixels.
 *   cw      cell width in CSS pixels (cells are twice as tall)
 *   reveal  0..1 while the shape materialises; cells resolve in `noise` order,
 *           with a band of static just ahead of them
 *   map     characters to draw in place of others, e.g. BLOCKS_TO_ASCII
 */
export function drawFrame(ctx, frame, palette, cw, { reveal = 1, noise = null, now = 0, map = null } = {}) {
  const { cols, rows, ch, co } = frame;
  const chh = cw * 2;
  ctx.font = (cw / 0.55).toFixed(2) + 'px ' + GLYPH_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let last = '';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      let c = ch[i];
      if (c === ' ' || !c) continue;
      if (map && map[c]) c = map[c];
      if (reveal < 1 && noise) {
        const nz = noise[i];
        if (nz > reveal + 0.14) continue;
        if (nz > reveal) c = STATIC[(i + Math.floor(now / 50)) % STATIC.length];
      }
      const color = palette[co[i]] || '#e9e6dc';
      if (color !== last) { ctx.fillStyle = color; last = color; }
      const px = x * cw, py = y * chh;
      if (c === '█') ctx.fillRect(px, py, cw + 0.4, chh + 0.4);
      else if (c === '▀') ctx.fillRect(px, py, cw + 0.4, chh / 2 + 0.4);
      else if (c === '▄') ctx.fillRect(px, py + chh / 2, cw + 0.4, chh / 2 + 0.4);
      else ctx.fillText(c, px + cw / 2, py + chh / 2);
    }
  }
}
