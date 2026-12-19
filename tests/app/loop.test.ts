import { describe, expect, it } from 'vitest';
import { ticksFor } from '../../src/app/loop';

describe('ticksFor', () => {
  it('turns frame time into whole ticks and carries the rest', () => {
    const { ticks, carryMs } = ticksFor(40, 0);
    expect(ticks).toBe(2);
    expect(carryMs).toBeCloseTo(40 - 2000 / 60);
  });

  it('drops time from a stalled tab', () => {
    expect(ticksFor(600_000, 0).ticks).toBe(5);
    expect(ticksFor(600_000, 0).carryMs).toBeLessThan(1000 / 60);
  });
});
