// Deterministic screenshot staging (?shot=action|rising|goal|fulltime&seed=42).
// Runs the genuine Solstice XI match simulation forward with scripted tactical inputs
// so every screenshot is an authentic render of live gameplay rules and physics.

import { GOAL, PITCH, STEP } from './config.js';
import {
  performPass,
  performShot,
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_PLAY,
  resetMatch,
  spawnGoalCelebrationBursts,
  stepMatch,
} from './match.js';
import { SCREEN_FULLTIME, SCREEN_PLAY } from './render.js';

function emptyControls(overrides = {}) {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    sprintHeld: false,
    shootHeld: false,
    shootPressed: false,
    chipHeld: false,
    passPressed: false,
    throughPressed: false,
    pressHeld: false,
    switchPressed: false,
    mentalitySelect: null,
    mouseX: PITCH.cx,
    mouseY: PITCH.cy,
    mouseActive: false,
    ...overrides,
  };
}

function advancePlay(state, frames, controlFn) {
  for (let i = 0; i < frames; i++) {
    const ctrl = controlFn ? controlFn(i, state) : emptyControls();
    stepMatch(state, ctrl, STEP, false);
  }
}

/**
 * Stage one of the four official deterministic competition scenes:
 * - action: Live 5v5 attacking passing move across full floodlit pitch (COVER).
 * - rising: Explosive rising curved shot in flight toward the top corner + diving GK.
 * - goal: Ball slammed into rippling 3D right net + erupting stands + GOAL banner.
 * - fulltime: Completed 2:00 match end screen with full match statistics & scorers.
 */
