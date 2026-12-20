import { describe, expect, it } from 'vitest';
import { applyCommand, cloneMatch, step } from '../../src/sim/game';
import { stepProjectile } from '../../src/sim/projectile';
import type { MatchState, Projectile } from '../../src/sim/types';
import { flatMatch, snail } from '../helpers';

const fire = (state: MatchState, angle = -1.2, power = 0.4): boolean =>
  applyCommand(state, { type: 'fire', weapon: 'seedPod', angle, power });

const seeds = (state: MatchState): Projectile[] =>
  state.projectiles.filter((p) => p.weapon === 'seed');

function stepUntil(state: MatchState, done: () => boolean): void {
  for (let i = 0; i < 2000 && !done(); i++) step(state);
  expect(done()).toBe(true);
}

describe('Seed Pod', () => {
  it('starts each team with 2 and spends one per shot', () => {
    const state = flatMatch();
    expect(state.pods).toEqual({ player: 2, bot: 2 });
    expect(fire(state)).toBe(true);
    expect(state.pods).toEqual({ player: 1, bot: 2 });
  });

  it('refuses to fire with none left', () => {
    const state = flatMatch();
    state.pods.player = 0;
    expect(fire(state)).toBe(false);
    expect(state.phase).toBe('aiming');
    expect(state.projectiles).toHaveLength(0);
  });

  it('bursts into 5 seeds and holds the turn until they land', () => {
    const state = flatMatch();
    fire(state);
    stepUntil(state, () => seeds(state).length > 0);
    expect(seeds(state)).toHaveLength(5);
    expect(state.turn).toBe(1);
    stepUntil(state, () => state.turn === 2);
    expect(state.projectiles).toHaveLength(0);
  });

  it('gives the same result for the same shot', () => {
    const state = flatMatch();
    const other = cloneMatch(state);
    for (const s of [state, other]) {
      fire(s);
      stepUntil(s, () => s.turn === 2);
    }
    expect(other).toEqual(state);
  });

  it('keeps seeds from detonating on a snail until armed', () => {
    const state = flatMatch();
    const { x, y } = snail(state, 1);
    const p: Projectile = { weapon: 'seed', x, y: y - 5, vx: 0, vy: 0, age: 0, ownerId: 0 };
    expect(stepProjectile(state, p).done).toBe(false);
    p.age = 0.2;
    p.y = y - 5;
    expect(stepProjectile(state, p).done).toBe(true);
  });

  it('leaves no seeds when the pod leaves the map, and the pod stays spent', () => {
    const state = flatMatch();
    Object.assign(snail(state, 0), { x: 30 });
    fire(state, Math.PI + 0.6, 1);
    let burst = false;
    stepUntil(state, () => {
      burst ||= seeds(state).length > 0;
      return state.turn === 2;
    });
    expect(burst).toBe(false);
    expect(state.pods.player).toBe(1);
  });
});
