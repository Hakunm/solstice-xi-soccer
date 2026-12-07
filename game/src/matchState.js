// Core 7v7 match state machine: kickoff, live play, rising/curved shots,
// restarts, goal celebrations, halftime/fulltime progression, shot-map logging,
// and Man-of-the-Match rating calculation.

import { CUP_OPPONENTS, DIFFICULTIES, FORMATIONS, GOAL, MATCH_RULES, MENTALITIES, PHYSICS, PITCH, TEAMS } from './config.js';
import {
  BALL_EVENT_BOUNCE, BALL_EVENT_GOAL_AWAY, BALL_EVENT_GOAL_HOME, BALL_EVENT_OUT, BALL_EVENT_POST,
  createBall, createNetMesh, impulseNet, launchBall, resetBall, stepBallPhysics, stepNetMesh,
} from './ballPhysics.js';
import {
  SFX_BOUNCE, SFX_GOAL, SFX_NONE, SFX_PASS, SFX_POST, SFX_SHOT, SFX_WHISTLE,
  spawnGoalCelebrationBursts, spawnParticles, updateParticles,
} from './crowdAndAudio.js';
import { stepAIPlayer } from './aiController.js';
import { stepGoalkeeper, tryGoalkeeperParry } from './goalkeeper.js';
import { computeLeadPoint, findBestPassTarget, performPass, recordCompletedPass } from './passing.js';
import { computePressingTrap, performSlideTackle, resolveBallChallenges, selectPresser } from './pressing.js';
import { STAMINA, staminaAccuracyPenalty, staminaSpeedFactor, updatePlayerStamina } from './stamina.js';
import { attackDirection, clampToPitch, computeOverlappingRunArrow, getFormationSlot, selectSwitchCandidate, targetGoalX } from './tactics.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

function buildPlayers() {
  const list = [];
  let id = 0;
  for (const teamKey of ['home', 'away']) {
    for (const slot of TEAMS[teamKey].roster) {
      const c = getFormationSlot(teamKey, slot.role, 0);
      list.push({
        id: id++, team: teamKey, number: slot.number, name: slot.name, role: slot.role, hair: slot.hair, skin: slot.skin,
        x: PITCH.left + c.x * PITCH.width, y: PITCH.top + c.y * PITCH.height, vx: 0, vy: 0,
        facing: teamKey === 'home' ? 0 : Math.PI, stride: 0, stamina: STAMINA.max, exhausted: false, breathTimer: 0,
        holdTime: 0, pickupCooldown: 0, kickTimer: 0, kickKind: 'pass', tackleTimer: 0, tackleCooldown: 0,
        tackleDirX: 0, tackleDirY: 0, diveTimer: 0, diveCooldown: 0, diveDirY: 0, celebratePhase: 0, celebrateSlide: false,
        goals: 0, passesCompleted: 0, tacklesWon: 0,
      });
    }
  }
  return list;
}

function createStats() {
  return {
    homePossessionTime: 0, awayPossessionTime: 0, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0,
    homePasses: 0, homePassAttempts: 0, awayPasses: 0, awayPassAttempts: 0, homeTackles: 0, awayTackles: 0,
    homePressRecoveries: 0, awayPressRecoveries: 0, homeXG: 0, awayXG: 0, goalLog: [], shotsLog: [], passLinks: [],
  };
}

export function createMatch(rng) {
  const state = {
    rng, time: 0, clock: 0, half: 1, phase: PHASE_KICKOFF, phaseTimer: MATCH_RULES.kickoffFreeze,
    modeIndex: 0, difficultyIndex: 1, mentalityIndex: 1, formationIndex: 0, cupRound: 0,
    awayClub: { ...TEAMS.away }, scoreHome: 0, scoreAway: 0, kickoffTeam: 'home', controlledId: 6,
    pressingId: -1, pressingActive: false, pressingTrap: null, overlappingRun: null,
    passTargetId: -1, passPreview: null, shotCharge: 0, chargingShot: false, lastShotFlash: null,
    shotAimX: 1, shotAimY: 0, pendingPass: null, restartInfo: null, goalBanner: null,
    noticeText: '', noticeTimer: 0, hitStop: 0, shake: 0, crowdExcitement: 0.2, crowdWaveOriginX: PITCH.cx,
    crowdWaveTime: 0, crowdFlashTimer: 0, ledMode: 'default', players: buildPlayers(), ball: createBall(),
    nets: { left: createNetMesh('left'), right: createNetMesh('right') }, particles: [], stats: createStats(),
  };
  positionForKickoff(state, 'home');
  return state;
}

