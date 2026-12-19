import { HEIGHT, WIDTH } from '../sim/constants';
import type { WeaponId } from '../sim/types';
import { WEAPON_IDS } from '../sim/weapons';

const CHARGE_MS = 1500;

export interface InputState {
  left: boolean;
  right: boolean;
  facing: -1 | 1;
  hop: boolean;
  pointer: { x: number; y: number };
  charging: boolean;
  charge: number;
  released: boolean;
  weapon: WeaponId;
}

export type InputEvent =
  | { type: 'keydown' | 'keyup'; key: string }
  | { type: 'pointerdown' | 'pointermove'; x: number; y: number }
  | { type: 'pointerup' | 'blur' }
  | { type: 'tick'; ms: number };

export function createInput(): InputState {
  return {
    left: false,
    right: false,
    facing: 1,
    hop: false,
    pointer: { x: WIDTH / 2, y: 0 },
    charging: false,
    charge: 0,
    released: false,
    weapon: 'mortar',
  };
}

function key(state: InputState, name: string, down: boolean): InputState {
  const k = name.toLowerCase();
  if (k === 'a' || k === 'arrowleft') {
    return { ...state, left: down, facing: down ? -1 : state.facing };
  }
  if (k === 'd' || k === 'arrowright') {
    return { ...state, right: down, facing: down ? 1 : state.facing };
  }
  if (!down) return state;
  if (k === ' ') return { ...state, hop: true };
  const weapon = WEAPON_IDS[Number(k) - 1];
  return weapon ? { ...state, weapon } : state;
}

export function reduceInput(state: InputState, event: InputEvent): InputState {
  switch (event.type) {
    case 'keydown':
    case 'keyup':
      return key(state, event.key, event.type === 'keydown');
    case 'pointerdown':
      return { ...state, pointer: { x: event.x, y: event.y }, charging: true, charge: 0 };
    case 'pointermove':
      return { ...state, pointer: { x: event.x, y: event.y } };
    case 'pointerup':
      return state.charging ? { ...state, charging: false, released: true } : state;
    case 'blur':
      return { ...state, left: false, right: false, hop: false, charging: false, charge: 0 };
    default:
      return state.charging
        ? { ...state, charge: Math.min(1, state.charge + event.ms / CHARGE_MS) }
        : state;
  }
}

// The canvas keeps 16:9 inside its box, so allow for the bars around it.
export function toWorld(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  const scale = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
  return {
    x: (clientX - rect.left - (rect.width - WIDTH * scale) / 2) / scale,
    y: (clientY - rect.top - (rect.height - HEIGHT * scale) / 2) / scale,
  };
}
