# Snail Salvo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser artillery game in which one player's three snails fight a built-in bot's three.

**Architecture:** A pure, deterministic simulation (`src/sim`) that both the player and the bot drive with the same commands. The bot (`src/bot`) searches shots against that simulation. The browser layer only reads state, draws it, plays sounds and turns input into commands.

**Tech Stack:** TypeScript 7.1.2 (strict), Vite 8.4.4, Vitest 5.1.2, Playwright 1.66.1, Canvas 2D, Web Audio. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-snail-salvo-design.md`

## Global Constraints

- Node.js 26.15.1, npm 11.21.3. Dev dependencies pinned exactly (`npm install -E`): `typescript@7.1.2 vite@8.4.4 vitest@5.1.2 @vitest/coverage-v8@5.1.2 @playwright/test@1.66.1 oxlint@1.98.0 oxlint-tsgolint@7.1.2000 prettier@3.10.3 husky@9.1.7 lint-staged@17.7.0`. `npm audit` must report no high or critical findings.
- `src/sim` and `src/bot` use no DOM, no `Date`, no `Math.random`.
- No `any`. Explicit return types. `interface` for object shapes.
- British English. No emojis. No em-dashes. `//` comments.
- Original names, art and sound only. No asset files.
- World 1280 x 720. Teams of 3, health 100, turn 30 s, sudden death after 20 turns per team.
- Never skip pre-commit hooks. After the first commit run `npx gitnexus analyze`, and run `detect_changes()` before later commits.
- Every commit message ends with:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_01GrLvvWtmWCPnRAKWbCLJ6z`

## Review Focus

- Clicks and keys during the bot's turn or while shots resolve: ignored (Task 5).
- A hidden or stalled tab returning after minutes: no timer jump and no projectile passing through ground (Tasks 4 and 7).
- A resized or letterboxed window: the aim still follows the mouse (Task 7).
- A shot fired off the side or straight up, or a snail that never settles: the turn still ends (Tasks 4 and 5).
- Window losing focus or the mouse released outside the canvas: no stuck crawl key, no stuck power charge (Task 7).

## Shared conventions

Screen coordinates (y grows downwards). Angles in radians, `0` is right, `-Math.PI / 2` is up. Power is `0..1`. The simulation advances in ticks of `TICK = 1 / 60` s.

---

### Task 1: Project scaffold, tooling and random numbers

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.oxlintrc.json`, `.prettierrc.json`, `.prettierignore` (excludes `docs/`), `.gitignore`, `.nvmrc`, `.husky/pre-commit`, `index.html`, `src/main.ts`, `src/sim/rng.ts`
- Test: `tests/sim/rng.test.ts`

**Interfaces:**
- Produces: `interface RngState { rng: number }`, `nextRandom(state: RngState): number` (in `[0, 1)`, mulberry32, advances `state.rng`).
- Produces npm scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `lint` (`oxlint --type-aware --deny-warnings`), `format:check`, `check` (typecheck, lint, format:check, test), `e2e`.

- [ ] **Step 1:** `git init -b main`, commit `docs/` as `docs: add design and plan`, then `git switch -c feat/snail-salvo`.
- [ ] **Step 2:** Write the config files and install the pinned dev dependencies. `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noEmit`, `target` ES2024, `module` ESNext, `moduleResolution` bundler, include `src` and `tests`. `engines.node` is `>=26.15.1`. lint-staged runs `oxlint --type-aware` and `prettier --write` on staged files; the hook runs `npx lint-staged && npm run typecheck && npm test`.
- [ ] **Step 3: Write the failing test**

```ts
it('is repeatable and in range', () => {
  const a = { rng: 42 };
  const b = { rng: 42 };
  const first = Array.from({ length: 100 }, () => nextRandom(a));
  expect(Array.from({ length: 100 }, () => nextRandom(b))).toEqual(first);
  expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
  expect(new Set(first).size).toBeGreaterThan(95);
});
```

