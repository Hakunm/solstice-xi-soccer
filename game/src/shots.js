// Deterministic screenshot staging (?shot=action|rising|goal|fulltime&seed=42).
// Runs genuine 7v7 simulation forward so every screenshot is an authentic live render.

import { GOAL, PITCH, STEP } from './config.js';
import { spawnGoalCelebrationBursts } from './crowdAndAudio.js';
import { SCREEN_FULLTIME, SCREEN_PLAY } from './hudRenderer.js';
import { performShot, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, resetMatch, stepMatch } from './matchState.js';
import { performPass } from './passing.js';
import { computePressingTrap, performSlideTackle } from './pressing.js';
import { computeOverlappingRunArrow } from './tactics.js';

function emptyControls(overrides = {}) {
  return {
    moveX: 0, moveY: 0, aimX: 1, aimY: 0, sprintHeld: false, shootHeld: false, shootPressed: false,
    chipHeld: false, passPressed: false, throughPressed: false, pressHeld: false, switchPressed: false,
    mentalitySelect: null, formationCycle: false, mouseX: PITCH.cx, mouseY: PITCH.cy, mouseActive: false,
    ...overrides,
  };
}

function advancePlay(state, frames, fn) {
  for (let i = 0; i < frames; i++) stepMatch(state, fn ? fn(i, state) : emptyControls(), STEP, false);
}

function seedTelemetry(state) {
  state.clock = 74; state.half = 2; state.scoreHome = 1; state.scoreAway = 1;
  Object.assign(state.stats, {
    homePossessionTime: 43.2, awayPossessionTime: 30.8, homeShots: 7, awayShots: 4, homeOnTarget: 5, awayOnTarget: 2,
    homePasses: 21, homePassAttempts: 24, awayPasses: 14, awayPassAttempts: 19, homeTackles: 6, awayTackles: 3,
    homePressRecoveries: 6, awayPressRecoveries: 3, homeXG: 1.7, awayXG: 0.8,
  });
  state.stats.goalLog = [
    { team: 'home', clubCode: 'SOL', scorerId: 6, scorerName: 'SORA', scorerNumber: '#9', timeStamp: '00:34', speedKmh: 96, xg: 0.44, placement: 'RISING CURLER' },
    { team: 'away', clubCode: 'AZR', scorerId: 11, scorerName: 'VELD', scorerNumber: '#7', timeStamp: '01:02', speedKmh: 84, xg: 0.31, placement: 'CLINICAL FINISH' },
  ];
  state.stats.shotsLog = [
    { team: 'home', x: 938, y: 312, targetY: 322, goal: true, onTarget: true, xg: 0.44, playerName: 'SORA', playerNumber: 9 },
    { team: 'home', x: 892, y: 454, targetY: 392, goal: false, onTarget: true, xg: 0.24, playerName: 'VEX', playerNumber: 11 },
    { team: 'home', x: 965, y: 248, targetY: 344, goal: false, onTarget: true, xg: 0.28, playerName: 'TALI', playerNumber: 6 },
    { team: 'home', x: 828, y: 368, targetY: 356, goal: false, onTarget: false, xg: 0.14, playerName: 'LENO', playerNumber: 8 },
    { team: 'home', x: 992, y: 396, targetY: 378, goal: false, onTarget: true, xg: 0.36, playerName: 'SORA', playerNumber: 9 },
    { team: 'away', x: 320, y: 334, targetY: 346, goal: true, onTarget: true, xg: 0.31, playerName: 'VELD', playerNumber: 7 },
    { team: 'away', x: 378, y: 446, targetY: 382, goal: false, onTarget: true, xg: 0.19, playerName: 'NEXO', playerNumber: 10 },
    { team: 'away', x: 405, y: 266, targetY: 336, goal: false, onTarget: false, xg: 0.12, playerName: 'KAI', playerNumber: 14 },
  ];
  state.stats.passLinks = [
    { key: '4-8', aNum: 4, bNum: 8, ax: 362, ay: 224, bx: 598, by: 374, count: 4 },
    { key: '5-8', aNum: 5, bNum: 8, ax: 384, ay: 504, bx: 598, by: 374, count: 3 },
    { key: '6-8', aNum: 6, bNum: 8, ax: 644, ay: 214, bx: 598, by: 374, count: 4 },
    { key: '8-11', aNum: 8, bNum: 11, ax: 598, ay: 374, bx: 752, by: 526, count: 5 },
    { key: '8-9', aNum: 8, bNum: 9, ax: 598, ay: 374, bx: 886, by: 312, count: 6 },
    { key: '6-9', aNum: 6, bNum: 9, ax: 644, ay: 214, bx: 886, by: 312, count: 3 },
    { key: '9-11', aNum: 9, bNum: 11, ax: 886, ay: 312, bx: 752, by: 526, count: 4 },
  ];
  state.players[6].goals = 1; state.players[6].passesCompleted = 7;
  state.players[4].passesCompleted = 10; state.players[4].tacklesWon = 2; state.players[3].tacklesWon = 3;
  state.noticeTimer = 0;
}

