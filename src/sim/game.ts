import {
  MAX_RESOLVE,
  MOVE_LIMIT,
  SUDDEN_DEATH_TURN,
  TICK,
  TURN_SECONDS,
  WATER_STEP,
} from './constants';
import { explode } from './explosion';
import { randomWind } from './match';
import { burstSeeds, spawnProjectile, stepProjectile } from './projectile';
import { crawl, hop, stepSnail } from './snail';
import type { MatchState, Projectile, SimEvent, Snail, Team, WeaponId } from './types';

export type Command =
  | { type: 'crawl'; dir: -1 | 1 }
  | { type: 'hop'; dir: -1 | 1 }
  | { type: 'fire'; weapon: WeaponId; angle: number; power: number };

export function activeSnail(state: MatchState): Snail {
  const snail = state.snails[state.activeId];
  if (!snail) throw new Error(`no snail ${state.activeId}`);
  return snail;
}

export function cloneMatch(state: MatchState): MatchState {
  return structuredClone(state);
}

// The single way in for both the player and the bot.
export function applyCommand(state: MatchState, command: Command): boolean {
  const snail = activeSnail(state);
  if (state.phase !== 'aiming' || !snail.alive || !snail.grounded) return false;
  if (command.type === 'crawl') return crawl(state, snail, command.dir);
  if (command.type === 'hop') return hop(state, snail, command.dir);
  if (!Number.isFinite(command.angle) || !Number.isFinite(command.power)) return false;
  if (command.weapon === 'seedPod') {
    if (state.pods[snail.team] <= 0) return false;
    state.pods[snail.team] -= 1;
  }
  const power = Math.min(1, Math.max(0, command.power));
  state.projectiles.push(spawnProjectile(snail, command.weapon, command.angle, power));
  startResolving(state);
  return true;
}

function startResolving(state: MatchState): void {
  state.phase = 'resolving';
  state.resolveTime = 0;
}

const stepSnails = (state: MatchState): SimEvent[] =>
  state.snails.flatMap((s) => stepSnail(state, s));

function stepProjectiles(state: MatchState): SimEvent[] {
  const events: SimEvent[] = [];
  const flying: Projectile[] = [];
  for (const p of state.projectiles) {
    const { done, hit } = stepProjectile(state, p);
    if (!done) flying.push(p);
    else if (hit) {
      events.push(...explode(state, hit.x, hit.y, p.weapon));
      if (p.weapon === 'seedPod') flying.push(...burstSeeds(hit.x, hit.y, p.ownerId));
    }
  }
  state.projectiles = flying;
  return events;
}

const atRest = (state: MatchState): boolean =>
  state.projectiles.length === 0 &&
  state.snails.every((s) => !s.alive || (s.grounded && s.vx === 0 && s.vy === 0));

function finishIfDecided(state: MatchState): SimEvent[] {
  const teams = new Set(state.snails.filter((s) => s.alive).map((s) => s.team));
  if (teams.size > 1) return [];
  const winner = [...teams][0] ?? 'draw';
  state.winner = winner;
  state.phase = 'over';
  return [{ type: 'over', winner }];
}

function nextSnail(state: MatchState, team: Team): Snail {
  const living = state.snails.filter((s) => s.alive && s.team === team);
  const next = living.find((s) => s.id > state.lastPlayed[team]) ?? living[0];
  if (!next) throw new Error(`no living snail on team ${team}`);
  return next;
}

function endTurn(state: MatchState): SimEvent[] {
  state.projectiles = [];
  const events: SimEvent[] = [];
  if (state.turn >= SUDDEN_DEATH_TURN) {
    state.waterY -= WATER_STEP;
    events.push(...stepSnails(state));
  }
  const over = finishIfDecided(state);
  if (over.length > 0) return [...events, ...over];
  const team: Team = activeSnail(state).team === 'player' ? 'bot' : 'player';
  const next = nextSnail(state, team);
  state.lastPlayed[team] = next.id;
  state.activeId = next.id;
  state.turn += 1;
  state.wind = randomWind(state);
  state.timeLeft = TURN_SECONDS;
  state.moveLeft = MOVE_LIMIT;
  state.resolveTime = 0;
  state.phase = 'aiming';
  return [...events, { type: 'turnStart', id: next.id }];
}

export function step(state: MatchState): SimEvent[] {
  if (state.phase === 'over') return [];
  if (state.phase === 'aiming') {
    const snail = activeSnail(state);
    const health = snail.health;
    state.timeLeft = Math.max(0, state.timeLeft - TICK);
    const events = stepSnails(state);
    if (!snail.alive || snail.health < health || state.timeLeft === 0) startResolving(state);
    return events;
  }
  state.resolveTime += TICK;
  const events = [...stepProjectiles(state), ...stepSnails(state)];
  if (atRest(state) || state.resolveTime >= MAX_RESOLVE) events.push(...endTurn(state));
  return events;
}