- [ ] **Step 4:** Run `npm test`. Expected: FAIL, `rng` module not found.
- [ ] **Step 5:** Implement `nextRandom` in `src/sim/rng.ts`.
- [ ] **Step 6:** Run `npm run check`, `npm run build` and `npm audit`. Expected: all pass, 0 vulnerabilities.
- [ ] **Step 7:** Commit `chore: scaffold project and tooling`.

### Task 2: Terrain

**Files:**
- Create: `src/sim/terrain.ts`
- Test: `tests/sim/terrain.test.ts`

**Interfaces:**
- Consumes: `RngState`, `nextRandom`.
- Produces: `interface Terrain { width: number; height: number; mask: Uint8Array }`; `createTerrain(width: number, height: number): Terrain` (empty); `generateTerrain(rng: RngState): Terrain` (1280 x 720); `isSolid(t: Terrain, x: number, y: number): boolean` (false outside the map); `fillRect(t: Terrain, x: number, y: number, w: number, h: number): void`; `carveCircle(t: Terrain, x: number, y: number, radius: number): void`; `surfaceY(t: Terrain, x: number): number | null` (first solid y from the top).

- [ ] **Step 1: Write the failing tests**

```ts
it('generates the same land from the same seed', () => {
  expect(generateTerrain({ rng: 7 }).mask).toEqual(generateTerrain({ rng: 7 }).mask);
});
it('leaves sky at the top and land in most columns', () => {
  const t = generateTerrain({ rng: 7 });
  const ys = Array.from({ length: t.width }, (_, x) => surfaceY(t, x));
  expect(ys.every((y) => y === null || y >= 150)).toBe(true);
  expect(ys.filter((y) => y !== null && y < 680).length).toBeGreaterThan(t.width * 0.6);
});
it('carves a hole and tolerates circles past the edge', () => {
  const t = createTerrain(100, 100);
  fillRect(t, 0, 0, 100, 100);
  carveCircle(t, 0, 0, 20);
  expect(isSolid(t, 5, 5)).toBe(false);
  expect(isSolid(t, 30, 30)).toBe(true);
  expect(isSolid(t, -1, 50)).toBe(false);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement. Generation: a height line made from a few seeded sine waves, clamped to y 220 to 640, filled down to the bottom.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add destructible terrain`.

### Task 3: Match state and snail movement

**Files:**
- Create: `src/sim/types.ts`, `src/sim/constants.ts`, `src/sim/match.ts`, `src/sim/snail.ts`, `tests/helpers.ts`
- Test: `tests/sim/snail.test.ts`

**Interfaces:**
- Consumes: Task 2 terrain functions.
- Produces in `types.ts`:

```ts
export type Team = 'player' | 'bot';
export type WeaponId = 'mortar' | 'grenade' | 'shellShock';
export type Phase = 'aiming' | 'resolving' | 'over';
export interface Snail { id: number; team: Team; x: number; y: number; vx: number; vy: number; health: number; alive: boolean; grounded: boolean }
export interface Projectile { weapon: WeaponId; x: number; y: number; vx: number; vy: number; age: number; ownerId: number }
export interface MatchState extends RngState {
  terrain: Terrain; snails: Snail[]; projectiles: Projectile[];
  activeId: number; phase: Phase; turn: number; timeLeft: number; moveLeft: number;
  resolveTime: number; wind: number; waterY: number; winner: Team | 'draw' | null;
  lastPlayed: Record<Team, number>;
}
export type SimEvent =
  | { type: 'explosion'; x: number; y: number; radius: number }
  | { type: 'splash'; x: number } | { type: 'death'; id: number }
  | { type: 'turnStart'; id: number } | { type: 'over'; winner: Team | 'draw' };
```