export function resetMatch(state, opts = {}) {
  if (typeof opts.modeIndex === 'number') state.modeIndex = opts.modeIndex;
  if (typeof opts.difficultyIndex === 'number') state.difficultyIndex = opts.difficultyIndex;
  if (typeof opts.formationIndex === 'number') state.formationIndex = opts.formationIndex;
  state.cupRound = typeof opts.cupRound === 'number' ? opts.cupRound : 0;
  state.awayClub = state.modeIndex === 2
    ? { ...TEAMS.away, ...CUP_OPPONENTS[state.cupRound % CUP_OPPONENTS.length] }
    : { ...TEAMS.away };

  Object.assign(state, {
    time: 0, clock: 0, half: 1, scoreHome: 0, scoreAway: 0, mentalityIndex: 1, shotCharge: 0, chargingShot: false,
    lastShotFlash: null, pressingActive: false, pressingId: -1, pressingTrap: null, overlappingRun: null,
    passTargetId: -1, passPreview: null, pendingPass: null, restartInfo: null, goalBanner: null,
    noticeText: state.modeIndex === 2 ? `SOLSTICE CUP · ROUND ${state.cupRound + 1}/3`
      : state.modeIndex === 1 ? 'GOLDEN GOAL · NEXT GOAL WINS' : `KICKOFF · ${FORMATIONS[state.formationIndex].label}`,
    noticeTimer: 1.9, hitStop: 0, shake: 0, crowdExcitement: 0.22, ledMode: 'default', stats: createStats(),
  });
  state.particles.length = 0;
  state.nets.left = createNetMesh('left');
  state.nets.right = createNetMesh('right');
  for (const p of state.players) {
    Object.assign(p, { stamina: STAMINA.max, exhausted: false, breathTimer: 0, goals: 0, passesCompleted: 0, tacklesWon: 0, celebrateSlide: false });
  }
  positionForKickoff(state, 'home');
}

export function positionForKickoff(state, kickoffTeam) {
  Object.assign(state, {
    kickoffTeam, phase: PHASE_KICKOFF, phaseTimer: MATCH_RULES.kickoffFreeze, chargingShot: false, shotCharge: 0,
    lastShotFlash: null, pendingPass: null, pressingActive: false, pressingId: -1, pressingTrap: null, overlappingRun: null,
  });
  resetBall(state.ball, PITCH.cx, PITCH.cy);

  for (const p of state.players) {
    const slot = getFormationSlot(p.team, p.role, p.team === 'home' ? state.formationIndex : 0);
    let x = PITCH.left + slot.x * PITCH.width;
    let y = PITCH.top + slot.y * PITCH.height;
    if (p.team === 'home') {
      x = Math.min(PITCH.cx - 26, x);
      if (p.role === 'ST') { x = kickoffTeam === 'home' ? PITCH.cx - 16 : PITCH.cx - 72; y = PITCH.cy; }
      else if (p.role === 'CM') { x = PITCH.cx - 102; y = PITCH.cy + 36; }
    } else {
      x = Math.max(PITCH.cx + 26, x);
      if (p.role === 'ST') { x = kickoffTeam === 'away' ? PITCH.cx + 16 : PITCH.cx + 72; y = PITCH.cy; }
      else if (p.role === 'CM') { x = PITCH.cx + 102; y = PITCH.cy - 36; }
    }
    Object.assign(p, {
      x, y, vx: 0, vy: 0, facing: p.team === 'home' ? 0 : Math.PI, holdTime: 0, pickupCooldown: 0,
      kickTimer: 0, tackleTimer: 0, tackleCooldown: 0, diveTimer: 0, diveCooldown: 0, celebrateSlide: false,
    });
  }
  state.controlledId = 6;
}