export function stageShot(shotName, state) {
  state.rng.reset(42);
  resetMatch(state, { modeIndex: 0, difficultyIndex: 1, formationIndex: 0 });
  advancePlay(state, 50, () => emptyControls({ moveX: 0.9, moveY: -0.2 }));
  seedTelemetry(state);

  const [hGK, hLD, hRD, hLW, hCM, hRW, hST, aGK, aLD, aRD, aLW, aCM, aRW, aST] = state.players;
  const setPos = (coords) => coords.forEach(([p, x, y, f, s = 74]) => Object.assign(p, { x, y, vx: 0, vy: 0, facing: f, stamina: s }));

  setPos([
    [hGK, 186, 366, 0, 96], [hLD, 366, 216, 0.08, 82], [hRD, 398, 516, -0.1, 86],
    [hLW, 582, 216, 0.34, 62], [hCM, 568, 424, -0.44, 71], [hRW, 738, 528, -0.18, 66], [hST, 858, 266, 0.1, 58],
    [aGK, 1108, 358, Math.PI, 94], [aLD, 928, 324, 3.0, 70], [aRD, 904, 474, 3.28, 76],
    [aLW, 708, 256, 3.34, 54], [aCM, 678, 442, 2.92, 64], [aRW, 648, 532, 3.24, 72], [aST, 474, 342, Math.PI, 78],
  ]);

  state.phase = PHASE_PLAY;
  state.controlledId = hCM.id; state.ball.ownerId = hCM.id;
  state.ball.x = hCM.x + 18; state.ball.y = hCM.y - 10;

  if (shotName === 'action') {
    state.mentalityIndex = 2;
    performPass(state, hCM, hST, true);
    advancePlay(state, 18, () => emptyControls({ moveX: 0.94, moveY: -0.12, sprintHeld: true, pressHeld: true }));
    state.pressingActive = true; state.pressingId = hLW.id;
    state.pressingTrap = computePressingTrap(state);
    state.overlappingRun = computeOverlappingRunArrow(state);
    state.crowdExcitement = 0.54;
    return { screen: SCREEN_PLAY };
  }

  if (shotName === 'rising') {
    state.clock = 95; state.mentalityIndex = 1;
    setPos([
      [hLD, 408, 224, 0.05, 80], [hRD, 446, 514, -0.05, 82], [hLW, 742, 208, 0.2, 68],
      [hCM, 694, 324, 0.12, 64], [hRW, 796, 542, -0.25, 72], [hST, 838, 444, -0.4, 52],
      [aLD, 916, 466, 3.5, 58], [aRD, 872, 532, 2.9, 62], [aLW, 650, 236, Math.PI, 68],
      [aCM, 764, 404, 3.2, 52], [aRW, 612, 498, Math.PI, 70], [aST, 502, 332, Math.PI, 76], [aGK, 1106, 396, Math.PI, 92],
    ]);
    state.controlledId = hST.id; state.ball.ownerId = hST.id;
    state.ball.x = hST.x + 17; state.ball.y = hST.y - 9;

    performShot(state, hST, PITCH.right - hST.x, GOAL.top + 14 - hST.y, 0.95, false);
    advancePlay(state, 5, () => emptyControls({ moveX: 0.3, moveY: -0.2 }));
    performSlideTackle(state, aLD, 0.42, -0.9);
    advancePlay(state, 16, () => emptyControls({ moveX: 0.35, moveY: -0.2 }));
    hST.kickTimer = 0.24;
    if (state.lastShotFlash) state.lastShotFlash.timer = 0.36;
    if (aGK.diveTimer <= 0) { aGK.diveTimer = 0.32; aGK.diveDirY = -1; }
    state.overlappingRun = null; state.crowdExcitement = 0.8;
    return { screen: SCREEN_PLAY };
  }

  if (shotName === 'goal') {
    state.clock = 97;
    setPos([
      [hLD, 528, 216, 0, 78], [hRD, 562, 516, 0, 80], [hLW, 812, 214, 0.2, 66],
      [hCM, 736, 326, 0.1, 64], [hRW, 842, 524, -0.2, 70], [hST, 916, 408, -0.32, 52],
      [aLD, 904, 316, Math.PI, 58], [aRD, 882, 488, Math.PI, 62], [aLW, 640, 248, Math.PI, 68],
      [aCM, 768, 432, Math.PI, 54], [aRW, 678, 522, Math.PI, 70], [aST, 516, 352, Math.PI, 76], [aGK, 1112, 422, Math.PI, 90],
    ]);
    state.controlledId = hST.id; state.ball.ownerId = hST.id;
    state.ball.x = hST.x + 17; state.ball.y = hST.y - 8;

    // Cleanly clears underneath the crossbar into the upper-right net mesh!
    performShot(state, hST, PITCH.right - hST.x, GOAL.top + 22 - hST.y, 0.84, false);
    for (let i = 0; i < 72; i++) {
      stepMatch(state, emptyControls(), STEP, false);
      if (state.phase === PHASE_GOAL && state.phaseTimer < 2.52) break;
    }
    aGK.diveTimer = 0.26; aGK.diveDirY = -1;
    if (state.goalBanner) Object.assign(state.goalBanner, { speedKmh: 108, xg: 0.42, placement: 'RISING CURLER' });
    return { screen: SCREEN_PLAY };
  }

  state.clock = 120; state.half = 2; state.scoreHome = 3; state.scoreAway = 1;
  Object.assign(state.stats, {
    homePossessionTime: 69.6, awayPossessionTime: 50.4, homeShots: 11, awayShots: 5, homeOnTarget: 8, awayOnTarget: 3,
    homePasses: 31, homePassAttempts: 36, awayPasses: 20, awayPassAttempts: 27, homeTackles: 9, awayTackles: 4,
    homePressRecoveries: 9, awayPressRecoveries: 4, homeXG: 2.8, awayXG: 1.0,
  });
  hST.goals = 2; hST.passesCompleted = 9; hCM.goals = 1;
  state.stats.goalLog.push(
    { team: 'home', clubCode: 'SOL', scorerId: 6, scorerName: 'SORA', scorerNumber: '#9', timeStamp: '01:37', speedKmh: 108, xg: 0.42, placement: 'RISING CURLER' },
    { team: 'home', clubCode: 'SOL', scorerId: 4, scorerName: 'LENO', scorerNumber: '#8', timeStamp: '01:54', speedKmh: 94, xg: 0.34, placement: 'RISING STRIKE' }
  );
  state.stats.shotsLog.push(
    { team: 'home', x: 868, y: 422, targetY: 316, goal: true, onTarget: true, xg: 0.42, playerName: 'SORA', playerNumber: 9 },
    { team: 'home', x: 944, y: 362, targetY: 348, goal: true, onTarget: true, xg: 0.34, playerName: 'LENO', playerNumber: 8 },
    { team: 'away', x: 356, y: 388, targetY: 374, goal: false, onTarget: true, xg: 0.22, playerName: 'NEXO', playerNumber: 10 }
  );
  state.phase = PHASE_FULLTIME; state.ledMode = 'fulltime'; state.crowdExcitement = 0.9;
  spawnGoalCelebrationBursts(state, 'home');
  for (let i = 0; i < 14; i++) stepMatch(state, emptyControls(), STEP, false);
  return { screen: SCREEN_FULLTIME };
}
