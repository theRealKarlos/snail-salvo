import { activeSnail } from '../../src/sim/game';
import { createMatch } from '../../src/sim/match';
import type { MatchState, Team } from '../../src/sim/types';
import { playTurn } from './helpers';

function leader(state: MatchState): Team | 'draw' {
  if (state.winner) return state.winner;
  const total = (team: Team): number =>
    state.snails.filter((s) => s.team === team).reduce((sum, s) => sum + s.health, 0);
  const diff = total('player') - total('bot');
  return diff === 0 ? 'draw' : diff > 0 ? 'player' : 'bot';
}

// Plays one match per seed, hard taking each side in turn, and counts hard's wins.
export function hardWins(seeds: number[]): number {
  return seeds.filter((seed) => {
    const hard: Team = seed % 2 === 0 ? 'player' : 'bot';
    const state = createMatch(seed);
    while (state.phase !== 'over' && state.turn <= 80) {
      playTurn(state, activeSnail(state).team === hard ? 'hard' : 'easy');
    }
    return leader(state) === hard;
  }).length;
}
