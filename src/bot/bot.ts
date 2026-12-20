import { MAX_RESOLVE, SNAIL_RADIUS, TICK } from '../sim/constants';
import { activeSnail, applyCommand, cloneMatch, step } from '../sim/game';
import { spawnProjectile, stepProjectile } from '../sim/projectile';
import { nextRandom } from '../sim/rng';
import type { MatchState, Snail, WeaponId } from '../sim/types';
import { WEAPON_IDS, WEAPONS } from '../sim/weapons';
import { DIFFICULTIES, type Difficulty } from './difficulty';

export interface BotPlan {
  walk: number;
  weapon: WeaponId;
  angle: number;
  power: number;
}

interface Candidate extends BotPlan {
  score: number;
  from: MatchState;
}

const ANGLES = 36;
const POWERS = [0.3, 0.45, 0.6, 0.8, 1];
const RERUN = 20;
const POD_RERUN = 10;
// Seeds scatter, so a small change of aim matters far more than the search grid allows for.
const POD_REFINE = 4;
const ANGLE_NUDGES = [-0.06, -0.03, 0, 0.03, 0.06];
const POWER_NUDGES = [-0.07, -0.035, 0, 0.035, 0.07];
const KILL_BONUS = 60;

const enemiesOf = (state: MatchState, me: Snail): Snail[] =>
  state.snails.filter((s) => s.alive && s.team !== me.team);

// Harm to the other side counts for the bot, harm to its own side counts double against.
const value = (me: Snail, victim: Snail, lost: number, killed: boolean): number =>
  (lost + (killed ? KILL_BONUS : 0)) * (victim.team === me.team ? -2 : 1);

// Mirrors how the plan is carried out for real: one crawl command per tick.
function walked(state: MatchState, walk: number): MatchState | null {
  if (walk === 0) return state;
  const copy = cloneMatch(state);
  const health = activeSnail(copy).health;
  for (let i = 0; i < Math.abs(walk); i++) {
    applyCommand(copy, { type: 'crawl', dir: walk < 0 ? -1 : 1 });
    step(copy);
  }
  for (let i = 0; i < 120 && !activeSnail(copy).grounded; i++) step(copy);
  const snail = activeSnail(copy);
  const safe = copy.phase === 'aiming' && copy.turn === state.turn && snail.health === health;
  return safe && snail.grounded ? copy : null;
}

// Cheap guess from the point of impact alone.
function estimate(state: MatchState, plan: BotPlan): number {
  const me = activeSnail(state);
  const projectile = spawnProjectile(me, plan.weapon, plan.angle, plan.power);
  let result = stepProjectile(state, projectile);
  while (!result.done) result = stepProjectile(state, projectile);
  const hit = result.hit;
  if (!hit) return -1;
  const spec = WEAPONS[plan.weapon];
  const reach = spec.radius + SNAIL_RADIUS;
  let score = 0;
  for (const s of state.snails) {
    const distance = Math.hypot(s.x - hit.x, s.y - hit.y);
    if (!s.alive || distance >= reach) continue;
    const damage = spec.damage * (1 - distance / reach);
    score += value(me, s, damage, damage >= s.health);
  }
  if (score !== 0) return score;
  const nearest = Math.min(
    ...enemiesOf(state, me).map((s) => Math.hypot(s.x - hit.x, s.y - hit.y)),
  );
  return -nearest / 10_000;
}

// Plays the whole shot out on a copy, which catches knockback, falls and drowning.
function outcome(candidate: Candidate): number {
  const copy = cloneMatch(candidate.from);
  const me = activeSnail(candidate.from);
  const { turn } = copy;
  if (!applyCommand(copy, { type: 'fire', ...candidate })) return -Infinity;
  for (let i = 0; i <= MAX_RESOLVE / TICK && copy.turn === turn && copy.phase !== 'over'; i++) {
    step(copy);
  }
  let score = 0;
  for (const before of candidate.from.snails) {
    const after = copy.snails[before.id];
    if (!before.alive || !after) continue;
    score += value(me, before, before.health - after.health, !after.alive);
  }
  return score !== 0 ? score : Math.min(candidate.score, 0);
}

function fallback(state: MatchState): BotPlan {
  const me = activeSnail(state);
  const target = enemiesOf(state, me)[0];
  const right = !target || target.x >= me.x;
  return {
    walk: 0,
    weapon: 'mortar',
    angle: right ? -Math.PI / 4 : (-3 * Math.PI) / 4,
    power: 0.5,
  };
}

// Nearby aims for the most promising Seed Pod shots.
function nudged(shortlist: Candidate[]): Candidate[] {
  const best = shortlist
    .filter((c) => c.weapon === 'seedPod')
    .sort((a, b) => b.score - a.score)
    .slice(0, POD_REFINE);
  return best.flatMap((c) =>
    ANGLE_NUDGES.flatMap((da) =>
      POWER_NUDGES.filter((dp) => da !== 0 || dp !== 0).map((dp) => ({
        ...c,
        angle: c.angle + da,
        power: Math.min(1, Math.max(0, c.power + dp)),
      })),
    ),
  );
}

// Yields after each piece of work so the caller can spread planning over several frames.
export function* planShot(
  state: MatchState,
  difficulty: Difficulty,
): Generator<undefined, BotPlan, void> {
  const settings = DIFFICULTIES[difficulty];
  const candidates: Candidate[] = [];
  const hasPods = state.pods[activeSnail(state).team] > 0;
  const weapons = WEAPON_IDS.filter((id) => id !== 'seedPod' || hasPods);
  for (const walk of settings.walks) {
    const from = walked(state, walk);
    if (!from) continue;
    for (const weapon of weapons) {
      const powers = WEAPONS[weapon].reach === null ? POWERS : [1];
      for (let a = 0; a < ANGLES; a++) {
        for (const power of powers) {
          const plan = { walk, weapon, angle: (a / ANGLES) * Math.PI * 2 - Math.PI, power };
          candidates.push({ ...plan, from, score: estimate(from, plan) });
          yield;
        }
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  // Shell Shock is mostly about where it throws people, so the guess undervalues it.
  const shortRange = candidates.filter((c) => WEAPONS[c.weapon].reach !== null && c.score > 0);
  // The burst says little about where the seeds land, so the best pods are played out too.
  const pods = candidates.filter((c) => c.weapon === 'seedPod').slice(0, POD_RERUN);
  const shortlist = [...new Set([...candidates.slice(0, RERUN), ...shortRange, ...pods])];
  for (const candidate of shortlist) {
    candidate.score = outcome(candidate);
    yield;
  }
  for (const candidate of nudged(shortlist)) {
    candidate.score = outcome(candidate);
    shortlist.push(candidate);
    yield;
  }
  shortlist.sort((a, b) => b.score - a.score);

  const good = shortlist.filter((c) => c.score > 0).slice(0, settings.pickFrom);
  // The bot has its own random numbers, so planning never disturbs the match.
  // Mix in state.rng (read-only) so jitter differs across matches that reach the same turn.
  const rng = { rng: (state.turn * 7919 + state.activeId * 101 + state.rng + 1) >>> 0 };
  const pick = good[Math.floor(nextRandom(rng) * good.length)] ?? shortlist[0];
  if (!pick) return fallback(state);
  const jitter = (size: number): number => (nextRandom(rng) * 2 - 1) * size;
  return {
    walk: pick.walk,
    weapon: pick.weapon,
    angle: pick.angle + jitter(settings.angleError),
    power: Math.min(1, Math.max(0, pick.power + jitter(settings.powerError))),
  };
}
