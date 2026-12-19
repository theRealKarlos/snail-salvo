import { describe, expect, it } from 'vitest';
import { MOVE_LIMIT, SNAIL_RADIUS } from '../../src/sim/constants';
import { createMatch } from '../../src/sim/match';
import { crawl, hop, stepSnail } from '../../src/sim/snail';
import { carveCircle, fillRect, isSolid } from '../../src/sim/terrain';
import { flatMatch, REST_Y, run, snail } from '../helpers';

describe('snails', () => {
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
