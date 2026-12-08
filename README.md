# Solstice XI — 7v7 Tactical Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Hakunm/solstice-xi-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Hakunm/solstice-xi-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/reward?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Solstice XI — 7v7 Tactical Cup Soccer** is an original offline HTML5 Canvas floodlit 2.5D championship soccer game built with zero external dependencies across 21 single-responsibility ES modules. Shape attacking moves with weighted passing triangles, curved overlapping winger runs, lofted through-balls, rising Magnus-curve shots, coordinated team pressing traps, live formation & mentality switching, fatigue-driven bench substitutions, set pieces & interactive penalty shootouts, slow-motion instant goal replays, live play-by-play broadcast commentary, reactive diving goalkeepers, spring-mesh billowing 3D nets, procedural stadium audio, asymmetric crowd reactions, and post-match Shot-Map & Passing-Network analytics.

## Features

- **Broadcast TV 2.5D Floodlit Stadium**: Curved stadium corner seating bowls, 4-corner architectural floodlight towers with angled volumetric cones, woven mowed turf with worn goalmouths, supporter wall banners & waving flags, touchline team dugouts with live substitute counts, 3D depth-shaded goals with metallic crossbar sheen & billowing spring-mesh nets, `SOLSTICE CUP · FINAL` broadcast scoreboard with 90-minute match clock, live play-by-play commentary ticker, and a Full-Time Broadcast Match Desk (Man of the Match, Sub Impact, and live Shot-Map & Passing-Network).
- **Deep Tactical Gameplay**: Quick Match, Golden Goal, 3-Match Solstice Cup knockout, and interactive 5-Round (+ Sudden Death) **Penalty Shootout**; live formations (`[T]` `2-3-1` / `3-2-1` / `2-2-2`), mentality shifts (`[1]` Low Block / `[2]` Balanced / `[3]` High Press), **Bench Substitutions (`[B]`)** for fresh-legs stamina bursts, real corners / throw-ins / goal kicks / free kicks with defensive walls, **Instant Goal Replay (`[R]` / `[V]`)** at `0.5x` slow motion, weighted passes (`E`), lofted through-balls (`R`), coordinated pressing traps (`F` / Right-Click), smart player switching (`Q`), slide tackles, and per-player stamina arcs (`Shift`).
- **3D Ball Physics, Sculpted Athletes & Asymmetric Crowd Drama**: True altitude (`z`), gravity, bounce, Magnus spin curl, turf spray particles, sculpted athletic players with 4-corner floodlight shadows, full-stretch diving keepers, and erupting home stands contrasted against slumped opposing supporters when the ball hits the net.

## Architecture (`game/src/`)

Split into 21 focused single-responsibility ES modules: `config.js`, `random.js`, `ballPhysics.js`, `stamina.js`, `tactics.js`, `passing.js`, `pressing.js`, `goalkeeper.js`, `aiController.js`, `substitutions.js`, `setPieces.js`, `replay.js`, `commentary.js`, `crowdAndAudio.js`, `matchState.js`, `pitchRenderer.js`, `playerRenderer.js`, `hudRenderer.js`, `input.js`, `shots.js`, `main.js`.

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080` in Chrome or another desktop browser.

To build the make.fun submission output locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=6ft1xy4k&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