- `constants.ts`: `TICK = 1/60`, `WIDTH = 1280`, `HEIGHT = 720`, `GRAVITY = 500`, `SNAIL_RADIUS = 10`, `HEALTH = 100`, `TEAM_SIZE = 3`, `TURN_SECONDS = 30`, `MOVE_LIMIT = 120`, `WATER_START = 680`, `WATER_STEP = 12`, `SUDDEN_DEATH_TURN = 40`, `MAX_WIND = 120`, `MAX_RESOLVE = 20`, `SAFE_FALL_SPEED = 320`.
- `match.ts`: `createMatch(seed: number): MatchState` (snail 0, team `player`, active; ids alternate teams from left to right; spawns at least 80 px apart, regenerating terrain if that is impossible).
- `snail.ts`: `stepSnail(state: MatchState, snail: Snail): SimEvent[]`; `crawl(state: MatchState, snail: Snail, dir: -1 | 1): boolean` (1 px per tick, climbs steps up to 4 px, spends `moveLeft`); `hop(state: MatchState, snail: Snail, dir: -1 | 1): boolean` (grounded only, costs 30 of `moveLeft`); `damageSnail(snail: Snail, amount: number): SimEvent[]`.
- `tests/helpers.ts`: `flatMatch(): MatchState`, built from `createMatch(1)` with an empty 1280 x 720 terrain, `fillRect(0, 500, 1280, 220)`, snails at x 100, 300, 500, 700, 900, 1100 resting on the ground, wind 0. `run(state: MatchState, ticks: number, stepFn): SimEvent[]` collects events.

- [ ] **Step 1: Write the failing tests** (each uses `flatMatch()` and ticks `stepSnail`)

```ts
it('spawns six grounded, separated snails on any seed', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { snails, terrain } = createMatch(seed);
    expect(snails).toHaveLength(6);
    for (const a of snails) {
      expect(isSolid(terrain, a.x, a.y + SNAIL_RADIUS + 1)).toBe(true);
      for (const b of snails) if (a !== b) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(80);
    }
  }
});
it('takes no damage from a short drop and some from a long one', () => { /* drop from y 470: health 100; from y 100: health < 100 and grounded after 120 ticks */ });
it('drowns below the water line', () => { /* carve the ground under a snail; after 200 ticks alive false, events include splash and death */ });
it('dies when it leaves the side of the map', () => { /* x = -20: one tick, alive false */ });
it('crawls within its allowance and not up a wall', () => { /* 200 crawl calls move exactly MOVE_LIMIT px; against fillRect wall 40 px tall, x stops short of the wall */ });
```

