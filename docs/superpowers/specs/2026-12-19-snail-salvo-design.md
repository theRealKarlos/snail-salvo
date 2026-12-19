# Snail Salvo: design

Date: 19 December 2026. Status: awaiting approval. "Snail Salvo" is a working name.

## Intent

A turn-based artillery game for the browser, played by one person against a built-in bot. It is an original game in the genre of *Scorched Earth* and Team17's *Worms*, with its own name, characters, art, levels and sound.

The bot is ordinary game code. No AI service is called, so it replies at once and the game works offline.

## Goals

- A complete match from start to win, lose or draw, with a rematch button.
- Aiming that feels fair: the same inputs in the same conditions always give the same shot.
- A bot that is beatable on easy and a real opponent on hard.
- The latest tool releases, with no known high or critical vulnerabilities.

## Not in this version

Online play, two human players, ropes, jetpacks, touch screens, saved games and public hosting.

Anti-goals: nothing copied from another game, and no bot that wins by cheating (perfect knowledge of future random events, or extra health and damage).

## Rules

| Item | Rule |
|---|---|
| Teams | 3 snails each, 100 health per snail |
| Turn order | Teams alternate; each team rotates through its living snails |
| First turn | The player |
| Turn | 30 seconds to move, choose a weapon, aim and fire. One shot ends the turn, with no retreat time afterwards. Running out of time skips it |
| Movement | Crawl left or right up slopes that are not too steep, and hop. Movement is limited per turn |
| Turn end | The next turn starts once every snail and projectile has come to rest |
| Damage | Falls off with distance from a blast. Friendly fire and self-damage count |
| Knockback | Blasts throw snails. Long falls cause damage |
| Death | Health reaches 0, or the snail touches water or leaves the side of the map |
| Self-harm | If the active snail is hurt during its own turn, the turn ends |
| Sudden death | After 20 turns per team, the water rises a step after every turn |
| Winning | The last team with a living snail. Both teams dying together is a draw |

### Weapons

All three have unlimited ammunition.

| Weapon | Behaviour |
|---|---|
| Mortar | Affected by gravity and wind, explodes on impact |
| Grenade | Affected by gravity only, bounces, explodes after 3 seconds |
| Shell Shock | Fired straight from the snail towards the aim, with a short reach and no gravity or wind. Little damage, strong knockback, no power charge |

Wind changes each turn and is shown on screen.

## Controls

| Action | Input |
|---|---|
| Crawl | A and D, or left and right arrows |
| Hop | Space |
| Choose weapon | 1, 2, 3 or click |
| Aim | Mouse |
| Fire | Hold the left mouse button to charge power, release to fire |

## World and presentation

- A fixed-size world of 1280 by 720, scaled to fit the window. No camera scrolling.
- A new random landscape each match, made from a seed, with water along the bottom. Explosions carve it.
- Snails spawn on solid ground, spread apart, with the teams mixed across the map.
- Original cartoon art drawn in code on the canvas, and synthesised sound with the Web Audio API. No downloaded asset files. A mute button.
- A title screen with difficulty choice, a heads-up display (turn, timer, wind, weapon, power, health) and a result screen.

## The bot

The bot plays each turn by trying many combinations of weapon, angle and power in a copy of the world, using the same physics as the real game. It scores each result: damage and kills to the player count for it, harm to its own team counts heavily against. It may crawl to a better spot first. It then adds aiming error according to difficulty.

| Level | Behaviour |
|---|---|
| Easy | Large aiming error, picks from several reasonable shots, does not move |
| Normal | Moderate error, picks a good shot |
| Hard | Very small error, picks the best shot found, moves when that helps |

The bot shows its aim and pauses briefly before firing so the player can follow. Its search is spread across frames so the screen never freezes, and it must decide within 2 seconds on a normal desktop computer.

## Approaches

| Option | Trade-off |
|---|---|
| **Browser game in TypeScript (chosen)** | Runs in any browser, easy to test; needs Node.js to build |
| Python with pygame | Simple desktop window; harder to share |
| Single HTML file, no build | Nothing to install; messy as it grows, hard to test |

The browser game was chosen for reach and testability. No game engine or physics library: the physics needed here is small, and the bot needs to run it thousands of times without drawing anything.

## Structure

- `src/sim/`: terrain, physics, weapons and turn rules. Pure, deterministic TypeScript with no browser access, a fixed time step and a seeded random number generator.
- `src/bot/`: shot search and difficulty. Uses only `src/sim/`.
- `src/render/`, `src/audio/`, `src/input/`, `src/ui/`: everything that touches the browser.

Player and bot send the same commands to the simulation, so neither can do anything the other cannot.

## Tools

Versions checked on 19 December 2026. `npm audit` reported 0 vulnerabilities for the npm packages below. Exact versions are pinned and the lock file is committed.

| Tool | Version | Use |
|---|---|---|
| Node.js | 26.15.1 (LTS) | Runtime for the tools |
| npm | 11.21.3 | Packages |
| TypeScript | 7.1.2 | Language, strict mode |
| Vite | 8.4.4 | Development server and build |
| Vitest, with coverage-v8 | 5.1.2 | Unit tests |
| Playwright | 1.66.1 | Browser smoke test |
| Oxlint, with oxlint-tsgolint | 1.98.0, 7.1.2000 | Linting, including type-aware rules |
| Prettier | 3.10.3 | Formatting |
| Husky, lint-staged | 9.1.7, 17.7.0 | Checks before each commit |

Oxlint replaces the more usual ESLint because typescript-eslint 8.76.0 only supports TypeScript below 6.1. Using it would mean staying on TypeScript 6.

The game itself has no runtime dependencies.

## Testing

- Unit tests for the simulation and the bot, written before the code.
- A bot test over fixed seeds: hard must beat easy clearly.
- One Playwright test that starts a match, fires a shot and sees the bot reply.
- Playing it by hand before calling it finished.

## Left to the builder

Tuning numbers (blast sizes, gravity, wind strength, movement allowance, aiming error), terrain generation method, how things look and sound, and file layout within the folders above.
