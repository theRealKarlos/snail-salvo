import type { Difficulty } from '../bot/difficulty';
import { MAX_WIND, SUDDEN_DEATH_TURN } from '../sim/constants';
import { activeSnail } from '../sim/game';
import type { MatchState, Team, WeaponId } from '../sim/types';
import { WEAPON_IDS, WEAPONS } from '../sim/weapons';

export interface UiHandlers {
  onStart(difficulty: Difficulty): void;
  onRematch(): void;
  onMenu(): void;
  onWeapon(weapon: WeaponId): void;
  onMute(): boolean;
}

export interface Ui {
  showTitle(): void;
  showPlaying(): void;
  showResult(winner: Team | 'draw'): void;
  update(state: MatchState, weapon: WeaponId): void;
}

const RESULT: Record<Team | 'draw', string> = {
  player: 'You win!',
  bot: 'The bot wins',
  draw: 'A draw: nobody is left',
};

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', 'button', label);
  node.type = 'button';
  node.addEventListener('click', () => {
    // Otherwise Space, which hops, would press the button again.
    node.blur();
    onClick();
  });
  return node;
}

export function createUi(root: HTMLElement, handlers: UiHandlers): Ui {
  const title = element('div', 'panel');
  title.append(
    element('h1', '', 'Snail Salvo'),
    element('p', '', 'Your three snails against the bot. Pick a difficulty.'),
    button('Easy', () => handlers.onStart('easy')),
    button('Normal', () => handlers.onStart('normal')),
    button('Hard', () => handlers.onStart('hard')),
    element(
      'p',
      'help',
      'A / D or arrows: crawl. Space: hop. 1 to 4: weapon. Mouse: aim. Hold to charge, release to fire.',
    ),
  );

  const heading = element('h2', '');
  const result = element('div', 'panel');
  result.append(
    heading,
    button('Rematch', () => handlers.onRematch()),
    button('Change difficulty', () => handlers.onMenu()),
  );

  const turn = element('span', 'turn');
  const timer = element('span', 'timer');
  const wind = element('span', 'wind');
  const note = element('span', 'note');
  const top = element('div', 'bar top');
  top.append(turn, timer, wind, note);

  const weapons = WEAPON_IDS.map((id, i) =>
    button(`${i + 1}. ${WEAPONS[id].name}`, () => handlers.onWeapon(id)),
  );
  const bottom = element('div', 'bar bottom');
  const mute = button('Sound on', () => {
    mute.textContent = handlers.onMute() ? 'Sound off' : 'Sound on';
  });
  bottom.append(...weapons, mute);

  root.append(title, top, bottom, result);

  const show = (screen: 'title' | 'playing' | 'over'): void => {
    document.body.dataset['screen'] = screen;
    title.hidden = screen !== 'title';
    top.hidden = bottom.hidden = screen === 'title';
    result.hidden = screen !== 'over';
  };

  return {
    showTitle: () => show('title'),
    showPlaying: () => show('playing'),
    showResult(winner): void {
      heading.textContent = RESULT[winner];
      show('over');
    },
    update(state, weapon): void {
      const team = activeSnail(state).team;
      document.body.dataset['team'] = team;
      document.body.dataset['phase'] = state.phase;
      turn.textContent = team === 'player' ? 'Your turn' : "Bot's turn";
      turn.dataset['team'] = team;
      timer.textContent = `${Math.ceil(state.timeLeft)} s`;
      const strength = Math.round((Math.abs(state.wind) / MAX_WIND) * 5);
      const arrows = (state.wind < 0 ? '<' : '>').repeat(strength);
      wind.textContent = `Wind ${arrows || 'calm'}`;
      note.textContent = state.turn >= SUDDEN_DEATH_TURN ? 'Sudden death: the water rises' : '';
      weapons.forEach((node, i) => {
        const id = WEAPON_IDS[i];
        node.classList.toggle('selected', id === weapon);
        if (id !== 'seedPod') return;
        node.textContent = `${i + 1}. ${WEAPONS[id].name} (${state.pods.player})`;
        node.disabled = state.pods.player === 0;
      });
    },
  };
}
