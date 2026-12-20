import {
  HEALTH,
  MAX_WIND,
  MOVE_LIMIT,
  SEED_PODS,
  SNAIL_RADIUS,
  TEAM_SIZE,
  TURN_SECONDS,
  WATER_START,
  WIDTH,
} from './constants';
import { nextRandom, type RngState } from './rng';
import { generateTerrain, surfaceY, type Terrain } from './terrain';
import type { MatchState, Snail } from './types';

const EDGE = 40;

export function randomWind(rng: RngState): number {
  return (nextRandom(rng) * 2 - 1) * MAX_WIND;
}

// One snail per equal-width slot, so they can never start on top of each other.
function placeSnails(rng: RngState, terrain: Terrain): Snail[] | null {
  const count = TEAM_SIZE * 2;
  const slot = (WIDTH - EDGE * 2) / count;
  const snails: Snail[] = [];
  for (let id = 0; id < count; id++) {
    let placed = false;
    for (let attempt = 0; attempt < 20 && !placed; attempt++) {
      const x = Math.round(EDGE + slot * id + 40 + nextRandom(rng) * (slot - 80));
      const ground = surfaceY(terrain, x);
      if (ground === null || ground > WATER_START - 40) continue;
      const team = id % 2 === 0 ? 'player' : 'bot';
      const y = ground - SNAIL_RADIUS - 1;
      snails.push({ id, team, x, y, vx: 0, vy: 0, health: HEALTH, alive: true, grounded: true });
      placed = true;
    }
    if (!placed) return null;
  }
  return snails;
}

export function createMatch(seed: number): MatchState {
  const rng = { rng: seed >>> 0 };
  let terrain = generateTerrain(rng);
  let snails = placeSnails(rng, terrain);
  while (snails === null) {
    terrain = generateTerrain(rng);
    snails = placeSnails(rng, terrain);
  }
  const wind = randomWind(rng);
  return {
    rng: rng.rng,
    terrain,
    snails,
    projectiles: [],
    activeId: 0,
    phase: 'aiming',
    turn: 1,
    timeLeft: TURN_SECONDS,
    moveLeft: MOVE_LIMIT,
    resolveTime: 0,
    wind,
    waterY: WATER_START,
    winner: null,
    lastPlayed: { player: 0, bot: -1 },
    pods: { player: SEED_PODS, bot: SEED_PODS },
  };
}
