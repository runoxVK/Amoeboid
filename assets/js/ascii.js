/* ═══════════════════════════════════════════════════════
   ascii.js — loading and drawing the shapes in ASCIIShapes/.
   Shared by the home page and the section emblems.
   ═══════════════════════════════════════════════════════ */

export const GLYPH_FONT = '"Cascadia Mono", Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace';

/** Block shading drawn as plain ASCII, densest last. */
export const BLOCKS_TO_ASCII = { '░': '.', '▒': ':', '▓': '+', '█': '#', '▀': '"', '▄': '_', '·': '.' };

/** Import a shape module (path relative to the page) and start its animation. */
export async function loadShape(src) {
  const mod = await import(new URL(src, document.baseURI).href);
  return { meta: mod.meta, render: mod.default() };
}

/**
 * Draw one frame into a 2D context already scaled to CSS pixels.
 *   cw   cell width in CSS pixels (cells are twice as tall)
 *   map  characters to draw in place of others, e.g. BLOCKS_TO_ASCII
 */
export function drawFrame(ctx, frame, palette, cw, { map = null } = {}) {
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
