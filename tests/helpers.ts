import { SNAIL_RADIUS } from '../src/sim/constants';
import { createMatch } from '../src/sim/match';
import { createTerrain, fillRect } from '../src/sim/terrain';
import type { MatchState, SimEvent, Snail } from '../src/sim/types';

export const GROUND = 500;
export const REST_Y = GROUND - SNAIL_RADIUS - 1;

export function flatMatch(): MatchState {
  const state = createMatch(1);
  state.terrain = createTerrain(1280, 720);
  fillRect(state.terrain, 0, GROUND, 1280, 220);
  state.snails.forEach((s, i) => Object.assign(s, { x: 100 + i * 200, y: REST_Y }));
  state.wind = 0;
  return state;
}

export function snail(state: MatchState, id: number): Snail {
  const found = state.snails[id];
  if (!found) throw new Error(`no snail ${id}`);
  return found;
}

export function run(
  state: MatchState,
  ticks: number,
  stepFn: (state: MatchState) => SimEvent[],
): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...stepFn(state));
  return events;
}
