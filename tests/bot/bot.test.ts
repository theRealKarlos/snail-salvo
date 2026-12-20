import { describe, expect, it } from 'vitest';
import { planShot } from '../../src/bot/bot';
import { cloneMatch } from '../../src/sim/game';
import { createMatch } from '../../src/sim/match';
import { fillRect } from '../../src/sim/terrain';
import type { MatchState, Team } from '../../src/sim/types';
import { flatMatch, snail } from '../helpers';
import { finish, playTurn } from './helpers';

const teamHealth = (state: MatchState, team: Team): number =>
  state.snails.filter((s) => s.team === team).reduce((sum, s) => sum + s.health, 0);

describe('bot', () => {
  it('hits an enemy on open ground on hard without hurting itself', () => {
    const state = flatMatch();
    playTurn(state, 'hard');
    expect(teamHealth(state, 'bot')).toBeLessThan(300);
    expect(teamHealth(state, 'player')).toBe(300);
  });

  it('does not modify the match it plans for', () => {
    const state = createMatch(3);
    const before = cloneMatch(state);
    finish(planShot(state, 'hard'));
    expect(state).toEqual(before);
  });

  it('aims differently when only the match random state differs', () => {
    const state = createMatch(3);
    const other = { ...cloneMatch(state), rng: state.rng + 1 };
    expect(finish(planShot(other, 'hard'))).not.toEqual(finish(planShot(state, 'hard')));
  });

  it('returns a finite plan when nothing can be hit', () => {
    const state = flatMatch();
    fillRect(state.terrain, 60, 400, 80, 89);
    const plan = finish(planShot(state, 'normal'));
    expect(Number.isFinite(plan.angle)).toBe(true);
    expect(Number.isFinite(plan.power)).toBe(true);
  });

  it('never plans a Seed Pod when it has none left', () => {
    const state = flatMatch();
    state.pods.player = 0;
    expect(finish(planShot(state, 'hard')).weapon).not.toBe('seedPod');
  });

  it('uses a Seed Pod on bunched enemies', () => {
    const state = flatMatch();
    [1, 3, 5].forEach((id, i) => Object.assign(snail(state, id), { x: 700 + i * 45 }));
    expect(finish(planShot(state, 'hard')).weapon).toBe('seedPod');
  });

  it('plans within 2 seconds', () => {
    const start = performance.now();
    finish(planShot(createMatch(3), 'hard'));
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
