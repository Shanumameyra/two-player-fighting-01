# Ember Clash — a two-player fighting game

![Ember Clash](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)
![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Shanumameyra/two-player-fighting-01/rank.svg)
![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Shanumameyra/two-player-fighting-01/reward.svg)

Two original fighters, one keyboard, best of three rounds — built for the
[make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
"Make the best two-player fighting game".

**Kestrel** (blue, swift, headband and trailing scarf) faces **Bramble** (orange,
broad, spiked shoulders and a green mohawk) in a sunset arena. No network, no
libraries: plain static files under `game/`, vector art drawn on canvas, and
sound synthesised live with WebAudio.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). Two players share one keyboard:

| | Player 1 — Kestrel | Player 2 — Bramble |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch | F | J |
| Kick | G | K |
| Ember fireball | H | L |

Space or click starts the match and rematches. P pauses, M mutes.

## The fight

- **Punch** — fast, short reach, 6 damage. **Kick** — slower, longer reach,
  10 damage. **Air kick** — strike while jumping. **Ember fireball** — a
  projectile that costs 50 meter and deals 14 damage.
- **Block** — hold to shrug a hit off for 1 chip damage. Landing hits (and
  taking them) fills the ember meter.
- **Feel** — hits freeze the action for a few frames, sparks burst, the screen
  shakes, and a knockout slows the round down before the banner.
- **Match** — 60-second rounds, first to 2 round wins takes the match; a tied
  timer replays the round.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` — one file per job:
  `config.js` (tuning), `random.js` (seeded RNG), `input.js` (two pads),
  `fighter.js` (move state machine), `world.js` (match rules, fireballs,
  particles), `audio.js` (synthesised sound), `render.js` (stage, fighters,
  HUD), `shots.js` (screenshot scenes), `main.js` (boot and loop).
- `screenshots/` — 4 real renders of the game's own code: title, a kick
  landing, the ember fireball, and the knockout.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## Checks

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in, twice: both runs must match byte for byte
```