Write the four commented tests in full with those values.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement the signatures above. Fall damage is `(impactSpeed - SAFE_FALL_SPEED) / 10`, rounded, when positive.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add match state and snail movement`.

### Task 4: Weapons, projectiles and explosions

**Files:**
- Create: `src/sim/weapons.ts`, `src/sim/projectile.ts`, `src/sim/explosion.ts`
- Test: `tests/sim/weapons.test.ts`

**Interfaces:**
- Consumes: Task 3 types, `damageSnail`, `carveCircle`.
- Produces: `WEAPONS: Record<WeaponId, WeaponSpec>` with `interface WeaponSpec { name: string; speed: number; radius: number; damage: number; knockback: number; gravity: boolean; wind: boolean; fuse: number | null; bounce: number; reach: number | null }`.

| id | name | speed | radius | damage | knockback | gravity | wind | fuse | bounce | reach |
|---|---|---|---|---|---|---|---|---|---|---|
| mortar | Mortar | 900 | 40 | 45 | 250 | true | true | null | 0 | null |
| grenade | Grenade | 700 | 45 | 50 | 280 | true | false | 3 | 0.5 | null |
| shellShock | Shell Shock | 900 | 30 | 10 | 520 | false | false | null | 0 | 90 |

- `projectile.ts`: `spawnProjectile(owner: Snail, weapon: WeaponId, angle: number, power: number): Projectile` (starts just outside the owner; Shell Shock ignores power); `stepProjectile(state: MatchState, p: Projectile): { done: boolean; hit: { x: number; y: number } | null }`. Moves in substeps of at most 3 px so nothing is skipped. Read-only on `state`, so the bot can use it for prediction. `done` without `hit` when it leaves the sides or reaches the water.
- `explosion.ts`: `explode(state: MatchState, x: number, y: number, weapon: WeaponId): SimEvent[]` (carves, damages by `damage * (1 - d / (radius + SNAIL_RADIUS))`, adds knockback away from the centre with an upward bias).

- [ ] **Step 1: Write the failing tests**

```ts
it('mortar drifts with the wind and the grenade does not', () => { /* same shot with wind 0 and 120: mortar hit.x differs, grenade x after 60 ticks is identical */ });
it('grenade bounces and explodes at 3 s', () => { /* lob at angle -1.2 power 0.4: done with hit at age within one tick of 3 */ });
it('does not pass through a 4 px wall at full power', () => { /* fillRect(600, 0, 4, 500); fire from snail at x 500, angle 0: hit.x <= 604 */ });
it('ends cleanly off the side and returns when fired straight up', () => { /* angle PI from x 100 at power 1, y high: done, hit null; angle -PI/2: done within MAX_RESOLVE seconds */ });
it('Shell Shock stops at its reach and ignores power', () => { /* power 0.1 and 1 give the same hit, 90 px from the owner within 4 px */ });
it('damage falls off with distance and knocks snails away', () => { /* explode at a snail centre: health 55; 30 px away: between 56 and 99, vx points away; 200 px away: 100 */ });
```

Write these in full.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Bounce reflects velocity about a normal estimated from solid pixels around the contact point, scaled by `bounce`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add weapons and explosions`.

### Task 5: Turn rules

**Files:**
- Create: `src/sim/game.ts`
- Test: `tests/sim/game.test.ts`

**Interfaces:**
- Consumes: everything in `src/sim`.
- Produces:

```ts
export type Command =
  | { type: 'crawl'; dir: -1 | 1 }
  | { type: 'hop'; dir: -1 | 1 }
  | { type: 'fire'; weapon: WeaponId; angle: number; power: number };
export function applyCommand(state: MatchState, command: Command): boolean; // false if rejected
export function step(state: MatchState): SimEvent[]; // one tick
export function activeSnail(state: MatchState): Snail;
export function cloneMatch(state: MatchState): MatchState; // deep copy, including the terrain mask
```

Commands are accepted only in `aiming` with a living, grounded active snail. `fire` rejects non-finite angle or power and clamps power to `0..1`. `step` moves to `resolving` on fire, timeout or harm to the active snail, and starts the next turn once there are no projectiles and every living snail is at rest, or after `MAX_RESOLVE` seconds. A new turn alternates teams, takes that team's next living snail after `lastPlayed`, draws wind in `-MAX_WIND..MAX_WIND` and resets `timeLeft` and `moveLeft`. When `turn >= SUDDEN_DEATH_TURN`, `waterY` falls by `WATER_STEP` (the water rises) at each turn end.

- [ ] **Step 1: Write the failing tests**

```ts
it('alternates teams and rotates through living snails', () => { /* six timeouts: activeId sequence 0,1,2,3,4,5 then 0; with snail 2 dead it is skipped */ });
it('rejects commands while resolving and rejects a second shot', () => { /* fire true, then fire and crawl both false, projectiles length 1 */ });
it('rejects NaN aim and clamps power', () => { /* angle NaN -> false; power 5 -> same velocity as power 1 */ });
it('ends the turn when the active snail hurts itself', () => { /* hop into water: phase resolving, then next team */ });
it('raises the water only from sudden death', () => { /* turn 39 end: WATER_START; turn 40 end: WATER_START - 12 */ });
it('declares a winner or a draw', () => { /* all bot snails dead: winner player, over event once; everyone dead: draw */ });
it('always finishes resolving', () => { /* a snail given vy -0.01 oscillation via repeated reassignment each tick: next turn within MAX_RESOLVE * 60 + 1 ticks */ });
it('plays identically from the same seed and commands', () => { /* two matches, same fire command, 600 ticks: toEqual */ });
```

