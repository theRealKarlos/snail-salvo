import { describe, expect, it } from 'vitest';
import { createInput, reduceInput, toWorld, type InputEvent } from '../../src/input/input';

const after = (...events: InputEvent[]): ReturnType<typeof createInput> =>
  events.reduce(reduceInput, createInput());

describe('input', () => {
  it('maps the pointer in a letterboxed canvas', () => {
    const rect = { left: 0, top: 0, width: 1280, height: 900 };
    expect(toWorld(640, 450, rect)).toEqual({ x: 640, y: 360 });
    expect(toWorld(0, 90, rect)).toEqual({ x: 0, y: 0 });
  });

  it('charges to full in 1.5 s and fires on release', () => {
    const half = after({ type: 'pointerdown', x: 5, y: 6 }, { type: 'tick', ms: 750 });
    expect(half.charge).toBeCloseTo(0.5);
    const done = reduceInput(reduceInput(half, { type: 'tick', ms: 5000 }), { type: 'pointerup' });
    expect(done).toMatchObject({ charge: 1, charging: false, released: true });
  });

  it('does not fire on a release that never charged', () => {
    expect(after({ type: 'pointerup' }).released).toBe(false);
  });

  it('releases held keys and cancels the charge on blur', () => {
    const state = after(
      { type: 'keydown', key: 'ArrowLeft' },
      { type: 'pointerdown', x: 0, y: 0 },
      { type: 'tick', ms: 500 },
      { type: 'blur' },
      { type: 'pointerup' },
    );
    expect(state).toMatchObject({ left: false, charging: false, charge: 0, released: false });
  });

  it('tracks facing, hop and weapon keys', () => {
    const state = after(
      { type: 'keydown', key: 'a' },
      { type: 'keydown', key: ' ' },
      { type: 'keydown', key: '3' },
    );
    expect(state).toMatchObject({ facing: -1, hop: true, weapon: 'shellShock' });
    expect(after({ type: 'keydown', key: '4' }).weapon).toBe('seedPod');
  });
});
