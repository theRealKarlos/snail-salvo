import { GRAVITY, HOP_COST, SAFE_FALL_SPEED, SNAIL_RADIUS as R, TICK } from './constants';
import { isSolid, type Terrain } from './terrain';
import type { MatchState, SimEvent, Snail } from './types';

const CLIMB = 4;

const onGround = (t: Terrain, x: number, y: number): boolean => isSolid(t, x, y + R + 1);

// What stops a snail moving: its middle, its head and the flank facing the way it is going.
// The trailing flank is ignored, or a snail standing on a slope could never leave it.
const bumps = (t: Terrain, x: number, y: number, heading: number): boolean =>
  isSolid(t, x, y) ||
  isSolid(t, x, y - R) ||
  (heading !== 0 && isSolid(t, x + Math.sign(heading) * (R - 2), y));

export function damageSnail(snail: Snail, amount: number): SimEvent[] {
  if (!snail.alive) return [];
  snail.health = Math.max(0, snail.health - Math.round(amount));
  if (snail.health > 0) return [];
  snail.alive = false;
  return [{ type: 'death', id: snail.id }];
}

function fall(state: MatchState, snail: Snail): SimEvent[] {
  const t = state.terrain;
  snail.grounded = false;
  snail.vy += GRAVITY * TICK;
  const parts = Math.ceil((Math.max(Math.abs(snail.vx), Math.abs(snail.vy)) * TICK) / 2) + 1;
  for (let i = 0; i < parts; i++) {
    const nx = snail.x + (snail.vx * TICK) / parts;
    // Speed is kept while blocked, so a hop carries on once it has cleared the lip.
    if (!bumps(t, nx, snail.y, snail.vx)) snail.x = nx;

    const ny = snail.y + (snail.vy * TICK) / parts;
    if (snail.vy > 0 && onGround(t, snail.x, ny)) {
      const impact = snail.vy;
      snail.y = Math.floor(ny);
      while (isSolid(t, snail.x, snail.y + R)) snail.y -= 1;
      Object.assign(snail, { vx: 0, vy: 0, grounded: true });
      return impact > SAFE_FALL_SPEED ? damageSnail(snail, (impact - SAFE_FALL_SPEED) / 10) : [];
    }
    if (snail.vy < 0 && isSolid(t, snail.x, ny - R)) snail.vy = 0;
    else snail.y = ny;
  }
  return [];
}

export function stepSnail(state: MatchState, snail: Snail): SimEvent[] {
  if (!snail.alive) return [];
  const resting =
    snail.grounded && snail.vx === 0 && snail.vy === 0 && onGround(state.terrain, snail.x, snail.y);
  const events = resting ? [] : fall(state, snail);
  const offMap = snail.x < 0 || snail.x >= state.terrain.width;
  if (snail.alive && (offMap || snail.y + R >= state.waterY)) {
    events.push({ type: 'splash', x: snail.x }, ...damageSnail(snail, snail.health));
  }
  return events;
}

export function crawl(state: MatchState, snail: Snail, dir: -1 | 1): boolean {
  const t = state.terrain;
  if (!snail.alive || !snail.grounded || state.moveLeft < 1) return false;
  const x = snail.x + dir;
  let y = snail.y;
  while (isSolid(t, x, y + R) && snail.y - y < CLIMB) y -= 1;
  if (isSolid(t, x, y + R) || bumps(t, x, y, dir)) return false;
  // Follow gentle downward slopes; anything steeper becomes a fall.
  let drop = 0;
  while (drop < CLIMB && !onGround(t, x, y + drop)) drop += 1;
  if (onGround(t, x, y + drop)) y += drop;
  else snail.grounded = false;
  snail.x = x;
  snail.y = y;
  state.moveLeft -= 1;
  return true;
}

export function hop(state: MatchState, snail: Snail, dir: -1 | 1): boolean {
  if (!snail.alive || !snail.grounded || state.moveLeft < HOP_COST) return false;
  Object.assign(snail, { vx: dir * 90, vy: -220, grounded: false });
  state.moveLeft -= HOP_COST;
  return true;
}
