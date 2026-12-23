// The MySpace logo drawn in code (same shapes as src/renderer/src/components/Logo.tsx), for the tray
// and the window icon, so no image file has to ship.
import { nativeImage, type NativeImage } from 'electron';

const ACCENT = [0x5b, 0x5b, 0xf6];
const ACCENT_2 = [0x14, 0xb8, 0xa6];
const SAMPLES = 4; // per axis, for smooth edges

/** Signed distance from (x, y) to a rounded rectangle: negative inside. In the logo's 32-unit grid. */
function roundedRect(x: number, y: number, left: number, top: number, w: number, h: number, r: number): number {
  const cx = left + w / 2;
  const cy = top + h / 2;
  const qx = Math.abs(x - cx) - (w / 2 - r);
  const qy = Math.abs(y - cy) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** One logo pixel sample: [r, g, b, a] with a in 0…1, not premultiplied. */
function sample(x: number, y: number): [number, number, number, number] {
  if (roundedRect(x, y, 1, 1, 30, 30, 9) > 0) return [0, 0, 0, 0];
  const t = Math.min(1, Math.max(0, (x + y - 2) / 60));
  let rgb = ACCENT.map((c, i) => c + ((ACCENT_2[i] ?? c) - c) * t);
  const white = (alpha: number): void => {
    rgb = rgb.map((c) => c + (255 - c) * alpha);
  };
  const frame = roundedRect(x, y, 7, 9, 18, 14, 3.5);
  if (Math.abs(frame) <= 0.8) white(0.45);
  if (roundedRect(x, y, 11, 12.5, 10, 7, 2) <= 0) white(1);
  return [rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, 1];
}

function draw(size: number): Buffer {
  const pixels = Buffer.alloc(size * size * 4);
  const unit = 32 / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const [cr, cg, cb, ca] = sample((px + (sx + 0.5) / SAMPLES) * unit, (py + (sy + 0.5) / SAMPLES) * unit);
          r += cr * ca;
          g += cg * ca;
          b += cb * ca;
          a += ca;
        }
      }
      const n = SAMPLES * SAMPLES;
      const i = (py * size + px) * 4;
      // BGRA, premultiplied alpha.
      pixels[i] = Math.round(b / n);
      pixels[i + 1] = Math.round(g / n);
      pixels[i + 2] = Math.round(r / n);
      pixels[i + 3] = Math.round((a / n) * 255);
    }
  }
  return pixels;
}

const cache = new Map<number, NativeImage>();

/** The logo at `size` × `size` physical pixels. */
export function appIcon(size: number): NativeImage {
  const cached = cache.get(size);
  if (cached) return cached;
  const image = nativeImage.createFromBitmap(draw(size), { width: size, height: size });
  cache.set(size, image);
  return image;
}