function estimateXG(shooter) {
  const dist = Math.hypot(targetGoalX(shooter.team) - shooter.x, PITCH.cy - shooter.y);
  const anglePenalty = Math.abs(shooter.y - PITCH.cy) / 260;
  return Math.max(0.05, Math.min(0.74, 0.8 * Math.exp(-dist / 185) * (1 - anglePenalty * 0.42)));
}

export function performShot(state, shooter, aimX, aimY, powerNorm, loftChip = false) {
  const gx = targetGoalX(shooter.team);
  let dx = aimX, dy = aimY;
  if (Math.hypot(dx, dy) < 0.15) { dx = gx - shooter.x; dy = PITCH.cy - shooter.y; }
  else {
    const toGX = gx - shooter.x, toGY = PITCH.cy - shooter.y;
    const gLen = Math.hypot(toGX, toGY) || 1, aLen = Math.hypot(dx, dy);
    if ((dx / aLen) * (toGX / gLen) + (dy / aLen) * (toGY / gLen) > 0.45) {
      dx = (dx / aLen) * 0.82 + (toGX / gLen) * 0.18;
      dy = (dy / aLen) * 0.82 + (toGY / gLen) * 0.18;
    }
  }
  const len = Math.hypot(dx, dy) || 1;
  let dirX = dx / len, dirY = dy / len;
  const penalty = staminaAccuracyPenalty(shooter);
  if (penalty > 0) {
    const j = state.rng.range(-penalty, penalty);
    const rx = dirX * Math.cos(j) - dirY * Math.sin(j);
    const ry = dirX * Math.sin(j) + dirY * Math.cos(j);
    dirX = rx; dirY = ry;
  }

  const p = Math.max(0.2, Math.min(1, powerNorm));
  const speed = loftChip ? PHYSICS.minShotSpeed + p * 170 : PHYSICS.minShotSpeed + p * (PHYSICS.maxShotSpeed - PHYSICS.minShotSpeed);
  const vz = loftChip ? 285 + p * 75 : 148 + p * 195;
  const inward = shooter.y > PITCH.cy ? 1 : -1;
  const spin = inward * (loftChip ? 0.24 : 0.4 + p * 0.52) * attackDirection(shooter.team);
  const xg = estimateXG(shooter);

  launchBall(state.ball, { vx: dirX * speed, vy: dirY * speed, vz, spin, kind: 'shot', team: shooter.team, playerId: shooter.id, xg });
  shooter.pickupCooldown = 0.34;
  shooter.kickTimer = 0.34;
  shooter.kickKind = 'shot';
  shooter.facing = Math.atan2(dirY, dirX);
  state.pendingPass = null;
  state.lastShotFlash = { playerId: shooter.id, power: p, timer: 0.45, aimAngle: Math.atan2(dirY, dirX) };

  const projectedY = shooter.y + state.ball.vy * Math.abs((gx - shooter.x) / (state.ball.vx || 1));
  const onTarget = state.ball.vx * attackDirection(shooter.team) > 80 && projectedY > GOAL.top - 12 && projectedY < GOAL.bottom + 12;
  if (shooter.team === 'home') { state.stats.homeShots += 1; state.stats.homeXG += xg; if (onTarget) state.stats.homeOnTarget += 1; }
  else { state.stats.awayShots += 1; state.stats.awayXG += xg; if (onTarget) state.stats.awayOnTarget += 1; }

  state.stats.shotsLog.push({
    team: shooter.team, x: shooter.x, y: shooter.y, targetY: Math.max(GOAL.top, Math.min(GOAL.bottom, projectedY)),
    goal: false, onTarget, xg, playerName: shooter.name, playerNumber: shooter.number,
  });
  state.crowdExcitement = Math.min(0.84, state.crowdExcitement + 0.18);
  state.shake = Math.max(state.shake, 3 + p * 4.5);
  spawnParticles(state, state.ball.x, state.ball.y, 16, {
    colors: ['#fbbf24', '#fef08a', '#f97316', '#ffffff'], speedMin: 65, speedMax: 205, lifeMin: 0.22, lifeMax: 0.52,
    sizeMin: 2.5, sizeMax: 5.5, gravity: 220, z: 6, vzMin: 45, vzMax: 135, shape: 'spark',
  });
  return SFX_SHOT;
}

