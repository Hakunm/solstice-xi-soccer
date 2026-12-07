# solstice-xi-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Hakunm/solstice-xi-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Hakunm/solstice-xi-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/reward?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Solstice XI** is an original offline HTML5 Canvas **7v7 Tactical Pitch Championship** soccer game built with zero external dependencies across 15 single-responsibility ES modules. Shape attacking moves with weighted passing triangles, curved overlapping winger runs, lofted through-balls, rising Magnus-curve shots, coordinated team pressing traps, live formation & mentality switching, reactive diving goalkeepers, spring-mesh rippling 3D nets, procedural stadium audio, asymmetric crowd reactions, and live post-match Shot-Map & Passing-Network analytics.

## Features

- **Complete 7v7 Tactical Matches**: Floodlit championship pitch with goalmouth turf wear, touchline team dugouts with substitutes, 4-corner volumetric floodlights, fluttering corner flags, two 3D goals with billowing spring-mesh nets, broadcast scoreboard, match clock, halftime/full-time Broadcast Match Desk (including Man of the Match and live Shot-Map & Passing-Network), Quick Match (2:00), Golden Goal, and 3-Match Solstice Cup modes.
- **Tactical Depth & Shaping Moves**: Live formations (`[T]` `2-3-1` / `3-2-1` / `2-2-2`), mentality shifts (`[1]` Low Block / `[2]` Balanced / `[3]` High Press), diegetic overlapping run arrows, weighted passes (`E`), lofted through-balls (`R`), coordinated pressing traps with closing-down cones (`F` / Right-Click), smart player switching (`Q`), slide-tackle lunges, and per-player stamina arcs (`Shift`).
- **3D Ball Physics, Sculpted Athletes & Asymmetric Crowd Energy**: True altitude (`z`), gravity, turf bounce, Magnus spin curl, kicking follow-through, slide-tackle lunges, full-stretch diving goalkeepers, 4-corner floodlight multi-shadows, and erupting supporter stands (waving scarves, camera strobes, confetti) contrasted with slumping opposing fans when the ball hits the back of the net.

## Architecture (`game/src/`)

Cleanly split into focused ES modules (`config.js`, `random.js`, `ballPhysics.js`, `stamina.js`, `tactics.js`, `passing.js`, `pressing.js`, `goalkeeper.js`, `aiController.js`, `matchState.js`, `crowdAndAudio.js`, `pitchRenderer.js`, `playerRenderer.js`, `hudRenderer.js`, `input.js`, `shots.js`, `main.js`).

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
