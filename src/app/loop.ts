import { TICK } from '../sim/constants';

const TICK_MS = TICK * 1000;
const MAX_TICKS = 5;

// Time a stalled or hidden tab missed is thrown away rather than replayed.
export function ticksFor(elapsedMs: number, carryMs: number): { ticks: number; carryMs: number } {
  const total = carryMs + elapsedMs;
  const ticks = Math.floor(total / TICK_MS);
  if (ticks > MAX_TICKS) return { ticks: MAX_TICKS, carryMs: 0 };
  return { ticks, carryMs: total - ticks * TICK_MS };
}
