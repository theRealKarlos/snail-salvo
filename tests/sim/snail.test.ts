import { describe, expect, it } from 'vitest';
import { MOVE_LIMIT, SNAIL_RADIUS } from '../../src/sim/constants';
import { createMatch } from '../../src/sim/match';
import { crawl, hop, stepSnail } from '../../src/sim/snail';
import { carveCircle, fillRect, isSolid, surfaceY } from '../../src/sim/terrain';
import type { MatchState, Snail } from '../../src/sim/types';
import { flatMatch, REST_Y, run, snail } from '../helpers';

// The direction in which the ground under a snail falls away.
const downhill = (state: MatchState, s: Snail): -1 | 1 =>
  (surfaceY(state.terrain, s.x + 8) ?? 720) >= (surfaceY(state.terrain, s.x - 8) ?? 720) ? 1 : -1;

describe('snails', () => {
  it('can crawl downhill from every spawn point', () => {
    const stuck: string[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const state = createMatch(seed);
      for (const s of state.snails) {
        const dir = downhill(state, s);
        const start = s.x;
        for (let i = 0; i < 40; i++) {
          crawl(state, s, dir);
          stepSnail(state, s);
        }
        state.moveLeft = MOVE_LIMIT;
        if (Math.abs(s.x - start) < 10) stuck.push(`seed ${seed} snail ${s.id}`);
      }
    }
    expect(stuck).toEqual([]);
  });

  it('moves sideways when hopping downhill from every spawn point', () => {
    const stuck: string[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const state = createMatch(seed);
      for (const s of state.snails) {
        const start = s.x;
        state.moveLeft = MOVE_LIMIT;
        hop(state, s, downhill(state, s));
        run(state, 120, (m) => stepSnail(m, s));
        if (Math.abs(s.x - start) < 10) stuck.push(`seed ${seed} snail ${s.id}`);
      }
    }
    expect(stuck).toEqual([]);
  });

  it('can get out of a crater by crawling to the side and hopping', () => {
    for (const radius of [30, 40, 45]) {
      const state = flatMatch();
      const s0 = snail(state, 0);
      carveCircle(state.terrain, 100, 500, radius);
      run(state, 60, (m) => stepSnail(m, s0));
      for (let i = 0; i < 60; i++) {
        crawl(state, s0, 1);
        stepSnail(state, s0);
      }
      state.moveLeft = MOVE_LIMIT;
      if (s0.y !== REST_Y) hop(state, s0, 1);
      run(state, 120, (m) => stepSnail(m, s0));
      expect(s0.y, `radius ${radius}`).toBe(REST_Y);
    }
  });

  it('spawns six grounded, separated snails on any seed', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { snails, terrain } = createMatch(seed);
      expect(snails).toHaveLength(6);
      for (const a of snails) {
        expect(isSolid(terrain, a.x, a.y + SNAIL_RADIUS + 1)).toBe(true);
        for (const b of snails) if (a !== b) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(80);
      }
    }
  });

  it('takes no damage from a short drop and some from a long one', () => {
    const state = flatMatch();
    const low = Object.assign(snail(state, 0), { y: 470, grounded: false });
    const high = Object.assign(snail(state, 1), { y: 100, grounded: false });
    run(state, 120, (s) => [...stepSnail(s, low), ...stepSnail(s, high)]);
    expect(low.health).toBe(100);
    expect(high.health).toBeLessThan(100);
    expect(high.grounded).toBe(true);
    expect(high.y).toBe(REST_Y);
  });

  it('drowns below the water line', () => {
    const state = flatMatch();
    const s0 = snail(state, 0);
    carveCircle(state.terrain, 100, 600, 130);
    const events = run(state, 200, (s) => stepSnail(s, s0));
    expect(s0.alive).toBe(false);
    expect(events.map((e) => e.type)).toEqual(['splash', 'death']);
  });

  it('dies when it leaves the side of the map', () => {
    const state = flatMatch();
    const s0 = Object.assign(snail(state, 0), { x: -20 });
    stepSnail(state, s0);
    expect(s0.alive).toBe(false);
  });

  it('crawls within its allowance', () => {
    const state = flatMatch();
    const s0 = snail(state, 0);
    for (let i = 0; i < 200; i++) crawl(state, s0, 1);
    expect(s0.x).toBe(100 + MOVE_LIMIT);
    expect(s0.y).toBe(REST_Y);
  });

  it('does not crawl up a wall', () => {
    const state = flatMatch();
    const s0 = snail(state, 0);
    fillRect(state.terrain, 150, 460, 20, 40);
    for (let i = 0; i < 200; i++) crawl(state, s0, 1);
    expect(s0.x).toBeLessThan(150);
    expect(s0.y).toBe(REST_Y);
  });

  it('hops forward and lands unhurt, only when grounded', () => {
    const state = flatMatch();
    const s0 = snail(state, 0);
    expect(hop(state, s0, 1)).toBe(true);
    expect(hop(state, s0, 1)).toBe(false);
    run(state, 120, (s) => stepSnail(s, s0));
    expect(s0.x).toBeGreaterThan(150);
    expect(s0.health).toBe(100);
    expect(s0.grounded).toBe(true);
  });
});
