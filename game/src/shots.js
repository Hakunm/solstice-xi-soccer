// Deterministic screenshot staging (?shot=action|rising|goal|fulltime&seed=42).

import { GOAL, PITCH, STEP } from './config.js';
import { commentOnEvent, formatMatchClock } from './commentary.js';
import { spawnGoalCelebrationBursts, spawnParticles } from './crowdAndAudio.js';
import { SCREEN_FULLTIME, SCREEN_PLAY } from './hudRenderer.js';
import { performShot, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, resetMatch, stepMatch } from './matchState.js';
import { performPass } from './passing.js';
import { computePressingTrap, performSlideTackle } from './pressing.js';
import { computeOverlappingRunArrow } from './tactics.js';

const ctl = (o = {}) => ({
  moveX: 0, moveY: 0, aimX: 1, aimY: 0, sprintHeld: false, shootHeld: false, shootPressed: false, chipHeld: false,
  passPressed: false, throughPressed: false, pressHeld: false, switchPressed: false, mentalitySelect: null,
  formationCycle: false, subPressed: false, replayPressed: false, mouseX: PITCH.cx, mouseY: PITCH.cy, mouseActive: false, ...o,
});
const adv = (s, n, fn) => { for (let i = 0; i < n; i++) stepMatch(s, fn ? fn(i, s) : ctl(), STEP, false); };
const mkShot = ([team, x, y, targetY, goal, onTarget, xg, playerName, playerNumber]) => ({ team, x, y, targetY, goal, onTarget, xg, playerName, playerNumber });
const mkGoal = ([team, clubCode, scorerId, scorerName, scorerNumber, timeStamp, minuteLabel, speedKmh, xg, placement]) => ({ team, clubCode, scorerId, scorerName, scorerNumber, timeStamp, minuteLabel, speedKmh, xg, placement });

function seedTelemetry(s) {
  Object.assign(s, { modeIndex: 2, cupRound: 2, clock: 98.76, half: 2, scoreHome: 1, scoreAway: 1, noticeTimer: 0 });
  Object.assign(s.stats, { homePossessionTime: 43.2, awayPossessionTime: 30.8, homeShots: 7, awayShots: 4, homeOnTarget: 5, awayOnTarget: 2, homePasses: 21, homePassAttempts: 24, awayPasses: 14, awayPassAttempts: 19, homeTackles: 6, awayTackles: 3, homePressRecoveries: 6, awayPressRecoveries: 3, homeXG: 1.7, awayXG: 0.8 });
  s.stats.goalLog = [['home', 'SOL', 6, 'SORA', '#9', '25:30', "26'", 96, 0.44, 'TOP-CORNER CURLER'], ['away', 'AZR', 11, 'VELD', '#7', '46:30', "47'", 84, 0.31, 'CLINICAL FINISH']].map(mkGoal);
  s.stats.shotsLog = [['home', 938, 312, 322, true, true, 0.44, 'SORA', 9], ['home', 892, 454, 392, false, true, 0.24, 'VEX', 11], ['home', 965, 248, 344, false, true, 0.28, 'TALI', 6], ['home', 828, 368, 356, false, false, 0.14, 'LENO', 8], ['home', 992, 396, 378, false, true, 0.36, 'SORA', 9], ['away', 320, 334, 346, true, true, 0.31, 'VELD', 7], ['away', 378, 446, 382, false, true, 0.19, 'NEXO', 10], ['away', 405, 266, 336, false, false, 0.12, 'KAI', 14]].map(mkShot);
  s.stats.passLinks = [['4-8', 4, 8, 362, 224, 598, 374, 4], ['5-8', 5, 8, 384, 504, 598, 374, 3], ['6-8', 6, 8, 644, 214, 598, 374, 4], ['8-11', 8, 11, 598, 374, 752, 526, 5], ['8-9', 8, 9, 598, 374, 886, 312, 6], ['6-9', 6, 9, 644, 214, 886, 312, 3], ['9-11', 9, 11, 886, 312, 752, 526, 4]].map(([key, aNum, bNum, ax, ay, bx, by, count]) => ({ key, aNum, bNum, ax, ay, bx, by, count }));
  s.players[6].goals = 1; s.players[6].passesCompleted = 7; s.players[4].passesCompleted = 10; s.players[4].tacklesWon = 2; s.players[3].tacklesWon = 3;
}

