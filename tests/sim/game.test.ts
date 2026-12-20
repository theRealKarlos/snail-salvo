import { describe, expect, it } from 'vitest';
import { MAX_RESOLVE, TICK, WATER_START, WATER_STEP } from '../../src/sim/constants';
import { activeSnail, applyCommand, cloneMatch, step } from '../../src/sim/game';
import { createMatch } from '../../src/sim/match';
import { createTerrain, fillRect } from '../../src/sim/terrain';
import type { MatchState, SimEvent } from '../../src/sim/types';
import { flatMatch, run, snail } from '../helpers';

// Runs out the clock and lets the next turn start.
function skipTurn(state: MatchState): SimEvent[] {
  state.timeLeft = TICK / 2;
  return run(state, 2, step);
}

function untilNextTurn(state: MatchState, limit = 2000): number {
  const turn = state.turn;
  for (let i = 1; i <= limit; i++) {
    step(state);
    if (state.turn !== turn || state.phase === 'over') return i;
  }
  throw new Error('turn never ended');
}

const fire = { type: 'fire', weapon: 'mortar', angle: -1, power: 0.5 } as const;

describe('turn rules', () => {
  it('alternates teams and rotates through living snails', () => {
    const state = flatMatch();
    const order = [state.activeId];
    for (let i = 0; i < 6; i++) {
      skipTurn(state);
      order.push(state.activeId);
    }
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 0]);
  });

  it('skips dead snails', () => {
    const state = flatMatch();
    snail(state, 2).alive = false;
    const order = [state.activeId];
    for (let i = 0; i < 5; i++) {
      skipTurn(state);
      order.push(state.activeId);
    }
    expect(order).toEqual([0, 1, 4, 3, 0, 5]);
  });

  it('skips a snail that dies after lastPlayed has advanced past it', () => {
    // Snail 2 dies during turn 4, after it has had its own turn. The order must run far
    // enough to reach the point where snail 2 would have played again.
    const state = flatMatch();
    // Advance past snails 0, 1, and 2 so lastPlayed.player = 2.
    skipTurn(state); // → 1
    skipTurn(state); // → 2
    skipTurn(state); // → 3 (now lastPlayed.player = 2)
    snail(state, 2).alive = false;
    const order = [state.activeId]; // [3]
    for (let i = 0; i < 6; i++) {
      skipTurn(state);
      order.push(state.activeId);
    }
    // With snail 2 alive the last two entries would be 2, 3.
    expect(order).toEqual([3, 4, 5, 0, 1, 4, 3]);
  });

  it('rejects commands while resolving, including a second shot', () => {
    const state = flatMatch();
    expect(applyCommand(state, fire)).toBe(true);
    expect(applyCommand(state, fire)).toBe(false);
    expect(applyCommand(state, { type: 'crawl', dir: 1 })).toBe(false);
    expect(state.projectiles).toHaveLength(1);
  });

  it('rejects NaN aim and clamps power', () => {
    const a = flatMatch();
    const b = flatMatch();
    expect(applyCommand(a, { ...fire, angle: Number.NaN })).toBe(false);
    expect(applyCommand(a, { ...fire, power: Number.POSITIVE_INFINITY })).toBe(false);
    expect(applyCommand(a, { ...fire, power: 5 })).toBe(true);
    applyCommand(b, { ...fire, power: 1 });
    expect(a.projectiles[0]).toEqual(b.projectiles[0]);
  });

  it('ends the turn when the active snail hurts itself', () => {
    const state = flatMatch();
    state.terrain = createTerrain(1280, 720);
    fillRect(state.terrain, 0, 500, 130, 220);
    fillRect(state.terrain, 260, 500, 1020, 220);
    expect(applyCommand(state, { type: 'hop', dir: 1 })).toBe(true);
    untilNextTurn(state);
    expect(snail(state, 0).alive).toBe(false);
    expect(activeSnail(state).team).toBe('bot');
  });

  it('raises the water only from sudden death', () => {
    const state = flatMatch();
    state.turn = 39;
    skipTurn(state);
    expect(state.waterY).toBe(WATER_START);
    skipTurn(state);
    expect(state.waterY).toBe(WATER_START - WATER_STEP);
  });

  it('declares a winner once', () => {
    const state = flatMatch();
    for (const s of state.snails) if (s.team === 'bot') s.alive = false;
    const events = [...skipTurn(state), ...run(state, 10, step)];
    expect(state.winner).toBe('player');
    expect(events.filter((e) => e.type === 'over')).toHaveLength(1);
    expect(applyCommand(state, fire)).toBe(false);
  });

  it('declares a draw when everyone dies', () => {
    const state = flatMatch();
    for (const s of state.snails) s.alive = false;
    skipTurn(state);
    expect(state.winner).toBe('draw');
  });

  it('always finishes resolving', () => {
    const state = flatMatch();
    applyCommand(state, fire);
    let ticks = 0;
    while (state.turn === 1) {
      Object.assign(snail(state, 3), { y: 300, grounded: false });
      step(state);
      expect(++ticks).toBeLessThanOrEqual(MAX_RESOLVE / TICK + 1);
    }
    expect(state.projectiles).toHaveLength(0);
  });

  it('plays identically from the same seed and commands', () => {
    const a = createMatch(5);
    const b = createMatch(5);
    applyCommand(a, fire);
    applyCommand(b, fire);
    run(a, 600, step);
    run(b, 600, step);
    expect(a).toEqual(b);
  });

  it('clones without sharing anything', () => {
    const state = flatMatch();
    const copy = cloneMatch(state);
    copy.terrain.mask.fill(0);
    snail(copy, 0).health = 1;
    expect(snail(state, 0).health).toBe(100);
    expect(state.terrain.mask.some((v) => v === 1)).toBe(true);
  });
});
