import { describe, expect, it } from 'vitest';
import { nextRandom } from '../../src/sim/rng';

describe('nextRandom', () => {
  it('is repeatable and in range', () => {
    const a = { rng: 42 };
    const b = { rng: 42 };
    const first = Array.from({ length: 100 }, () => nextRandom(a));
    expect(Array.from({ length: 100 }, () => nextRandom(b))).toEqual(first);
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(new Set(first).size).toBeGreaterThan(95);
  });
});
