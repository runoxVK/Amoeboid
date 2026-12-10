/* ═══════════════════════════════════════════════════════
   kit.js — the runtime every ASCII shape in ASCIIShapes/ imports
   ("../lib/kit.js"). Browser-only ES module: the Node build never loads it.

   A shape module exports:
     meta    { cols, rows, fps, palette, ... }
     default create() → render(t) → grid.frame()   (t in seconds)
   ═══════════════════════════════════════════════════════ */

export const TAU = Math.PI * 2;

/** Colour keys: KEYS[i] picks the i-th colour of the shape's meta.palette. */
export const KEYS = Array.from({ length: 256 }, (_, i) => i);

/** A shape's palette — the list its KEYS index into. */
export function palette(colors) { return colors.slice(); }

/** Clamp to [lo, hi]; with one argument, to [0, 1]. */
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

// Smooth 2D gradient noise. A fixed shuffle of 0..255 picks one of 256 unit
// gradients per lattice point; the seed offsets the shuffle so fields differ.
const PERM = new Uint8Array(512);
const GX = new Float32Array(256), GY = new Float32Array(256);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 1234567;
  for (let i = 255; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { GX[i] = Math.cos((i / 256) * TAU); GY[i] = Math.sin((i / 256) * TAU); }
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Gradient noise at (x, y), in 0..1 with 0.5 as the mid line; smooth, one feature per unit. */
export function noise2(x, y, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const dot = (ix, iy, dx, dy) => {
    const g = PERM[(PERM[(ix + seed * 57) & 255] + iy) & 255];
    return GX[g] * dx + GY[g] * dy;
  };
  const n00 = dot(x0, y0, fx, fy), n10 = dot(x0 + 1, y0, fx - 1, fy);
  const n01 = dot(x0, y0 + 1, fx, fy - 1), n11 = dot(x0 + 1, y0 + 1, fx - 1, fy - 1);
  const u = fade(fx), v = fade(fy);
  const n = n00 + u * (n10 - n00) + v * (n01 - n00) + u * v * (n00 - n10 - n01 + n11);
  return clamp(n * 0.7071 + 0.5);        // raw noise spans about ±0.71
}

const hexToRgb = (h) => {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.replace(/./g, '$&$&') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (r, g, b) =>
  '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

/** `n` colours spread evenly from the first stop to the last. */
export function gradient(stops, n) {
  const rgb = stops.map(hexToRgb);
  if (n <= 1) return [stops[0]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = (i / (n - 1)) * (rgb.length - 1);
    const k = Math.min(rgb.length - 2, Math.floor(f)), u = f - k;
    const a = rgb[k], b = rgb[k + 1];
    out.push(rgbToHex(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u));
  }
  return out;
}

/**
 * A character grid with a depth buffer. Cells are twice as tall as they are wide.
 * Coordinates may be fractional; a point lands in the cell that contains it.
 */
export class Grid {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    const n = cols * rows;
    this.ch = new Array(n).fill(' ');
    this.co = new Int16Array(n).fill(-1);
    this.z  = new Float32Array(n).fill(-Infinity);
  }

  /** Index of the cell containing (x, y), or -1 when outside the grid. */
  index(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (!(x >= 0 && y >= 0 && x < this.cols && y < this.rows)) return -1;
    return y * this.cols + x;
  }

  clear() {
    this.ch.fill(' ');
    this.co.fill(-1);
    this.z.fill(-Infinity);
  }

  /** Paint a cell with no depth test — for backdrops drawn before the solid. */
  set(x, y, ch, co = -1) {
    const i = this.index(x, y);
    if (i < 0) return;
    this.ch[i] = ch;
    this.co[i] = co;
  }

  /** Paint a cell only if `z` is nearer (larger) than what is already there. */
  setZ(x, y, z, ch, co = -1) {
    const i = this.index(x, y);
    if (i < 0 || !(z > this.z[i])) return;
    this.z[i] = z;
    this.ch[i] = ch;
    this.co[i] = co;
  }

  get(x, y) {
    const i = this.index(x, y);
    return i < 0 ? null : { ch: this.ch[i], co: this.co[i] };
  }

  /** The finished frame. Read it before the next render — the buffers are reused. */
  frame() {
    return { cols: this.cols, rows: this.rows, ch: this.ch, co: this.co };
  }
}
