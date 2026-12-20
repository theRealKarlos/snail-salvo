import { SNAIL_RADIUS } from './constants';
import { damageSnail } from './snail';
import { carveCircle } from './terrain';
import type { MatchState, ProjectileKind, SimEvent } from './types';
import { WEAPONS } from './weapons';

export function explode(
  state: MatchState,
  x: number,
  y: number,
  weapon: ProjectileKind,
): SimEvent[] {
  const spec = WEAPONS[weapon];
  const events: SimEvent[] = [{ type: 'explosion', x, y, radius: spec.radius }];
  carveCircle(state.terrain, x, y, spec.radius);
  const reach = spec.radius + SNAIL_RADIUS;
  for (const s of state.snails) {
    const distance = Math.hypot(s.x - x, s.y - y);
    if (!s.alive || distance >= reach) continue;
    const force = 1 - distance / reach;
    const dx = distance === 0 ? 0 : (s.x - x) / distance;
    const dy = distance === 0 ? -1 : (s.y - y) / distance;
    s.vx += dx * spec.knockback * force;
    s.vy += (dy - 0.5) * spec.knockback * force;
    s.grounded = false;
    events.push(...damageSnail(s, spec.damage * force));
  }
  return events;
}
