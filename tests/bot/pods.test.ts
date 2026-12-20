import { expect, it } from 'vitest';
import { planShot } from '../../src/bot/bot';
import { activeSnail, cloneMatch } from '../../src/sim/game';
import { createMatch } from '../../src/sim/match';
import type { MatchState } from '../../src/sim/types';
import { finish, playPlan } from './helpers';

// Health taken from the other side, less twice the health lost by the shooter's own.
function realDamage(start: MatchState): number {
  const state = cloneMatch(start);
  const { team } = activeSnail(state);
  playPlan(state, finish(planShot(state, 'hard')));
  return start.snails.reduce((sum, before) => {
    const lost = before.health - (state.snails[before.id]?.health ?? 0);
    return sum + lost * (before.team === team ? -2 : 1);
  }, 0);
}

// A pod is only picked on a few maps, so a small sample would be all luck.
it('does no worse on hard for having Seed Pods', { timeout: 600_000 }, () => {
  let withPods = 0;
  let without = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const state = createMatch(seed);
    withPods += realDamage(state);
    state.pods.player = 0;
    without += realDamage(state);
  }
  expect(withPods).toBeGreaterThanOrEqual(without);
});
