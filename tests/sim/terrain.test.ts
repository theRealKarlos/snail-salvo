import { describe, expect, it } from 'vitest';
import {
  carveCircle,
  createTerrain,
  fillRect,
  generateTerrain,
  isSolid,
  surfaceY,
} from '../../src/sim/terrain';

describe('terrain', () => {
  it('generates the same land from the same seed', () => {
    expect(generateTerrain({ rng: 7 }).mask).toEqual(generateTerrain({ rng: 7 }).mask);
  });

  it('leaves sky at the top and land in most columns', () => {
    const t = generateTerrain({ rng: 7 });
    const ys = Array.from({ length: t.width }, (_, x) => surfaceY(t, x));
    expect(ys.every((y) => y === null || y >= 150)).toBe(true);
    expect(ys.filter((y) => y !== null && y < 680).length).toBeGreaterThan(t.width * 0.6);
  });

  it('carves a hole and tolerates circles past the edge', () => {
    const t = createTerrain(100, 100);
    fillRect(t, 0, 0, 100, 100);
    carveCircle(t, 0, 0, 20);
    expect(isSolid(t, 5, 5)).toBe(false);
    expect(isSolid(t, 30, 30)).toBe(true);
    expect(isSolid(t, -1, 50)).toBe(false);
  });
});
