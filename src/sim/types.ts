import type { RngState } from './rng';
import type { Terrain } from './terrain';

export type Team = 'player' | 'bot';
export type WeaponId = 'mortar' | 'grenade' | 'shellShock';
export type Phase = 'aiming' | 'resolving' | 'over';

export interface Snail {
  id: number;
  team: Team;
  x: number;
  y: number;
  vx: number;
  vy: number;
  health: number;
  alive: boolean;
  grounded: boolean;
}

export interface Projectile {
  weapon: WeaponId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  ownerId: number;
}

export interface MatchState extends RngState {
  terrain: Terrain;
  snails: Snail[];
  projectiles: Projectile[];
  activeId: number;
  phase: Phase;
  turn: number;
  timeLeft: number;
  moveLeft: number;
  resolveTime: number;
  wind: number;
  waterY: number;
  winner: Team | 'draw' | null;
  lastPlayed: Record<Team, number>;
}

export type SimEvent =
  | { type: 'explosion'; x: number; y: number; radius: number }
  | { type: 'splash'; x: number }
  | { type: 'death'; id: number }
  | { type: 'turnStart'; id: number }
  | { type: 'over'; winner: Team | 'draw' };