Write these in full.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the signatures above.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: add turn rules`.

### Task 6: The bot

**Files:**
- Create: `src/bot/bot.ts`, `src/bot/difficulty.ts`
- Test: `tests/bot/bot.test.ts`

**Interfaces:**
- Consumes: `applyCommand`, `step`, `cloneMatch`, `activeSnail`, `spawnProjectile`, `stepProjectile`.
- Produces: `type Difficulty = 'easy' | 'normal' | 'hard'`; `interface BotPlan { walk: number; weapon: WeaponId; angle: number; power: number }` (`walk` is signed pixels to crawl first); `planShot(state: MatchState, difficulty: Difficulty): Generator<undefined, BotPlan, void>` (yields after each candidate so the caller can spread work over frames; never changes `state`).
- `difficulty.ts`: `DIFFICULTIES: Record<Difficulty, { angleError: number; powerError: number; pickFrom: number; walks: number[] }>` with easy `0.14, 0.12, 8, [0]`, normal `0.05, 0.05, 3, [0]`, hard `0.008, 0.008, 1, [0, -60, 60]`.

Search: for each walk, weapon, 36 angles and 5 powers, predict the impact with `stepProjectile` and estimate damage by distance. Re-run the best 20 fully on `cloneMatch` (catches knockback, falls and drowning). Score = damage to the other team + 60 per kill, minus twice the same for its own team; with no damaging shot, prefer the impact nearest an enemy. Error is drawn from a generator seeded from `state.turn` and the snail id, not from `state.rng`.

- [ ] **Step 1: Write the failing tests**

```ts
const finish = (g: Generator<undefined, BotPlan, void>): BotPlan => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