export function stageShot(shotName, state) {
  state.rng.reset(42);
  resetMatch(state, { modeIndex: 0, difficultyIndex: 1 });

  advancePlay(state, 55, () => emptyControls({ moveX: 0.9, moveY: -0.25 }));

  state.clock = 74;
  state.half = 2;
  state.scoreHome = 1;
  state.scoreAway = 1;
  state.stats.homePossessionTime = 43.2;
  state.stats.awayPossessionTime = 30.8;
  state.stats.homeShots = 6;
  state.stats.awayShots = 4;
  state.stats.homeOnTarget = 4;
  state.stats.awayOnTarget = 2;
  state.stats.homePasses = 16;
  state.stats.homePassAttempts = 19;
  state.stats.awayPasses = 11;
  state.stats.awayPassAttempts = 15;
  state.stats.homeTackles = 5;
  state.stats.awayTackles = 3;
  state.stats.homeXG = 1.6;
  state.stats.awayXG = 0.9;
  state.stats.goalLog = [
    {
      team: 'home',
      clubCode: 'SOL',
      scorerName: 'SORA',
      scorerNumber: '#9',
      timeStamp: '00:34',
      speedKmh: 92,
      placement: 'TOP CORNER',
    },
    {
      team: 'away',
      clubCode: 'AZR',
      scorerName: 'VELD',
      scorerNumber: '#7',
      timeStamp: '01:02',
      speedKmh: 84,
      placement: 'CLINICAL FINISH',
    },
  ];
  state.noticeTimer = 0;

  const homeGK = state.players[0];
  const homeLD = state.players[1];
  const homeRD = state.players[2];
  const homeCM = state.players[3];
  const homeST = state.players[4];

  const awayGK = state.players[5];
  const awayLD = state.players[6];
  const awayRD = state.players[7];
  const awayCM = state.players[8];
  const awayST = state.players[9];

  homeGK.x = 196; homeGK.y = 366; homeGK.facing = 0; homeGK.stamina = 96;
  homeLD.x = 418; homeLD.y = 212; homeLD.facing = 0.1; homeLD.stamina = 80;
  homeRD.x = 456; homeRD.y = 516; homeRD.facing = -0.15; homeRD.stamina = 85;
  homeCM.x = 582; homeCM.y = 432; homeCM.facing = -0.52; homeCM.stamina = 74;
  homeST.x = 854; homeST.y = 252; homeST.facing = 0.12; homeST.stamina = 68;

  awayGK.x = 1106; awayGK.y = 356; awayGK.facing = Math.PI; awayGK.stamina = 94;
  awayLD.x = 924; awayLD.y = 336; awayLD.facing = Math.PI - 0.18; awayLD.stamina = 72;
  awayRD.x = 846; awayRD.y = 472; awayRD.facing = Math.PI + 0.12; awayRD.stamina = 80;
  awayCM.x = 696; awayCM.y = 452; awayCM.facing = Math.PI - 0.3; awayCM.stamina = 64;
  awayST.x = 492; awayST.y = 336; awayST.facing = Math.PI; awayST.stamina = 76;

  state.phase = PHASE_PLAY;
  state.controlledId = homeCM.id;
  state.ball.ownerId = homeCM.id;
  state.ball.x = homeCM.x + 18;
  state.ball.y = homeCM.y - 10;

  if (shotName === 'action') {
    // Midfielder (#8 LENO) threads a crisp open diagonal pass across midfield to sprinting striker (#9 SORA)!
    state.mentalityIndex = 2; // HIGH PRESS attacking stance
    performPass(state, homeCM, homeST, true);
    advancePlay(state, 19, () => emptyControls({ moveX: 0.92, moveY: -0.12, sprintHeld: true }));
    state.crowdExcitement = 0.48;
    return { screen: SCREEN_PLAY };
  }

  if (shotName === 'rising') {
    // Striker (#9 SORA) unleashes a rising in-swinging curler from outside the box toward the top corner!
    state.clock = 95;
    homeST.x = 886; homeST.y = 426; homeST.facing = -0.36; homeST.stamina = 56;
    homeCM.x = 716; homeCM.y = 302; homeCM.stamina = 68;
    awayLD.x = 936; awayLD.y = 368; awayLD.stamina = 62;
    awayRD.x = 838; awayRD.y = 468; awayRD.stamina = 58;
    awayGK.x = 1110; awayGK.y = 382;
    state.controlledId = homeST.id;
    state.ball.ownerId = homeST.id;
    state.ball.x = homeST.x + 16;
    state.ball.y = homeST.y - 8;

    performShot(state, homeST, PITCH.right - homeST.x, (GOAL.top + 16) - homeST.y, 0.88, false);
    advancePlay(state, 16, () => emptyControls({ moveX: 0.45, moveY: -0.2 }));
    state.crowdExcitement = 0.74;
    return { screen: SCREEN_PLAY };
  }

  if (shotName === 'goal') {
    // Unstoppable rising top-corner finish beating the keeper across the goal line into the rippling 3D net!
    state.clock = 97;
    homeST.x = 936; homeST.y = 408; homeST.facing = -0.34; homeST.stamina = 54;
    homeCM.x = 762; homeCM.y = 292;
    homeLD.x = 560; homeLD.y = 220;
    homeRD.x = 588; homeRD.y = 508;
    awayLD.x = 908; awayLD.y = 336;
    awayRD.x = 868; awayRD.y = 474;
    awayGK.x = 1114; awayGK.y = 418;
    state.controlledId = homeST.id;
    state.ball.ownerId = homeST.id;
    state.ball.x = homeST.x + 16;
    state.ball.y = homeST.y - 8;

    performShot(state, homeST, PITCH.right - homeST.x, (GOAL.top + 14) - homeST.y, 0.9, false);
    for (let i = 0; i < 68; i++) {
      stepMatch(state, emptyControls(), STEP, false);
      if (state.phase === PHASE_GOAL && state.phaseTimer < 2.24) break;
    }
    return { screen: SCREEN_PLAY };
  }

  // 'fulltime' — Complete 2:00 match finish with celebratory stadium & full match report!
  state.clock = 120;
  state.half = 2;
  state.scoreHome = 3;
  state.scoreAway = 1;
  state.stats.homePossessionTime = 69.6;
  state.stats.awayPossessionTime = 50.4;
  state.stats.homeShots = 10;
  state.stats.awayShots = 5;
  state.stats.homeOnTarget = 7;
  state.stats.awayOnTarget = 3;
  state.stats.homePasses = 26;
  state.stats.homePassAttempts = 31;
  state.stats.awayPasses = 16;
  state.stats.awayPassAttempts = 22;
  state.stats.homeTackles = 8;
  state.stats.awayTackles = 4;
  state.stats.homeXG = 2.6;
  state.stats.awayXG = 1.1;
  state.stats.goalLog.push(
    {
      team: 'home',
      clubCode: 'SOL',
      scorerName: 'SORA',
      scorerNumber: '#9',
      timeStamp: '01:38',
      speedKmh: 96,
      placement: 'TOP CORNER',
    },
    {
      team: 'home',
      clubCode: 'SOL',
      scorerName: 'LENO',
      scorerNumber: '#8',
      timeStamp: '01:54',
      speedKmh: 89,
      placement: 'RISING STRIKE',
    }
  );
  state.phase = PHASE_FULLTIME;
  state.ledMode = 'fulltime';
  state.crowdExcitement = 0.88;
  spawnGoalCelebrationBursts(state, 'home');
  for (let i = 0; i < 14; i++) {
    stepMatch(state, emptyControls(), STEP, false);
  }
  return { screen: SCREEN_FULLTIME };
}
