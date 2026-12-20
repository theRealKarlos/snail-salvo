import { GRAVITY, MAX_RESOLVE, SNAIL_RADIUS, TICK } from './constants';
import { isSolid, type Terrain } from './terrain';
import type { MatchState, Projectile, Snail, WeaponId } from './types';
import { WEAPONS } from './weapons';

const MUZZLE = 14;
const SUBSTEP = 3;
const OWNER_SAFE_TIME = 0.15;
// Degrees either side of straight up.
const SEED_FAN = [-50, -25, 0, 25, 50];

export interface ProjectileStep {
  done: boolean;
  hit: { x: number; y: number } | null;
}

const FLYING: ProjectileStep = { done: false, hit: null };
const GONE: ProjectileStep = { done: true, hit: null };

export function spawnProjectile(
  owner: Snail,
  weapon: WeaponId,
  angle: number,
  power: number,
): Projectile {
  const spec = WEAPONS[weapon];
  const speed = spec.reach === null ? spec.speed * power : spec.speed;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    weapon,
    x: owner.x + cos * MUZZLE,
    y: owner.y + sin * MUZZLE,
    vx: cos * speed,
    vy: sin * speed,
    age: 0,
    ownerId: owner.id,
  };
}

export function burstSeeds(x: number, y: number, ownerId: number): Projectile[] {
  const { speed } = WEAPONS.seed;
  return SEED_FAN.map((degrees) => {
    const lean = (degrees * Math.PI) / 180;
    const vx = Math.sin(lean) * speed;
    const vy = -Math.cos(lean) * speed;
    return { weapon: 'seed', x, y, vx, vy, age: 0, ownerId };
  });
}

function touchesSnail(state: MatchState, p: Projectile): boolean {
  if (p.age <= WEAPONS[p.weapon].arm) return false;
  return state.snails.some(
    (s) =>
      s.alive &&
      (s.id !== p.ownerId || p.age > OWNER_SAFE_TIME) &&
      Math.hypot(s.x - p.x, s.y - p.y) <= SNAIL_RADIUS,
  );
}

// Reflects off the surface, whose direction is judged from the solid pixels nearby.
function bounce(t: Terrain, p: Projectile, x: number, y: number, keep: number): void {
  let nx = 0;
  let ny = 0;
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (isSolid(t, x + dx, y + dy)) {
        nx -= dx;
        ny -= dy;
      }
    }
  }
  const length = Math.hypot(nx, ny);
  const dot = length > 0 ? (p.vx * nx + p.vy * ny) / length : 0;
  if (dot < 0) {
    p.vx = (p.vx - (2 * dot * nx) / length) * keep;
    p.vy = (p.vy - (2 * dot * ny) / length) * keep;
  } else {
    p.vx = -p.vx * keep;
    p.vy = -p.vy * keep;
  }
}

// Reads the match but never changes it, so the bot can use it to predict shots.
export function stepProjectile(state: MatchState, p: Projectile): ProjectileStep {
  const spec = WEAPONS[p.weapon];
  p.age += TICK;
  if (spec.gravity) p.vy += GRAVITY * TICK;
  if (spec.wind) p.vx += state.wind * TICK;
  const parts = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * TICK) / SUBSTEP));
  for (let i = 1; i <= parts; i++) {
    const x = p.x + (p.vx * TICK) / parts;
    const y = p.y + (p.vy * TICK) / parts;
    if (x < 0 || x >= state.terrain.width || y >= state.waterY) return GONE;
    const solid = isSolid(state.terrain, x, y);
    if (solid && spec.fuse !== null) {
      bounce(state.terrain, p, x, y, spec.bounce);
      break;
    }
    p.x = x;
    p.y = y;
    if (solid || (spec.fuse === null && touchesSnail(state, p))) {
      return { done: true, hit: { x, y } };
    }
    if (spec.reach !== null) {
      const travelled = spec.speed * (p.age - TICK + (TICK * i) / parts);
      if (travelled + MUZZLE >= spec.reach) return { done: true, hit: { x, y } };
    }
  }
  if (spec.fuse !== null && p.age >= spec.fuse) return { done: true, hit: { x: p.x, y: p.y } };
  return p.age > MAX_RESOLVE ? GONE : FLYING;
}
