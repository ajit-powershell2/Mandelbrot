export interface ViewState {
  centerX: number;
  centerY: number;
  zoom: number;
  maxIter: number;
  colorOffset: number;
}

export const DEFAULT_VIEW: ViewState = {
  centerX: -0.5,
  centerY: 0.0,
  zoom: 1.0,
  maxIter: 256,
  colorOffset: 0,
};

/** HSV (all 0-1) → [r, g, b] (0-255) */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r: number, g: number, b: number;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    default: r = v; g = p; b = q; break;
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/**
 * Returns smooth iteration count (fractional) or -1 if inside the set.
 * Uses the continuous (smooth) escape-time formula.
 */
export function mandelbrotSmooth(cx: number, cy: number, maxIter: number): number {
  let zx = 0;
  let zy = 0;
  let iter = 0;
  while (iter < maxIter) {
    const zx2 = zx * zx;
    const zy2 = zy * zy;
    if (zx2 + zy2 > 4) {
      // Smooth colouring: μ = i + 1 - log2(log2(|z|))
      const log_zn = Math.log(zx2 + zy2) * 0.5;
      const nu = Math.log(log_zn / Math.LN2) / Math.LN2;
      return iter + 1 - nu;
    }
    const tmp = zx2 - zy2 + cx;
    zy = 2 * zx * zy + cy;
    zx = tmp;
    iter++;
  }
  return -1;
}

/** Map canvas pixel (px, py) to complex plane coordinates */
export function pixelToComplex(
  px: number,
  py: number,
  width: number,
  height: number,
  view: ViewState
): [number, number] {
  const scale = (3.5 / view.zoom) / Math.min(width, height);
  const cx = view.centerX + (px - width / 2) * scale;
  const cy = view.centerY - (py - height / 2) * scale;
  return [cx, cy];
}

/** Map complex coordinate back to canvas pixel */
export function complexToPixel(
  cx: number,
  cy: number,
  width: number,
  height: number,
  view: ViewState
): [number, number] {
  const scale = (3.5 / view.zoom) / Math.min(width, height);
  const px = (cx - view.centerX) / scale + width / 2;
  const py = -(cy - view.centerY) / scale + height / 2;
  return [px, py];
}

/** Dynamic iteration count: more detail at deeper zoom levels */
export function dynamicMaxIter(zoom: number, baseIter: number): number {
  const dynamic = Math.floor(baseIter * (1 + Math.log2(Math.max(1, zoom)) * 0.5));
  return Math.min(2048, Math.max(32, dynamic));
}

/** Color a pixel given smooth iteration value */
export function iterToColor(
  smooth: number,
  maxIter: number,
  colorOffset: number
): [number, number, number] {
  if (smooth < 0) return [0, 0, 0];
  const t = smooth / maxIter;
  const hue = (t * 5 + colorOffset) % 1;
  return hsvToRgb(hue, 0.85, 0.95);
}
