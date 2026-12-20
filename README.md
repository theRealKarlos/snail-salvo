# Snail Salvo

A turn-based artillery game for the browser. Your three snails fight a built-in bot's three on a
landscape that explosions carve away. It runs entirely on your computer.

## Run it

You need Node.js 26.15.1 or later.

```sh
npm install
npm run dev
```

Open the address that Vite prints (normally http://localhost:5173).

## Controls

| Action        | Input                                                 |
| ------------- | ----------------------------------------------------- |
| Crawl         | A and D, or the left and right arrows                 |
| Hop           | Space, in the direction you last pressed              |
| Choose weapon | 1, 2, 3, 4 or click                                   |
| Aim           | Mouse                                                 |
| Fire          | Hold the left mouse button to charge, release to fire |

## Rules

- Teams take turns, and you go first. A turn lasts 30 seconds and ends when you fire.
- You can crawl and hop a short distance before firing.
- A snail dies when its health reaches 0, or when it touches water or leaves the map.
- Blasts hurt your own snails too, and long falls cause damage.
- After 20 turns each, the water rises every turn.

## Weapons

| Weapon      | Behaviour                                                           |
| ----------- | ------------------------------------------------------------------- |
| Mortar      | Pushed by the wind, explodes on impact                              |
| Grenade     | Ignores the wind, bounces, explodes after 3 s                       |
| Shell Shock | Short reach, little damage, throws snails a long way                |
| Seed Pod    | Bounces like the grenade, bursts after 3 s into 5 seeds; 2 per team |

## Development

| Command         | What it does                                            |
| --------------- | ------------------------------------------------------- |
| `npm run check` | Type check, lint, format check and unit tests           |
| `npm run e2e`   | Browser test (first: `npx playwright install chromium`) |
| `npm run build` | Production build into `dist/`                           |

To contribute, run the setup once. You need Python and make for this.

```sh
pip install pre-commit
make setup
```

The hooks lint, format, type-check and scan for secrets on each commit. They do not run the tests,
so run `make precommit` before you push. If you cloned the repository when it used Husky, run
`git config --unset core.hooksPath` first.

Add `?seed=123` to the address to replay the same landscape.

## Licence

Released under the [MIT Licence](LICENSE).
