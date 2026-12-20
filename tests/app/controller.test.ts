import { describe, expect, it } from 'vitest';
import { createController, type Controller } from '../../src/app/controller';
import { createInput, type InputState } from '../../src/input/input';
import { activeSnail } from '../../src/sim/game';

const ready = (over: Partial<InputState>): InputState => ({ ...createInput(), ...over });

function toBotTurn(controller: Controller): void {
  controller.state.timeLeft = 0.001;
  for (let i = 0; i < 5; i++) controller.tick(createInput());
  expect(activeSnail(controller.state).team).toBe('bot');
}

describe('controller', () => {
  it('fires the player shot towards the pointer', () => {
    const controller = createController(1, 'easy', () => {});
    const s = activeSnail(controller.state);
    const input = ready({ released: true, charge: 0.5, pointer: { x: s.x, y: s.y - 100 } });
    controller.tick(input);
    expect(controller.state.phase).toBe('resolving');
    expect(controller.state.projectiles[0]?.vy).toBeLessThan(0);
    expect(input).toMatchObject({ released: false, charge: 0 });
  });

  it('ignores an accidental click instead of dropping the shot on the shooter', () => {
    const controller = createController(1, 'easy', () => {});
    controller.tick(ready({ released: true, charge: 0.02 }));
    expect(controller.state.phase).toBe('aiming');
    expect(controller.state.projectiles).toHaveLength(0);
  });

  it('fires Shell Shock on a click, as it needs no charge', () => {
    const controller = createController(1, 'easy', () => {});
    controller.tick(ready({ released: true, charge: 0, weapon: 'shellShock' }));
    expect(controller.state.projectiles).toHaveLength(1);
  });

  it('falls back to the Mortar when no Seed Pods are left', () => {
    const controller = createController(1, 'easy', () => {});
    controller.state.pods.player = 0;
    const input = ready({ released: true, charge: 0.5, weapon: 'seedPod' });
    controller.tick(input);
    expect(input.weapon).toBe('mortar');
    expect(controller.state.projectiles[0]?.weapon).toBe('mortar');
  });

  it('ignores player input on the bot turn', () => {
    const controller = createController(1, 'easy', () => {});
    toBotTurn(controller);
    const x = activeSnail(controller.state).x;
    const input = ready({ left: true, hop: true, released: true, charge: 1, charging: true });
    for (let i = 0; i < 10; i++) controller.tick(input);
    expect(activeSnail(controller.state).x).toBe(x);
    expect(controller.state.projectiles).toHaveLength(0);
    expect(input).toMatchObject({ released: false, charging: false, charge: 0 });
  });

  it('lets the bot take its turn and hand back', () => {
    const controller = createController(1, 'hard', () => {});
    toBotTurn(controller);
    let fired = false;
    for (let i = 0; i < 3000 && activeSnail(controller.state).team === 'bot'; i++) {
      controller.frame();
      controller.tick(createInput());
      fired ||= controller.state.projectiles.length > 0;
    }
    expect(fired).toBe(true);
    expect(activeSnail(controller.state).team).toBe('player');
  });
});
