# Lantern Deep: The Sunken Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/marwankickup/lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/marwankickup/lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An entry for the [best maze game bounty on make.fun](https://make.fun/bounty/best-maze-game-20261212-1200).

A lantern-bearer explorer escapes three sunken garden mazes at dusk. Every run is timed and step-counted, the map fills in as your lantern reveals tiles, and the golden exit gate stays locked until you hold all three sun keys.

## How to play

- Pick a level on the title screen (keys 1–3 or click a card).
- Explore the maze: your lantern reveals nearby tiles and the map on the right fills in as you go.
- Collect all **3 sun keys** (gold, hidden at far dead-ends) to unlock the golden **EXIT** gate.
- Grab gems for score (100 each; keys are worth 250) and beat the par time for a time bonus.
- Thorn sentinels patrol the maze and chase when they see you — a touch costs 1 of your 3 hearts.
- Reach the open gate to finish the level and earn 1–3 stars. Clear all three mazes to escape the Deep.

## Controls

- **Move:** WASD or arrow keys (hold to keep walking)
- **Sprint:** hold Shift (drains stamina)
- **Auto-walk:** click any floor tile to pathfind there
- **Pause:** P · **Restart level:** R · **Mute:** M · **Confirm:** Enter

## Levels

1. **Verdant Court** — 21 × 15 maze, 2 sentinels
2. **Flooded Ruins** — 27 × 19 maze with puddles, 3 sentinels
3. **The Deep Hollow** — 33 × 23 maze, 4 sentinels

## Run it

Serve the game locally and open it in a browser:

```sh
node serve.ts
```

Then visit the printed localhost address. To build the make.fun hand-in (copies `game/` and `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and script order
- `game/src/config.js` — canvas, level, speed and scoring constants
- `game/src/random.js` — seeded random helpers
- `game/src/maze.js` — recursive-backtracker generation, feature placement, A* pathfinding
- `game/src/world.js` — movement, sentinels, pickups, explored map, timer and scoring
- `game/src/render.js` — maze viewport, actors, HUD, minimap and screens
- `game/src/input.js` — keyboard and mouse input
- `game/src/audio.js` — WebAudio synth sound effects (no audio files)
- `game/src/shots.js` — deterministic staged screenshot scenes
- `game/src/main.js` — game loop and screen wiring
- `main.ts` — hand-in program that builds the dossier
- `screenshots/` — four staged renders of the game

The game is plain static files with no build step and no network requests. Licensed under the MIT License (see `LICENSE`).
