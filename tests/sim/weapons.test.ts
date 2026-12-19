import { describe, expect, it } from 'vitest';
import { MAX_RESOLVE, TICK } from '../../src/sim/constants';
import { explode } from '../../src/sim/explosion';
import { spawnProjectile, stepProjectile } from '../../src/sim/projectile';
import { fillRect } from '../../src/sim/terrain';
import type { MatchState, Projectile, WeaponId } from '../../src/sim/types';
import { flatMatch, snail } from '../helpers';

function fly(state: MatchState, p: Projectile): { x: number; y: number } | null {
  for (let i = 0; i < (MAX_RESOLVE + 1) / TICK; i++) {
    const r = stepProjectile(state, p);
    if (r.done) return r.hit;
  }
  throw new Error('projectile never finished');
}

const shot = (state: MatchState, weapon: WeaponId, angle: number, power: number): Projectile =>
  spawnProjectile(snail(state, 0), weapon, angle, power);

describe('projectiles', () => {
  it('mortar drifts with the wind and the grenade does not', () => {
    const state = flatMatch();
    const calm = fly(state, shot(state, 'mortar', -1.2, 0.5));
    const calmGrenade = shot(state, 'grenade', -1.2, 0.5);
    for (let i = 0; i < 60; i++) stepProjectile(state, calmGrenade);
    state.wind = 120;
    const windy = fly(state, shot(state, 'mortar', -1.2, 0.5));
    const windyGrenade = shot(state, 'grenade', -1.2, 0.5);
    for (let i = 0; i < 60; i++) stepProjectile(state, windyGrenade);
    expect(windy?.x).toBeGreaterThan((calm?.x ?? 0) + 20);
    expect(windyGrenade.x).toBe(calmGrenade.x);
  });

  it('grenade bounces and explodes at 3 s', () => {
    const state = flatMatch();
    const p = shot(state, 'grenade', -1.2, 0.4);
    expect(fly(state, p)).not.toBeNull();
    expect(Math.abs(p.age - 3)).toBeLessThanOrEqual(TICK);
    expect(p.y).toBeLessThanOrEqual(500);
  });

  it('does not pass through a 4 px wall at full power', () => {
    const state = flatMatch();
    Object.assign(snail(state, 0), { x: 500 });
    Object.assign(snail(state, 2), { x: 100 });
    fillRect(state.terrain, 600, 0, 4, 500);
    const hit = fly(state, shot(state, 'mortar', 0, 1));
    expect(hit?.x).toBeGreaterThanOrEqual(597);
    expect(hit?.x).toBeLessThanOrEqual(604);
  });

  it('ends cleanly off the side and returns when fired straight up', () => {
    const state = flatMatch();
    Object.assign(snail(state, 0), { y: 100 });
    expect(fly(state, shot(state, 'mortar', Math.PI, 1))).toBeNull();
    const up = shot(state, 'mortar', -Math.PI / 2, 1);
    fly(state, up);
    expect(up.age).toBeLessThan(MAX_RESOLVE);
  });

  it('Shell Shock stops at its reach and ignores power', () => {
    const state = flatMatch();
    const weak = fly(state, shot(state, 'shellShock', -0.3, 0.1));
    const strong = fly(state, shot(state, 'shellShock', -0.3, 1));
    expect(weak).toEqual(strong);
    const s0 = snail(state, 0);
    const distance = Math.hypot((weak?.x ?? 0) - s0.x, (weak?.y ?? 0) - s0.y);
    expect(Math.abs(distance - 90)).toBeLessThanOrEqual(4);
  });

  it('hits another snail in the way', () => {
    const state = flatMatch();
    Object.assign(snail(state, 1), { x: 200 });
    const hit = fly(state, shot(state, 'mortar', -0.05, 0.6));
    expect(Math.abs((hit?.x ?? 0) - snail(state, 1).x)).toBeLessThanOrEqual(12);
  });
});

describe('explosions', () => {
  it('damage falls off with distance and knocks snails away', () => {
    const state = flatMatch();
    const [a, b, c] = [snail(state, 0), snail(state, 1), snail(state, 2)];
    explode(state, a.x, a.y, 'mortar');
    explode(state, b.x - 30, b.y, 'mortar');
    expect(a.health).toBe(55);
    expect(b.health).toBeGreaterThan(55);
    expect(b.health).toBeLessThan(100);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
    expect(c.health).toBe(100);
  });
});
