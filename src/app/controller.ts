import { planShot, type BotPlan } from '../bot/bot';
import type { Difficulty } from '../bot/difficulty';
import type { InputState } from '../input/input';
import { TICK } from '../sim/constants';
import { activeSnail, applyCommand, cloneMatch, step } from '../sim/game';
import { createMatch } from '../sim/match';
import type { MatchState, SimEvent, WeaponId } from '../sim/types';
import { WEAPONS } from '../sim/weapons';

const PLAN_BUDGET_MS = 8;
const SHOW_AIM_SECONDS = 0.8;
// Less charge than this (0.15 s) is a stray click, which would drop the shot at the snail's feet.
const MIN_CHARGE = 0.1;

export interface AimView {
  aim: number;
  charge: number;
  weapon: WeaponId;
}

export interface Controller {
  state: MatchState;
  // Once per screen frame: a slice of the bot's thinking.
  frame(): void;
  // Once per simulation tick.
  tick(input: InputState): void;
  view(input: InputState): AimView;
}

interface BotTurn {
  turn: number;
  search: Generator<undefined, BotPlan, void>;
  plan: BotPlan | null;
  walked: number;
  aimed: number;
}

export function createController(
  seed: number,
  difficulty: Difficulty,
  onEvents: (events: SimEvent[]) => void,
): Controller {
  const state = createMatch(seed);
  let bot: BotTurn | null = null;

  const botToPlay = (): boolean => state.phase === 'aiming' && activeSnail(state).team === 'bot';
  const aimAt = (input: InputState): number => {
    const s = activeSnail(state);
    return Math.atan2(input.pointer.y - s.y, input.pointer.x - s.x);
  };

  function botTurn(): BotTurn {
    if (bot?.turn !== state.turn) {
      const search = planShot(cloneMatch(state), difficulty);
      bot = { turn: state.turn, search, plan: null, walked: 0, aimed: 0 };
    }
    return bot;
  }

  function playBot(): void {
    const turn = botTurn();
    const { plan } = turn;
    if (!plan) return;
    if (turn.walked < Math.abs(plan.walk)) {
      applyCommand(state, { type: 'crawl', dir: plan.walk < 0 ? -1 : 1 });
      turn.walked += 1;
    } else if (turn.aimed < SHOW_AIM_SECONDS) {
      turn.aimed += TICK;
    } else {
      applyCommand(state, { type: 'fire', ...plan });
    }
  }

  function playHuman(input: InputState): void {
    if (input.left !== input.right) {
      applyCommand(state, { type: 'crawl', dir: input.left ? -1 : 1 });
    }
    if (input.hop) applyCommand(state, { type: 'hop', dir: input.facing });
    if (input.released) {
      const { weapon, charge } = input;
      if (charge >= MIN_CHARGE || WEAPONS[weapon].reach !== null) {
        applyCommand(state, { type: 'fire', weapon, angle: aimAt(input), power: charge });
      }
      input.charge = 0;
    }
    input.hop = false;
    input.released = false;
  }

  return {
    state,
    frame(): void {
      if (!botToPlay()) return;
      const turn = botTurn();
      const deadline = performance.now() + PLAN_BUDGET_MS;
      while (!turn.plan && performance.now() < deadline) {
        const result = turn.search.next();
        if (result.done) turn.plan = result.value;
      }
    },
    tick(input: InputState): void {
      if (input.weapon === 'seedPod' && state.pods.player === 0) input.weapon = 'mortar';
      if (state.phase === 'aiming' && activeSnail(state).team === 'player') {
        playHuman(input);
      } else {
        // Nothing pressed now may carry into the player's next turn.
        Object.assign(input, { hop: false, released: false, charging: false, charge: 0 });
        if (botToPlay()) playBot();
      }
      const events = step(state);
      if (events.length > 0) onEvents(events);
    },
    view(input: InputState): AimView {
      if (activeSnail(state).team === 'player') {
        return { aim: aimAt(input), charge: input.charge, weapon: input.weapon };
      }
      const plan = bot?.plan;
      return { aim: plan?.angle ?? Math.PI, charge: 0, weapon: plan?.weapon ?? 'mortar' };
    },
  };
}
