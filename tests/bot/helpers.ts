import { planShot, type BotPlan } from '../../src/bot/bot';
import type { Difficulty } from '../../src/bot/difficulty';
import { activeSnail, applyCommand, step } from '../../src/sim/game';
import type { MatchState } from '../../src/sim/types';

export function finish(g: Generator<undefined, BotPlan, void>): BotPlan {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

export function playPlan(state: MatchState, plan: BotPlan): void {
  const turn = state.turn;
  const running = (): boolean => state.turn === turn && state.phase !== 'over';
  for (let i = 0; i < Math.abs(plan.walk) && running(); i++) {
    applyCommand(state, { type: 'crawl', dir: plan.walk < 0 ? -1 : 1 });
    step(state);
  }
  while (running() && state.phase === 'aiming' && !activeSnail(state).grounded) step(state);
  if (running()) applyCommand(state, { type: 'fire', ...plan });
  while (running()) step(state);
}

export function playTurn(state: MatchState, difficulty: Difficulty): void {
  playPlan(state, finish(planShot(state, difficulty)));
}