function handleGoalScored(state, scoringTeam) {
  if (scoringTeam === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  const scorer = state.ball.lastTouchPlayerId !== null && state.players[state.ball.lastTouchPlayerId]
    ? state.players[state.ball.lastTouchPlayerId]
    : state.players.find((p) => p.team === scoringTeam && p.role === 'ST');
  const isOwn = scorer && scorer.team !== scoringTeam;
  if (scorer && !isOwn) { scorer.goals += 1; scorer.celebrateSlide = true; }
  for (let i = state.stats.shotsLog.length - 1; i >= 0; i--) {
    if (state.stats.shotsLog[i].team === scoringTeam) { state.stats.shotsLog[i].goal = true; break; }
  }

  const timeStamp = `${String(Math.floor(state.clock / 60)).padStart(2, '0')}:${String(Math.floor(state.clock % 60)).padStart(2, '0')}`;
  const club = scoringTeam === 'home' ? TEAMS.home : state.awayClub;
  const entry = {
    team: scoringTeam, clubCode: club.code, scorerId: scorer ? scorer.id : -1,
    scorerName: isOwn ? 'OWN GOAL' : scorer ? scorer.name : club.code,
    scorerNumber: isOwn ? '' : scorer ? `#${scorer.number}` : '',
    timeStamp, speedKmh: Math.max(68, Math.min(118, state.ball.lastShotSpeedKmh || 98)),
    xg: state.ball.lastShotXG > 0 ? state.ball.lastShotXG : 0.36,
    placement: state.ball.z > 22 && Math.abs(state.ball.y - PITCH.cy) > 20 ? 'RISING CURLER' : state.ball.z > 24 ? 'RISING STRIKE' : 'CLINICAL FINISH',
  };
  state.stats.goalLog.push(entry);
  Object.assign(state, {
    goalBanner: entry, phase: PHASE_GOAL, phaseTimer: MATCH_RULES.goalCelebrateDuration, hitStop: 0.08, shake: 7.2,
    crowdExcitement: 1.0, crowdWaveOriginX: scoringTeam === 'home' ? PITCH.right : PITCH.left, crowdWaveTime: 0,
    ledMode: scoringTeam === 'home' ? 'goal_home' : 'goal_away', chargingShot: false, shotCharge: 0,
    pendingPass: null, pressingActive: false, pressingTrap: null, overlappingRun: null,
  });
  impulseNet(scoringTeam === 'home' ? state.nets.right : state.nets.left, state.ball.y, state.ball.z, 340);
  spawnGoalCelebrationBursts(state, scoringTeam);
}

function scheduleRestart(state, outKind, outX, outY) {
  const lastTeam = state.ball.lastTouchTeam ?? 'away';
  let label = 'THROW-IN', takerTeam = lastTeam === 'home' ? 'away' : 'home';
  let rx = Math.max(PITCH.left + 26, Math.min(PITCH.right - 26, outX));
  let ry = Math.max(PITCH.top + 18, Math.min(PITCH.bottom - 18, outY));
  if (outKind === 'end_left') {
    if (lastTeam === 'home') { label = 'CORNER KICK'; takerTeam = 'away'; rx = PITCH.left + 16; ry = outY < PITCH.cy ? PITCH.top + 16 : PITCH.bottom - 16; }
    else { label = 'GOAL KICK'; takerTeam = 'home'; rx = PITCH.left + 54; ry = PITCH.cy; }
  } else if (outKind === 'end_right') {
    if (lastTeam === 'away') { label = 'CORNER KICK'; takerTeam = 'home'; rx = PITCH.right - 16; ry = outY < PITCH.cy ? PITCH.top + 16 : PITCH.bottom - 16; }
    else { label = 'GOAL KICK'; takerTeam = 'away'; rx = PITCH.right - 54; ry = PITCH.cy; }
  }
  Object.assign(state, {
    phase: PHASE_RESTART, phaseTimer: MATCH_RULES.restartDelay, restartInfo: { label, team: takerTeam, x: rx, y: ry },
    noticeText: `${label} · ${takerTeam === 'home' ? TEAMS.home.code : state.awayClub.code}`, noticeTimer: 1.1,
    chargingShot: false, shotCharge: 0, pendingPass: null,
  });
  resetBall(state.ball, rx, ry);
}

function applyRestartPlacement(state) {
  const info = state.restartInfo;
  if (!info) return;
  let taker = null, best = Infinity;
  for (const p of state.players) {
    if (p.team !== info.team) continue;
    if (info.label === 'GOAL KICK' && p.role === 'GK') { taker = p; break; }
    if (info.label !== 'GOAL KICK' && p.role === 'GK') continue;
    const d = Math.hypot(p.x - info.x, p.y - info.y);
    if (d < best) { best = d; taker = p; }
  }
  if (taker) {
    Object.assign(taker, { x: info.x, y: info.y, vx: 0, vy: 0 });
    Object.assign(state.ball, { ownerId: taker.id, lastTouchTeam: taker.team, lastTouchPlayerId: taker.id });
    if (taker.team === 'home' && taker.role !== 'GK') state.controlledId = taker.id;
  }
  state.restartInfo = null;
  state.phase = PHASE_PLAY;
}

function stepPlayerMovement(p, moveX, moveY, sprinting, pressing, hasBall, speedScale, dt) {
  if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
  if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
  if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  if (p.diveCooldown > 0) p.diveCooldown = Math.max(0, p.diveCooldown - dt);

  if (p.diveTimer > 0) {
    p.diveTimer = Math.max(0, p.diveTimer - dt);
    p.vx *= Math.exp(-5 * dt);
    p.vy = p.diveDirY * 225 * (p.diveTimer / 0.4);
    const cl = clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16);
    p.x = cl.x; p.y = cl.y;
    updatePlayerStamina(p, { sprinting: false, pressing: false, movingSpeed: 0 }, dt);
    return;
  }
  if (p.tackleTimer > 0) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    const surge = 325 * (0.45 + 0.55 * (p.tackleTimer / 0.3));
    p.vx = p.tackleDirX * surge; p.vy = p.tackleDirY * surge;
    const cl = clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16);
    p.x = cl.x; p.y = cl.y;
    return;
  }

  const len = Math.hypot(moveX, moveY);
  const nx = len > 0.05 ? moveX / len : 0, ny = len > 0.05 ? moveY / len : 0;
  const canSprint = sprinting && p.stamina > 4 && !p.exhausted;
  let maxSpd = (PHYSICS.baseSpeed + (canSprint ? PHYSICS.sprintBonus : 0)) * staminaSpeedFactor(p) * speedScale;
  if (hasBall) maxSpd *= PHYSICS.dribbleSpeedFactor;
  const mag = Math.min(1, len), accel = Math.min(1, 11.8 * dt);
  p.vx += (nx * maxSpd * mag - p.vx) * accel;
  p.vy += (ny * maxSpd * mag - p.vy) * accel;
  const cl = clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16);
  p.x = cl.x; p.y = cl.y;

  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 18) { p.facing = Math.atan2(p.vy, p.vx); p.stride += spd * dt * 0.1; }
  updatePlayerStamina(p, { sprinting: canSprint, pressing, movingSpeed: spd }, dt);
}

