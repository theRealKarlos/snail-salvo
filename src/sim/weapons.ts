import type { WeaponId } from './types';

export interface WeaponSpec {
  name: string;
  speed: number;
  radius: number;
  damage: number;
  knockback: number;
  gravity: boolean;
  wind: boolean;
  fuse: number | null;
  bounce: number;
  reach: number | null;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  mortar: {
    name: 'Mortar',
    speed: 900,
    radius: 40,
    damage: 45,
    knockback: 250,
    gravity: true,
    wind: true,
    fuse: null,
    bounce: 0,
    reach: null,
  },
  grenade: {
    name: 'Grenade',
    speed: 700,
    radius: 45,
    damage: 50,
    knockback: 280,
    gravity: true,
    wind: false,
    fuse: 3,
    bounce: 0.5,
    reach: null,
  },
  shellShock: {
    name: 'Shell Shock',
    speed: 900,
    radius: 30,
    damage: 10,
    knockback: 520,
    gravity: false,
    wind: false,
    fuse: null,
    bounce: 0,
    reach: 90,
  },
};

export const WEAPON_IDS: WeaponId[] = ['mortar', 'grenade', 'shellShock'];