export function stageShot(name, s) {
  s.rng.reset(42); resetMatch(s, { modeIndex: 2, difficultyIndex: 1, formationIndex: 0, cupRound: 2 });
  adv(s, 46, () => ctl({ moveX: 0.9, moveY: -0.2 })); seedTelemetry(s);
  const [hGK, hLD, hRD, hLW, hCM, hRW, hST, aGK, aLD, aRD, aLW, aCM, aRW, aST] = s.players;
  const setP = (l) => l.forEach(([p, x, y, f, st = 74]) => Object.assign(p, { x, y, vx: 0, vy: 0, facing: f, stamina: st }));
  setP([[hGK, 186, 366, 0, 96], [hLD, 366, 216, 0.08, 82], [hRD, 398, 516, -0.1, 86], [hLW, 582, 216, 0.34, 62], [hCM, 568, 424, -0.44, 71], [hRW, 738, 528, -0.18, 66], [hST, 858, 266, 0.1, 58], [aGK, 1108, 358, Math.PI, 94], [aLD, 928, 324, 3, 70], [aRD, 904, 474, 3.28, 76], [aLW, 708, 256, 3.34, 54], [aCM, 678, 442, 2.92, 64], [aRW, 648, 532, 3.24, 72], [aST, 474, 342, Math.PI, 78]]);
  s.phase = PHASE_PLAY; s.controlledId = hCM.id; s.ball.ownerId = hCM.id; s.ball.x = hCM.x + 18; s.ball.y = hCM.y - 10;

  if (name === 'action') {
    s.mentalityIndex = 2; performPass(s, hCM, hST, true);
    adv(s, 18, () => ctl({ moveX: 0.94, moveY: -0.12, sprintHeld: true, pressHeld: true }));
    Object.assign(s, { clock: 99.07, pressingActive: true, pressingId: hLW.id, crowdExcitement: 0.56 });
    s.pressingTrap = computePressingTrap(s); s.overlappingRun = computeOverlappingRunArrow(s);
    spawnParticles(s, hCM.x + 16, hCM.y - 6, 12, { colors: ['#dcfce7', '#4ade80', '#e2e8f0', '#7dd3fc'], speedMin: 30, speedMax: 95, lifeMin: 0.35, lifeMax: 0.6, sizeMin: 2.2, sizeMax: 4.5, gravity: 180, z: 3, vzMin: 20, vzMax: 70 });
    commentOnEvent(s, 'through', { playerName: 'LENO', targetName: 'SORA' });
    return { screen: SCREEN_PLAY };
  }

  if (name === 'rising') {
    s.clock = 110.4; s.mentalityIndex = 1;
    setP([[hLD, 408, 224, 0.05, 80], [hRD, 446, 514, -0.05, 82], [hLW, 742, 208, 0.2, 68], [hCM, 694, 324, 0.12, 64], [hRW, 796, 542, -0.25, 72], [hST, 838, 444, -0.4, 52], [aLD, 916, 466, 3.5, 58], [aRD, 872, 532, 2.9, 62], [aLW, 650, 236, Math.PI, 68], [aCM, 764, 404, 3.2, 52], [aRW, 612, 498, Math.PI, 70], [aST, 502, 332, Math.PI, 76], [aGK, 1106, 396, Math.PI, 92]]);
    s.controlledId = hST.id; s.ball.ownerId = hST.id; s.ball.x = hST.x + 17; s.ball.y = hST.y - 9;
    performShot(s, hST, PITCH.right - hST.x, GOAL.top + 14 - hST.y, 0.95, false);
    adv(s, 5, () => ctl({ moveX: 0.3, moveY: -0.2 })); performSlideTackle(s, aLD, 0.42, -0.9);
    adv(s, 16, () => ctl({ moveX: 0.35, moveY: -0.2 }));
    s.clock = 110.76; hST.kickTimer = 0.24; if (s.lastShotFlash) s.lastShotFlash.timer = 0.36;
    if (aGK.diveTimer <= 0) { aGK.diveTimer = 0.32; aGK.diveDirY = -1; }
    s.overlappingRun = null; s.crowdExcitement = 0.82; return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    s.clock = 110.4;
    setP([[hLD, 528, 216, 0, 78], [hRD, 562, 516, 0, 80], [hLW, 812, 214, 0.2, 66], [hCM, 736, 326, 0.1, 64], [hRW, 842, 524, -0.2, 70], [hST, 916, 408, -0.32, 52], [aLD, 904, 316, Math.PI, 58], [aRD, 882, 488, Math.PI, 62], [aLW, 640, 248, Math.PI, 68], [aCM, 768, 432, Math.PI, 54], [aRW, 678, 522, Math.PI, 70], [aST, 516, 352, Math.PI, 76], [aGK, 1112, 422, Math.PI, 90]]);
    s.controlledId = hST.id; s.ball.ownerId = hST.id; s.ball.x = hST.x + 17; s.ball.y = hST.y - 8;
    performShot(s, hST, PITCH.right - hST.x, GOAL.top + 22 - hST.y, 0.84, false);
    for (let i = 0; i < 72; i++) { stepMatch(s, ctl(), STEP, false); if (s.phase === PHASE_GOAL && s.phaseTimer < 2.52) break; }
    s.clock = 110.83; aGK.diveTimer = 0.26; aGK.diveDirY = -1;
    if (s.goalBanner) { Object.assign(s.goalBanner, { timeStamp: formatMatchClock(s.clock), speedKmh: 108, xg: 0.42, placement: 'TOP-CORNER CURLER' }); commentOnEvent(s, 'goal', { playerName: 'SORA', speedKmh: 108 }); }
    return { screen: SCREEN_PLAY };
  }

  Object.assign(s, { clock: 120, half: 2, scoreHome: 3, scoreAway: 1, phase: PHASE_FULLTIME, ledMode: 'fulltime', crowdExcitement: 0.92 });
  Object.assign(s.stats, { homePossessionTime: 69.6, awayPossessionTime: 50.4, homeShots: 11, awayShots: 5, homeOnTarget: 8, awayOnTarget: 3, homePasses: 31, homePassAttempts: 36, awayPasses: 20, awayPassAttempts: 27, homeTackles: 9, awayTackles: 4, homePressRecoveries: 9, awayPressRecoveries: 4, homeXG: 2.8, awayXG: 1 });
  Object.assign(s.bench, { used: 2, subGoals: 1, subRecoveries: 3 }); hST.goals = 2; hST.passesCompleted = 9; hCM.goals = 1;
  s.stats.goalLog.push(mkGoal(['home', 'SOL', 6, 'SORA', '#9', '83:07', "83'", 108, 0.42, 'TOP-CORNER CURLER']), mkGoal(['home', 'SOL', 5, 'KAIRA (SUB)', '#12', '88:12', "88'", 94, 0.34, 'RISING STRIKE']));
  s.stats.shotsLog.push(mkShot(['home', 868, 422, 316, true, true, 0.42, 'SORA', 9]), mkShot(['home', 944, 362, 348, true, true, 0.34, 'KAIRA', 12]), mkShot(['away', 356, 388, 374, false, true, 0.22, 'NEXO', 10]));
  s.commentary.text = 'FULL TIME AT SOLARIS ARENA! Solaris FC lift the Solstice Cup 3-1!';
  spawnGoalCelebrationBursts(s, 'home'); adv(s, 14);
  return { screen: SCREEN_FULLTIME };
}