export function computeManOfTheMatch(state) {
  let best = state.players[6], bestScore = -1;
  for (const p of state.players) {
    const score = p.goals * 2.6 + p.passesCompleted * 0.14 + p.tacklesWon * 0.5 + (p.team === 'home' && state.scoreHome >= state.scoreAway ? 0.5 : 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return {
    number: best.number, name: best.name, team: best.team,
    clubCode: best.team === 'home' ? TEAMS.home.code : state.awayClub.code,
    rating: Math.min(9.8, Math.max(7.4, 7.1 + bestScore * 0.36)).toFixed(1),
  };
}

export function stepMatch(state, controls, dt, attractMode = false) {
  let sfx = SFX_NONE;
  state.time += dt;
  stepNetMesh(state.nets.left, dt);
  stepNetMesh(state.nets.right, dt);
  updateParticles(state, dt);

  if (state.noticeTimer > 0) state.noticeTimer = Math.max(0, state.noticeTimer - dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
  if (state.lastShotFlash && (state.lastShotFlash.timer -= dt) <= 0) state.lastShotFlash = null;
  state.crowdWaveTime += dt;
  state.crowdFlashTimer += dt;
  state.crowdExcitement = Math.max(0.2, state.crowdExcitement - dt * 0.085);

  if (state.hitStop > 0) { state.hitStop = Math.max(0, state.hitStop - dt); return sfx; }
  if (state.phase === PHASE_FULLTIME) return sfx;
  if (state.phase === PHASE_KICKOFF) {
    if ((state.phaseTimer -= dt) <= 0) { state.phase = PHASE_PLAY; sfx |= SFX_WHISTLE; }
    return sfx;
  }
  if (state.phase === PHASE_HALFTIME) {
    if ((state.phaseTimer -= dt) <= 0) {
      state.half = 2; state.noticeText = 'SECOND HALF KICKOFF'; state.noticeTimer = 1.6;
      for (const p of state.players) { p.stamina = Math.min(STAMINA.max, p.stamina + 28); p.exhausted = false; }
      positionForKickoff(state, 'away');
      sfx |= SFX_WHISTLE;
    }
    return sfx;
  }
  if (state.phase === PHASE_RESTART) {
    if ((state.phaseTimer -= dt) <= 0) applyRestartPlacement(state);
    return sfx;
  }
  if (state.phase === PHASE_GOAL) {
    stepBallPhysics(state.ball, state.nets, dt, false);
    const scoringTeam = state.goalBanner ? state.goalBanner.team : 'home';
    for (const p of state.players) {
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt * 0.45);
      if (p.team === scoringTeam && p.role !== 'GK') {
        const dx = (p.celebrateSlide ? Math.min(PITCH.right - 95, p.x + 55) : PITCH.cx + 120) - p.x;
        const dy = PITCH.top + 88 - p.y;
        const l = Math.hypot(dx, dy) || 1;
        p.x += (dx / l) * 62 * dt; p.y += (dy / l) * 62 * dt;
        p.stride += 9 * dt; p.celebratePhase += dt * 9.5;
      }
    }
    if ((state.phaseTimer -= dt) <= 0) {
      state.goalBanner = null; state.ledMode = 'default';
      if (!attractMode && state.modeIndex === 1) { state.phase = PHASE_FULLTIME; state.ledMode = 'fulltime'; sfx |= SFX_WHISTLE; }
      else positionForKickoff(state, scoringTeam === 'home' ? 'away' : 'home');
    }
    return sfx;
  }

  if (!attractMode) {
    state.clock += dt;
    if (state.modeIndex !== 1 && state.half === 1 && state.clock >= MATCH_RULES.halfDuration) {
      Object.assign(state, { clock: MATCH_RULES.halfDuration, phase: PHASE_HALFTIME, phaseTimer: MATCH_RULES.halftimePauseDuration, noticeText: 'HALF TIME', noticeTimer: MATCH_RULES.halftimePauseDuration, chargingShot: false, shotCharge: 0 });
      return sfx | SFX_WHISTLE;
    }
    if (state.modeIndex !== 1 && state.clock >= MATCH_RULES.fullDuration) {
      Object.assign(state, { clock: MATCH_RULES.fullDuration, phase: PHASE_FULLTIME, ledMode: 'fulltime', crowdExcitement: 0.88, chargingShot: false, shotCharge: 0 });
      return sfx | SFX_WHISTLE;
    }
  } else {
    state.clock = (state.clock + dt) % MATCH_RULES.fullDuration;
  }

  const diff = DIFFICULTIES[state.difficultyIndex] ?? DIFFICULTIES[1];
  if (state.ball.ownerId !== null && state.players[state.ball.ownerId]) {
    if (state.players[state.ball.ownerId].team === 'home') state.stats.homePossessionTime += dt;
    else state.stats.awayPossessionTime += dt;
  }

  if (!attractMode && controls) {
    if (controls.mentalitySelect !== null && controls.mentalitySelect !== state.mentalityIndex) {
      state.mentalityIndex = controls.mentalitySelect;
      state.noticeText = `TACTIC: ${MENTALITIES[state.mentalityIndex].label}`;
      state.noticeTimer = 1.15;
    }
    if (controls.formationCycle) {
      state.formationIndex = (state.formationIndex + 1) % FORMATIONS.length;
      const f = FORMATIONS[state.formationIndex];
      state.noticeText = `FORMATION: ${f.label} · ${f.desc.toUpperCase()}`;
      state.noticeTimer = 1.25;
    }
    if (controls.switchPressed && state.ball.ownerId !== state.controlledId) {
      const next = selectSwitchCandidate(state.players, state.ball, state.controlledId);
      if (next) state.controlledId = next.id;
    }
  }

  const owner = state.ball.ownerId !== null ? state.players[state.ball.ownerId] : null;
  if (!attractMode && owner && owner.team === 'home' && owner.role !== 'GK') state.controlledId = owner.id;
  const controlled = state.players[state.controlledId] ?? state.players[6];
  const homeHasBall = Boolean(owner && owner.team === 'home');
  const awayHasBall = Boolean(owner && owner.team === 'away');

  state.pressingActive = !attractMode && Boolean(controls && controls.pressHeld);
  if (state.pressingActive) {
    const presser = selectPresser('home', state.players, state.ball, controlled.id);
    state.pressingId = presser ? presser.id : -1;
    state.pressingTrap = computePressingTrap(state);
  } else {
    state.pressingId = -1;
    state.pressingTrap = null;
  }

  if (!attractMode && controls && owner && owner.id === controlled.id) {
    const ax = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimX : Math.cos(controlled.facing);
    const ay = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimY : Math.sin(controlled.facing);
    const mate = findBestPassTarget(controlled, state.players, ax, ay, false);
    state.passTargetId = mate ? mate.id : -1;
    state.passPreview = mate ? computeLeadPoint(controlled, mate, false) : null;
  } else {
    state.passTargetId = -1;
    state.passPreview = null;
  }
  state.overlappingRun = !attractMode ? computeOverlappingRunArrow(state) : null;

  if (!attractMode && controls) {
    const isCarrier = Boolean(owner && owner.id === controlled.id);
    const hasAim = Math.hypot(controls.aimX, controls.aimY) > 0.1;
    const hasMove = Math.hypot(controls.moveX, controls.moveY) > 0.1;
    const aimX = hasAim ? controls.aimX : hasMove ? controls.moveX : Math.cos(controlled.facing);
    const aimY = hasAim ? controls.aimY : hasMove ? controls.moveY : Math.sin(controlled.facing);

    if (isCarrier) {
      if (controls.passPressed || controls.throughPressed) {
        const through = Boolean(controls.throughPressed);
        const mate = findBestPassTarget(controlled, state.players, aimX, aimY, through);
        if (mate) sfx |= performPass(state, controlled, mate, through);
        else {
          const l = Math.hypot(aimX, aimY) || 1;
          const spd = through ? PHYSICS.throughSpeed : PHYSICS.passSpeed;
          launchBall(state.ball, { vx: (aimX / l) * spd, vy: (aimY / l) * spd, vz: through ? 205 : 24, kind: through ? 'through' : 'pass', team: 'home', playerId: controlled.id });
          controlled.pickupCooldown = 0.28; controlled.kickTimer = 0.24; sfx |= SFX_PASS;
        }
        state.chargingShot = false; state.shotCharge = 0;
      } else if (controls.shootHeld) {
        state.chargingShot = true;
        state.shotCharge = Math.min(1, state.shotCharge + dt / PHYSICS.chargeTimeMax);
        state.shotAimX = aimX; state.shotAimY = aimY;
      } else if (state.chargingShot) {
        sfx |= performShot(state, controlled, state.shotAimX, state.shotAimY, state.shotCharge, controls.chipHeld);
        state.chargingShot = false; state.shotCharge = 0;
      }
    } else {
      state.chargingShot = false; state.shotCharge = 0;
      if (controls.shootPressed) {
        const dx = hasMove ? controls.moveX : state.ball.x - controlled.x;
        const dy = hasMove ? controls.moveY : state.ball.y - controlled.y;
        sfx |= performSlideTackle(state, controlled, dx, dy);
      }
    }
  }

  const aiCtx = {
    diff, owner, homeHasBall, awayHasBall, attractMode,
    homeChaser: selectPresser('home', state.players, state.ball, attractMode ? -1 : controlled.id),
    awayChaser: selectPresser('away', state.players, state.ball, -1),
    stepMoveFn: stepPlayerMovement, performShotFn: performShot,
  };

  for (const p of state.players) {
    const isCarrier = state.ball.ownerId === p.id;
    p.holdTime = isCarrier ? p.holdTime + dt : 0;
    if (!attractMode && controls && p.id === controlled.id) {
      stepPlayerMovement(p, controls.moveX, controls.moveY, controls.sprintHeld, false, isCarrier, 1.03, dt);
    } else if (p.role === 'GK') {
      sfx |= stepGoalkeeper(p, state, diff, stepPlayerMovement, dt);
    } else {
      sfx |= stepAIPlayer(p, state, aiCtx, dt);
    }
  }

  // Soft silhouette separation.
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i], b = state.players[j];
      const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
      const minSep = PHYSICS.playerRadius * 1.92;
      if (dist > 0.01 && dist < minSep) {
        const push = (minSep - dist) * 0.5, nx = dx / dist, ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
  }

  const currentOwner = state.ball.ownerId !== null ? state.players[state.ball.ownerId] : null;
  if (currentOwner) {
    const lead = PHYSICS.playerRadius + 7.5;
    state.ball.x += (currentOwner.x + Math.cos(currentOwner.facing) * lead - state.ball.x) * Math.min(1, dt * 24);
    state.ball.y += (currentOwner.y + Math.sin(currentOwner.facing) * lead - state.ball.y) * Math.min(1, dt * 24);
    state.ball.z = 0; state.ball.vx = currentOwner.vx; state.ball.vy = currentOwner.vy; state.ball.vz = 0;
    state.ball.rollAngle += Math.hypot(currentOwner.vx, currentOwner.vy) * dt * 0.1;
    if (state.ball.trail.length > 0) state.ball.trail.shift();
    sfx |= resolveBallChallenges(state, currentOwner, attractMode);
  } else {
    const result = stepBallPhysics(state.ball, state.nets, dt, true);
    if (result.events & BALL_EVENT_BOUNCE) sfx |= SFX_BOUNCE;
    if (result.events & BALL_EVENT_POST) {
      sfx |= SFX_POST; state.shake = Math.max(state.shake, 7.5); state.crowdExcitement = Math.min(0.92, state.crowdExcitement + 0.28);
      spawnParticles(state, state.ball.x, state.ball.y, 18, { colors: ['#ffffff', '#fef08a', '#fbbf24'], speedMin: 80, speedMax: 215, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 2.5, sizeMax: 5, gravity: 260, z: state.ball.z, vzMin: 40, vzMax: 120, shape: 'spark' });
    }
    if (result.events & BALL_EVENT_GOAL_HOME) { handleGoalScored(state, 'home'); return sfx | SFX_GOAL; }
    if (result.events & BALL_EVENT_GOAL_AWAY) { handleGoalScored(state, 'away'); return sfx | SFX_GOAL; }
    if (result.events & BALL_EVENT_OUT) { scheduleRestart(state, result.outKind, result.outX, result.outY); return sfx | SFX_WHISTLE; }

    for (const p of state.players) {
      if (p.pickupCooldown > 0) continue;
      const maxZ = p.role === 'GK' ? (p.diveTimer > 0 ? 34 : 25) : 24;
      const reach = p.role === 'GK' ? (p.diveTimer > 0 ? 27 : 22) : PHYSICS.controlRadius;
      if (Math.hypot(p.x - state.ball.x, p.y - state.ball.y) < reach && state.ball.z <= maxZ) {
        if (p.role === 'GK') { const ps = tryGoalkeeperParry(p, state); if (ps) { sfx |= ps; break; } }
        if (state.pendingPass && state.pendingPass.team === p.team && state.pendingPass.fromId !== p.id) {
          const passer = state.players[state.pendingPass.fromId];
          recordCompletedPass(state, passer, p);
          if (passer) passer.passesCompleted += 1;
        }
        state.pendingPass = null;
        Object.assign(state.ball, { ownerId: p.id, lastTouchTeam: p.team, lastTouchPlayerId: p.id, z: 0, vz: 0 });
        if (!attractMode && p.team === 'home' && p.role !== 'GK') state.controlledId = p.id;
        break;
      }
    }
  }
  return sfx;
}
