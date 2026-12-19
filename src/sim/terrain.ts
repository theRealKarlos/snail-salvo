import { nextRandom, type RngState } from './rng';

export interface Terrain {
  width: number;
  height: number;
  mask: Uint8Array;
}

export function createTerrain(width: number, height: number): Terrain {
  return { width, height, mask: new Uint8Array(width * height) };
}

export function isSolid(t: Terrain, x: number, y: number): boolean {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= t.width || iy >= t.height) return false;
  return t.mask[iy * t.width + ix] === 1;
}

export function fillRect(t: Terrain, x: number, y: number, w: number, h: number): void {
  const x0 = Math.max(0, Math.floor(x));
  const x1 = Math.min(t.width, Math.floor(x + w));
  const y1 = Math.min(t.height, Math.floor(y + h));
  if (x1 <= x0) return;
  for (let row = Math.max(0, Math.floor(y)); row < y1; row++) {
    t.mask.fill(1, row * t.width + x0, row * t.width + x1);
  }
}

export function carveCircle(t: Terrain, x: number, y: number, radius: number): void {
  const bottom = Math.min(t.height - 1, Math.floor(y + radius));
  for (let row = Math.max(0, Math.ceil(y - radius)); row <= bottom; row++) {
    const half = Math.sqrt(radius * radius - (row - y) ** 2);
    const x0 = Math.max(0, Math.ceil(x - half));
    const x1 = Math.min(t.width, Math.floor(x + half) + 1);
    if (x1 > x0) t.mask.fill(0, row * t.width + x0, row * t.width + x1);
  }
}

export function surfaceY(t: Terrain, x: number): number | null {
  for (let y = 0; y < t.height; y++) if (isSolid(t, x, y)) return y;
  return null;
}

export function generateTerrain(rng: RngState): Terrain {
  const t = createTerrain(1280, 720);
  const waves = [
    { length: 700, height: 120 },
    { length: 310, height: 70 },
    { length: 130, height: 25 },
  ].map((w) => ({ ...w, phase: nextRandom(rng) * Math.PI * 2 }));
  const base = 430 + (nextRandom(rng) - 0.5) * 60;
  for (let x = 0; x < t.width; x++) {
    let y = base;
    for (const w of waves) y += Math.sin((x / w.length) * Math.PI * 2 + w.phase) * w.height;
    y = Math.min(640, Math.max(220, y));
    fillRect(t, x, y, 1, t.height - y);
  }
  return t;
}
