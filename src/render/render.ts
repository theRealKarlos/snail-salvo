import type { AimView } from '../app/controller';
import { HEIGHT, SNAIL_RADIUS, WIDTH } from '../sim/constants';
import { activeSnail } from '../sim/game';
import type { Terrain } from '../sim/terrain';
import type { MatchState, ProjectileKind, SimEvent, Snail, Team } from '../sim/types';

export const TEAM_COLOUR: Record<Team, string> = { player: '#2ec4b6', bot: '#ff7b39' };

const SHOT_LOOK: Record<ProjectileKind, { colour: string; radius: number }> = {
  mortar: { colour: '#222222', radius: 5 },
  grenade: { colour: '#2d6a4f', radius: 5 },
  shellShock: { colour: '#222222', radius: 5 },
  seedPod: { colour: '#80b918', radius: 7 },
  seed: { colour: '#7f4f24', radius: 3 },
};

interface Blast {
  x: number;
  y: number;
  radius: number;
  life: number;
}

export interface Renderer {
  render(state: MatchState, view: AimView): void;
  effects(events: SimEvent[]): void;
}

const hash = (x: number, y: number): number => ((x * 73856093) ^ (y * 19349663)) >>> 0;

function paintTerrain(ctx: CanvasRenderingContext2D, t: Terrain): void {
  const image = ctx.createImageData(t.width, t.height);
  for (let x = 0; x < t.width; x++) {
    let depth = 0;
    for (let y = 0; y < t.height; y++) {
      const i = y * t.width + x;
      if (t.mask[i] !== 1) {
        depth = 0;
        continue;
      }
      depth += 1;
      const speckle = (hash(x >> 2, y >> 2) % 14) - 7;
      const [r, g, b] = depth <= 7 ? [92, 170, 62] : [128, 84, 52];
      image.data.set([r + speckle, g + speckle, b + speckle, 255], i * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
}

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnail(ctx: CanvasRenderingContext2D, s: Snail, facing: number): void {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(facing, 1);
  // Foot and neck.
  ctx.fillStyle = '#e9d8a6';
  ctx.beginPath();
  ctx.roundRect(-13, 4, 26, 7, 4);
  ctx.roundRect(5, -6, 8, 14, 4);
  ctx.fill();
  // Eye stalks.
  ctx.strokeStyle = '#e9d8a6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(8, -5);
  ctx.lineTo(7, -13);
  ctx.moveTo(11, -5);
  ctx.lineTo(15, -12);
  ctx.stroke();
  for (const [x, y] of [
    [7, -13],
    [15, -12],
  ] as const) {
    circle(ctx, x, y, 2.5, '#ffffff');
    circle(ctx, x + 0.8, y, 1.2, '#1b1b1b');
  }
  // Shell with a spiral.
  circle(ctx, -3, -1, SNAIL_RADIUS, TEAM_COLOUR[s.team]);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 4; a += 0.3) {
    const r = 1 + a * 0.6;
    ctx.lineTo(-3 + Math.cos(a) * r, -1 + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.restore();
}

function drawAim(ctx: CanvasRenderingContext2D, s: Snail, view: AimView): void {
  const dx = Math.cos(view.aim);
  const dy = Math.sin(view.aim);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x + dx * 55, s.y + dy * 55, 6, 0, Math.PI * 2);
  ctx.stroke();
  for (let d = 18; d < 46; d += 9) circle(ctx, s.x + dx * d, s.y + dy * d, 1.5, '#ffffff');
  if (view.charge > 0) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(s.x - 22, s.y + 16, 44, 6);
    ctx.fillStyle = `hsl(${60 - view.charge * 60} 90% 55%)`;
    ctx.fillRect(s.x - 21, s.y + 17, 42 * view.charge, 4);
  }
}

export function createRenderer(ctx: CanvasRenderingContext2D): Renderer {
  const land = document.createElement('canvas');
  land.width = WIDTH;
  land.height = HEIGHT;
  const landCtx = land.getContext('2d');
  if (!landCtx) throw new Error('2D canvas is not available');
  let painted: Terrain | null = null;
  let blasts: Blast[] = [];

  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#1d2b53');
  sky.addColorStop(1, '#7ec8e3');

  return {
    effects(events): void {
      for (const e of events) {
        if (e.type === 'explosion') {
          blasts.push({ x: e.x, y: e.y, radius: e.radius, life: 1 });
          painted = null;
        }
      }
    },
    render(state, view): void {
      if (painted !== state.terrain) {
        paintTerrain(landCtx, state.terrain);
        painted = state.terrain;
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.drawImage(land, 0, 0);

      const active = activeSnail(state);
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px system-ui, sans-serif';
      for (const s of state.snails) {
        if (!s.alive) continue;
        const foe = state.snails.find((o) => o.alive && o.team !== s.team);
        const aiming = s === active && state.phase === 'aiming';
        const facing = aiming ? Math.cos(view.aim) : (foe?.x ?? s.x + 1) - s.x;
        drawSnail(ctx, s, facing < 0 ? -1 : 1);
        ctx.fillStyle = TEAM_COLOUR[s.team];
        ctx.strokeStyle = '#101010';
        ctx.lineWidth = 3;
        ctx.strokeText(String(s.health), s.x, s.y - 20);
        ctx.fillText(String(s.health), s.x, s.y - 20);
      }

      if (state.phase === 'aiming' && active.alive) {
        const bob = Math.sin(performance.now() / 200) * 3;
        ctx.fillStyle = '#ffe14d';
        ctx.beginPath();
        ctx.moveTo(active.x - 7, active.y - 46 + bob);
        ctx.lineTo(active.x + 7, active.y - 46 + bob);
        ctx.lineTo(active.x, active.y - 36 + bob);
        ctx.fill();
        drawAim(ctx, active, view);
      }

      for (const p of state.projectiles) {
        const look = SHOT_LOOK[p.weapon];
        circle(ctx, p.x, p.y, look.radius, look.colour);
        circle(ctx, p.x - 1.5, p.y - 1.5, 1.5, '#ffd166');
      }

      for (const b of blasts) {
        ctx.globalAlpha = b.life;
        circle(ctx, b.x, b.y, b.radius * (1.3 - b.life * 0.5), '#ffb703');
        circle(ctx, b.x, b.y, b.radius * 0.5 * b.life, '#ffffff');
        ctx.globalAlpha = 1;
        b.life -= 0.05;
      }
      blasts = blasts.filter((b) => b.life > 0);

      const ripple = performance.now() / 400;
      ctx.fillStyle = 'rgba(30, 110, 190, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT);
      for (let x = 0; x <= WIDTH; x += 16) {
        ctx.lineTo(x, state.waterY + Math.sin(x / 40 + ripple) * 3);
      }
      ctx.lineTo(WIDTH, HEIGHT);
      ctx.fill();
    },
  };
}
