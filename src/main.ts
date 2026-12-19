import './style.css';
import { createController, type Controller } from './app/controller';
import { ticksFor } from './app/loop';
import { createSound } from './audio/sound';
import type { Difficulty } from './bot/difficulty';
import { createInput, reduceInput, toWorld, type InputEvent } from './input/input';
import { createRenderer } from './render/render';
import { HEIGHT, TICK, WIDTH } from './sim/constants';
import { createUi } from './ui/screens';

const canvas = document.createElement('canvas');
canvas.width = WIDTH;
canvas.height = HEIGHT;
document.body.append(canvas);
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('2D canvas is not available');
const renderer = createRenderer(ctx);
const sound = createSound();

const requested = Number(new URLSearchParams(location.search).get('seed') ?? Number.NaN);
let seed = Number.isFinite(requested) ? requested : Date.now() >>> 0;
let difficulty: Difficulty = 'normal';
let controller: Controller | null = null;
let input = createInput();

const ui = createUi(document.body, {
  onStart: (chosen) => start(chosen),
  onRematch: () => {
    seed += 1;
    start(difficulty);
  },
  onMenu: () => {
    controller = null;
    seed += 1;
    ui.showTitle();
  },
  onMute: () => sound.toggleMute(),
  onWeapon: (weapon) => {
    input = { ...input, weapon };
  },
});

function start(chosen: Difficulty): void {
  difficulty = chosen;
  input = createInput();
  controller = createController(seed, difficulty, (events) => {
    renderer.effects(events);
    for (const e of events) {
      if (e.type === 'explosion' || e.type === 'splash') sound.play(e.type);
      else if (e.type === 'turnStart') sound.play('turn');
      else if (e.type === 'over') {
        sound.play('win');
        ui.showResult(e.winner);
      }
    }
  });
  ui.showPlaying();
  sound.play('turn');
}

const send = (event: InputEvent): void => {
  input = reduceInput(input, event);
};

const pointer = (type: 'pointerdown' | 'pointermove', e: PointerEvent): void =>
  send({ type, ...toWorld(e.clientX, e.clientY, canvas.getBoundingClientRect()) });

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 0) pointer('pointerdown', e);
});
window.addEventListener('pointermove', (e) => pointer('pointermove', e));
// On the window so that letting go outside the canvas still counts.
window.addEventListener('pointerup', () => send({ type: 'pointerup' }));
window.addEventListener('pointercancel', () => send({ type: 'blur' }));
window.addEventListener('blur', () => send({ type: 'blur' }));
window.addEventListener('keydown', (e) => {
  if (e.key === ' ' && document.body.dataset['screen'] === 'playing') e.preventDefault();
  if (!e.repeat) send({ type: 'keydown', key: e.key });
});
window.addEventListener('keyup', (e) => send({ type: 'keyup', key: e.key }));

let last = performance.now();
let carry = 0;

function frame(now: number): void {
  const { ticks, carryMs } = ticksFor(Math.max(0, now - last), carry);
  last = now;
  carry = carryMs;
  if (controller) {
    controller.frame();
    for (let i = 0; i < ticks; i++) {
      send({ type: 'tick', ms: TICK * 1000 });
      const { phase } = controller.state;
      controller.tick(input);
      if (phase === 'aiming' && controller.state.projectiles.length > 0) sound.play('fire');
    }
    renderer.render(controller.state, controller.view(input));
    ui.update(controller.state, input.weapon);
  }
  requestAnimationFrame(frame);
}

ui.showTitle();
requestAnimationFrame(frame);