it('hits an enemy on open ground on hard', () => { /* flatMatch, apply the plan to the real state, run until the next turn: player team total health < 300, bot team 300 */ });
it('does not modify the match it plans for', () => { /* cloneMatch before, toEqual after finish */ });
it('returns a finite plan when nothing can be hit', () => { /* wall of terrain around the active snail: angle and power finite */ });
it('plans within 2 seconds', () => { /* performance.now around finish on createMatch(3), hard */ });
it('hard clearly beats easy', () => { /* headless matches on seeds 1..10, alternating which team is hard, cap 80 turns: hard wins >= 7 */ });
```

Write these in full.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Walks are tried on a clone by issuing `crawl` commands.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. If "hard clearly beats easy" fails, tune `difficulty.ts`, not the test.
- [ ] **Step 5:** Commit `feat: add bot opponent`.

### Task 7: Browser game

**Files:**
- Create: `src/app/loop.ts`, `src/app/controller.ts`, `src/input/input.ts`, `src/render/render.ts`, `src/ui/screens.ts`, `src/style.css`
- Modify: `index.html`, `src/main.ts`
- Test: `tests/app/loop.test.ts`, `tests/input/input.test.ts`

**Interfaces:**
- Consumes: `createMatch`, `applyCommand`, `step`, `planShot`.
- Produces:
  - `loop.ts`: `ticksFor(elapsedMs: number, carryMs: number): { ticks: number; carryMs: number }`, at most 5 ticks per frame, excess dropped.
  - `input.ts`: `toWorld(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): { x: number; y: number }` (accounts for letterboxing to 16:9); `createInput(): InputState` and `reduceInput(state: InputState, event: InputEvent): InputState` for keys, pointer down and up, and `blur`, where `interface InputState { left: boolean; right: boolean; facing: -1 | 1; hop: boolean; pointer: { x: number; y: number }; charging: boolean; charge: number; released: boolean; weapon: WeaponId }` (`hop` and `released` are one-shot flags the controller clears; hop goes the way of `facing`). A full charge takes 1.5 s.
  - `controller.ts`: `createController(seed: number, difficulty: Difficulty, onEvents: (e: SimEvent[]) => void): { state: MatchState; tick(input: InputState): void }`. Issues commands for the player or the bot, never both. The bot gets at most 8 ms of planning per frame, then shows its aim for 0.8 s before firing.
  - `render.ts`: `render(ctx: CanvasRenderingContext2D, state: MatchState, view: { aim: number; charge: number; weapon: WeaponId }): void`.
  - `screens.ts`: title (easy, normal, hard), heads-up display (turn, timer, wind, weapon, power, health), result with rematch. Sets `document.body.dataset.screen` (`title`, `playing`, `over`), `dataset.team` and `dataset.phase`.
  - `main.ts` reads an optional `?seed=` for repeatable matches.

- [ ] **Step 1: Write the failing tests**

```ts
it('drops time from a stalled tab', () => {
  expect(ticksFor(600_000, 0).ticks).toBe(5);
  expect(ticksFor(600_000, 0).carryMs).toBeLessThan(1000 / 60);
});
it('maps the pointer in a letterboxed canvas', () => {
  const rect = { left: 0, top: 0, width: 1280, height: 900 };
  expect(toWorld(640, 450, rect)).toEqual({ x: 640, y: 360 });
  expect(toWorld(0, 90, rect)).toEqual({ x: 0, y: 0 });
});
it('releases held keys and cancels the charge on blur', () => { /* after keydown left + pointerdown + blur: left false, charging false, charge 0, and no fire command from the controller */ });
it('ignores player input on the bot turn', () => { /* controller advanced to a bot turn, input with left true: the snail does not move before the bot's own walk and no extra projectile appears */ });
```

Write these in full.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Listen for `pointerup` on `window`, not the canvas. Draw terrain to an offscreen canvas and repaint it only after an explosion or a new match.
- [ ] **Step 4:** Run `npm run check && npm run build`. Expected: PASS.
- [ ] **Step 5:** Run `npm run dev`, play a full match in the browser, and fix what feels wrong (aim, speed, readability).
- [ ] **Step 6:** Commit `feat: add playable browser game`.

### Task 8: Sound, browser smoke test and README

**Files:**
- Create: `src/audio/sound.ts`, `playwright.config.ts`, `e2e/smoke.spec.ts`, `README.md`
- Modify: `src/main.ts`, `src/ui/screens.ts`

**Interfaces:**
- Consumes: `SimEvent`, the `data-*` attributes from Task 7.
- Produces: `createSound(): { play(name: 'fire' | 'explosion' | 'splash' | 'turn' | 'win'): void; toggleMute(): boolean }`. The audio context is created on the first click; if Web Audio is unavailable every call does nothing.

- [ ] **Step 1: Write the smoke test**

```ts
test('a shot is followed by the bot reply', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'Normal' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-team', 'player');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(page.locator('body')).toHaveAttribute('data-team', 'bot', { timeout: 25_000 });
  await expect(page.locator('body')).toHaveAttribute('data-team', 'player', { timeout: 25_000 });
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2:** `npx playwright install chromium`, then `npm run e2e`. Fix until it passes.
- [ ] **Step 3:** Implement `createSound` with oscillators and noise bursts, and add the mute button.
- [ ] **Step 4:** Write `README.md` (how to run, controls, rules), then run the `humanizer` skill over it.
- [ ] **Step 5:** Run `npm run check`, `npm run build`, `npm run e2e`, `npm audit`. Expected: all pass, no high or critical findings.
- [ ] **Step 6:** Play one match on each difficulty with sound on.
- [ ] **Step 7:** Commit `feat: add sound, smoke test and readme`.
