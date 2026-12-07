// Core 5v5 match state machine: kickoff, live play, passing, through-balls,
// charged rising/curved shots, pressing, tackles, restarts, celebrations,
// crowd reactions, halftime/fulltime match end, and live match statistics.

import {
  CUP_OPPONENTS,
  DIFFICULTIES,
  GOAL,
  MATCH_RULES,
  MENTALITIES,
  PHYSICS,
  PITCH,
  TEAMS,
} from './config.js';
import {
  BALL_EVENT_BOUNCE,
  BALL_EVENT_GOAL_AWAY,
  BALL_EVENT_GOAL_HOME,
  BALL_EVENT_OUT,
  BALL_EVENT_POST,
  createBall,
  createNetMesh,
  impulseNet,
  launchBall,
  resetBall,
  stepBallPhysics,
  stepNetMesh,
} from './ball.js';
import {
  spendTackleStamina,
  STAMINA,
  staminaAccuracyPenalty,
  staminaSpeedFactor,
  updatePlayerStamina,
} from './stamina.js';
import {
  attackDirection,
  clampToPitch,
  computeFormationTarget,
  computeGoalkeeperPlan,
  computeLeadPoint,
  decideAIBallAction,
  findBestPassTarget,
  ownGoalX,
  selectPresser,
  selectSwitchCandidate,
  targetGoalX,
} from './tactics.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

export const SFX_NONE = 0;
export const SFX_PASS = 1;
export const SFX_SHOT = 2;
export const SFX_POST = 4;
export const SFX_GOAL = 8;
export const SFX_WHISTLE = 16;
export const SFX_TACKLE = 32;
export const SFX_SAVE = 64;
export const SFX_BOUNCE = 128;

function buildPlayers() {
  const list = [];
  let id = 0;
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    for (const slot of team.roster) {
      list.push({
        id: id++,
        team: teamKey,
        number: slot.number,
        name: slot.name,
        role: slot.role,
        hair: slot.hair,
        skin: slot.skin,
        homeX: slot.homeX,
        homeY: slot.homeY,
        x: PITCH.left + slot.homeX * PITCH.width,
        y: PITCH.top + slot.homeY * PITCH.height,
        vx: 0,
        vy: 0,
        facing: teamKey === 'home' ? 0 : Math.PI,
        stride: 0,
        stamina: STAMINA.max,
        exhausted: false,
        breathTimer: 0,
        holdTime: 0,
        pickupCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        tackleDirX: 0,
        tackleDirY: 0,
        diveTimer: 0,
        diveCooldown: 0,
        diveDirY: 0,
        celebratePhase: 0,
      });
    }
  }
  return list;
}

function createStats() {
  return {
    homePossessionTime: 0,
    awayPossessionTime: 0,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homePasses: 0,
    homePassAttempts: 0,
    awayPasses: 0,
    awayPassAttempts: 0,
    homeTackles: 0,
    awayTackles: 0,
    homeXG: 0,
    awayXG: 0,
    goalLog: [],
  };
}

export function createMatch(rng) {
  const players = buildPlayers();
  const state = {
    rng,
    time: 0,
    clock: 0,
    half: 1,
    phase: PHASE_KICKOFF,
    phaseTimer: MATCH_RULES.kickoffFreeze,
    modeIndex: 0, // 0 quick, 1 golden goal, 2 cup
    difficultyIndex: 1, // 0 rookie, 1 pro, 2 legend
    mentalityIndex: 1, // 0 defend, 1 balanced, 2 attack
    cupRound: 0,
    awayClub: { ...TEAMS.away },
    scoreHome: 0,
    scoreAway: 0,
    kickoffTeam: 'home',
    controlledId: 4, // home ST (#9 SORA)
    pressingId: -1,
    pressingActive: false,
    passTargetId: -1,
    passPreview: null,
    shotCharge: 0,
    chargingShot: false,
    shotAimX: 1,
    shotAimY: 0,
    pendingPass: null,
    restartInfo: null,
    goalBanner: null,
    noticeText: '',
    noticeTimer: 0,
    hitStop: 0,
    shake: 0,
    cameraZoom: 1,
    cameraFocusX: PITCH.cx,
    cameraFocusY: PITCH.cy,
    crowdExcitement: 0.18,
    crowdWaveOriginX: PITCH.cx,
    crowdWaveTime: 0,
    crowdFlashTimer: 0,
    ledMode: 'default', // 'default' | 'goal_home' | 'goal_away' | 'fulltime'
    players,
    ball: createBall(),
    nets: {
      left: createNetMesh('left'),
      right: createNetMesh('right'),
    },
    particles: [],
    stats: createStats(),
  };

  positionForKickoff(state, 'home');
  return state;
}

export function resetMatch(state, opts = {}) {
  if (typeof opts.modeIndex === 'number') state.modeIndex = opts.modeIndex;
  if (typeof opts.difficultyIndex === 'number') state.difficultyIndex = opts.difficultyIndex;
  if (typeof opts.cupRound === 'number') state.cupRound = opts.cupRound;
  else state.cupRound = 0;

  if (state.modeIndex === 2) {
    const opp = CUP_OPPONENTS[state.cupRound % CUP_OPPONENTS.length];
    state.awayClub = { ...TEAMS.away, ...opp };
  } else {
    state.awayClub = { ...TEAMS.away };
  }

  state.time = 0;
  state.clock = 0;
  state.half = 1;
  state.scoreHome = 0;
  state.scoreAway = 0;
  state.mentalityIndex = 1;
  state.shotCharge = 0;
  state.chargingShot = false;
  state.pressingActive = false;
  state.pressingId = -1;
  state.passTargetId = -1;
  state.passPreview = null;
  state.pendingPass = null;
  state.restartInfo = null;
  state.goalBanner = null;
  state.noticeText = state.modeIndex === 2
    ? `SOLSTICE CUP · ROUND ${state.cupRound + 1}/3`
    : state.modeIndex === 1
      ? 'GOLDEN GOAL · NEXT GOAL WINS'
      : 'FIRST HALF KICKOFF';
  state.noticeTimer = 1.9;
  state.hitStop = 0;
  state.shake = 0;
  state.cameraZoom = 1;
  state.cameraFocusX = PITCH.cx;
  state.cameraFocusY = PITCH.cy;
  state.crowdExcitement = 0.22;
  state.ledMode = 'default';
  state.particles.length = 0;
  state.stats = createStats();
  state.nets.left = createNetMesh('left');
  state.nets.right = createNetMesh('right');

  for (const p of state.players) {
    p.stamina = STAMINA.max;
    p.exhausted = false;
    p.breathTimer = 0;
  }

  positionForKickoff(state, 'home');
}

export function positionForKickoff(state, kickoffTeam) {
  state.kickoffTeam = kickoffTeam;
  state.phase = PHASE_KICKOFF;
  state.phaseTimer = MATCH_RULES.kickoffFreeze;
  state.chargingShot = false;
  state.shotCharge = 0;
  state.pendingPass = null;
  state.pressingActive = false;
  state.pressingId = -1;
  resetBall(state.ball, PITCH.cx, PITCH.cy);

  for (const p of state.players) {
    let x = PITCH.left + p.homeX * PITCH.width;
    let y = PITCH.top + p.homeY * PITCH.height;
    // Keep both teams cleanly on their own halves at kickoff.
    if (p.team === 'home') {
      x = Math.min(PITCH.cx - 28, x);
      if (p.role === 'ST') {
        x = kickoffTeam === 'home' ? PITCH.cx - 16 : PITCH.cx - 72;
        y = PITCH.cy;
      } else if (p.role === 'CM') {
        x = PITCH.cx - 108;
        y = PITCH.cy + 42;
      }
    } else {
      x = Math.max(PITCH.cx + 28, x);
      if (p.role === 'ST') {
        x = kickoffTeam === 'away' ? PITCH.cx + 16 : PITCH.cx + 72;
        y = PITCH.cy;
      } else if (p.role === 'CM') {
        x = PITCH.cx + 108;
        y = PITCH.cy - 42;
      }
    }
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.holdTime = 0;
    p.pickupCooldown = 0;
    p.tackleTimer = 0;
    p.tackleCooldown = 0;
    p.diveTimer = 0;
    p.diveCooldown = 0;
  }

  state.controlledId = 4; // Home ST
}

export function spawnParticles(state, x, y, count, opts) {
  const {
    colors = ['#ffffff'],
    speedMin = 40,
    speedMax = 160,
    lifeMin = 0.35,
    lifeMax = 0.9,
    sizeMin = 2.5,
    sizeMax = 5.5,
    gravity = 160,
    z = 4,
    vzMin = 40,
    vzMax = 140,
    shape = 'circle',
  } = opts;
  for (let i = 0; i < count; i++) {
    const angle = state.rng.range(0, Math.PI * 2);
    const spd = state.rng.range(speedMin, speedMax);
    state.particles.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      vz: state.rng.range(vzMin, vzMax),
      life: state.rng.range(lifeMin, lifeMax),
      maxLife: lifeMax,
      size: state.rng.range(sizeMin, sizeMax),
      color: state.rng.pick(colors),
      gravity,
      shape,
      rot: state.rng.range(0, Math.PI * 2),
      vrot: state.rng.range(-8, 8),
    });
  }
  if (state.particles.length > 260) {
    state.particles.splice(0, state.particles.length - 260);
  }
}

export function spawnGoalCelebrationBursts(state, scoringTeam) {
  const palette = scoringTeam === 'home' ? TEAMS.home.crowdColors : state.awayClub.crowdColors;
  const gx = scoringTeam === 'home' ? PITCH.right - 6 : PITCH.left + 6;
  spawnParticles(state, gx, state.ball.y, 56, {
    colors: palette,
    speedMin: 85,
    speedMax: 255,
    lifeMin: 1.1,
    lifeMax: 2.3,
    sizeMin: 5,
    sizeMax: 9,
    gravity: 120,
    z: 32,
    vzMin: 130,
    vzMax: 280,
    shape: 'confetti',
  });

  // Confetti cannons erupting from the celebrating supporter end stands!
  const standX = scoringTeam === 'home' ? 78 : 1202;
  for (let k = 0; k < 3; k++) {
    const sy = 200 + k * 160;
    spawnParticles(state, standX, sy, 26, {
      colors: palette,
      speedMin: 95,
      speedMax: 240,
      lifeMin: 1.2,
      lifeMax: 2.4,
      sizeMin: 5,
      sizeMax: 8.5,
      gravity: 95,
      z: 38,
      vzMin: 120,
      vzMax: 240,
      shape: 'confetti',
    });
  }
}

function estimateXG(shooter) {
  const gx = targetGoalX(shooter.team);
  const dist = Math.hypot(gx - shooter.x, PITCH.cy - shooter.y);
  const anglePenalty = Math.abs(shooter.y - PITCH.cy) / 260;
  return Math.max(0.04, Math.min(0.72, 0.78 * Math.exp(-dist / 175) * (1 - anglePenalty * 0.45)));
}

export function performPass(state, passer, receiver, throughMode = false) {
  const lead = computeLeadPoint(passer, receiver, throughMode);
  const dx = lead.x - passer.x;
  const dy = lead.y - passer.y;
  const dist = Math.hypot(dx, dy) || 1;
  const baseSpeed = throughMode ? PHYSICS.throughSpeed : PHYSICS.passSpeed;
  const speed = Math.max(300, Math.min(baseSpeed + dist * 0.35, 585));
  const vz = throughMode ? Math.min(265, 145 + dist * 0.28) : 22;
  const spin = throughMode ? (dy > 0 ? -0.32 : 0.32) : 0;

  launchBall(state.ball, {
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed,
    vz,
    spin,
    kind: throughMode ? 'through' : 'pass',
    team: passer.team,
    playerId: passer.id,
  });

  passer.pickupCooldown = 0.28;
  passer.facing = Math.atan2(dy, dx);
  state.pendingPass = { team: passer.team, fromId: passer.id, toId: receiver.id };

  if (passer.team === 'home') {
    state.stats.homePassAttempts += 1;
    if (receiver.role !== 'GK') state.controlledId = receiver.id;
  } else {
    state.stats.awayPassAttempts += 1;
  }

  spawnParticles(state, state.ball.x, state.ball.y, 7, {
    colors: ['#e2e8f0', '#93c5fd'],
    speedMin: 35,
    speedMax: 110,
    lifeMin: 0.2,
    lifeMax: 0.4,
    sizeMin: 2,
    sizeMax: 4,
    gravity: 200,
    z: 3,
    vzMin: 20,
    vzMax: 70,
  });

  return SFX_PASS;
}

export function performShot(state, shooter, aimX, aimY, powerNorm, loftChip = false) {
  const gx = targetGoalX(shooter.team);
  let dx = aimX;
  let dy = aimY;
  if (Math.hypot(dx, dy) < 0.15) {
    dx = gx - shooter.x;
    dy = PITCH.cy - shooter.y;
  } else {
    // Subtle magnetic goal-frame assist when aiming generally toward the opposing goal.
    const toGoalX = gx - shooter.x;
    const toGoalY = PITCH.cy - shooter.y;
    const gLen = Math.hypot(toGoalX, toGoalY) || 1;
    const aLen = Math.hypot(dx, dy);
    const dot = (dx / aLen) * (toGoalX / gLen) + (dy / aLen) * (toGoalY / gLen);
    if (dot > 0.45) {
      dx = dx / aLen * 0.82 + (toGoalX / gLen) * 0.18;
      dy = dy / aLen * 0.82 + (toGoalY / gLen) * 0.18;
    }
  }

  const len = Math.hypot(dx, dy) || 1;
  let dirX = dx / len;
  let dirY = dy / len;

  // Fatigue widens shot variance slightly — rewards smart stamina management!
  const penalty = staminaAccuracyPenalty(shooter);
  if (penalty > 0) {
    const jitter = state.rng.range(-penalty, penalty);
    const cos = Math.cos(jitter);
    const sin = Math.sin(jitter);
    const rx = dirX * cos - dirY * sin;
    const ry = dirX * sin + dirY * cos;
    dirX = rx;
    dirY = ry;
  }

  const p = Math.max(0.18, Math.min(1, powerNorm));
  const speed = loftChip
    ? PHYSICS.minShotSpeed + p * 165
    : PHYSICS.minShotSpeed + p * (PHYSICS.maxShotSpeed - PHYSICS.minShotSpeed);

  // Rising trajectory: medium/high charge climbs cleanly toward the upper 90 under the crossbar.
  const vz = loftChip
    ? 275 + p * 75
    : 112 + p * 162;

  // In-swinging Magnus curler bending gracefully inside the far post!
  const inwardBias = shooter.y > PITCH.cy ? 1 : -1;
  const spin = loftChip
    ? inwardBias * 0.22 * attackDirection(shooter.team)
    : inwardBias * (0.30 + p * 0.44) * attackDirection(shooter.team);

  launchBall(state.ball, {
    vx: dirX * speed,
    vy: dirY * speed,
    vz,
    spin,
    kind: 'shot',
    team: shooter.team,
    playerId: shooter.id,
  });

  shooter.pickupCooldown = 0.34;
  shooter.facing = Math.atan2(dirY, dirX);
  state.pendingPass = null;

  // Track shot, on-target projection, and xG.
  const xg = estimateXG(shooter);
  const timeToGoal = Math.abs((gx - shooter.x) / (state.ball.vx || 1));
  const projectedY = shooter.y + state.ball.vy * timeToGoal;
  const headedTowardGoal = state.ball.vx * attackDirection(shooter.team) > 80;
  const onTarget = headedTowardGoal && projectedY > GOAL.top - 12 && projectedY < GOAL.bottom + 12;

  if (shooter.team === 'home') {
    state.stats.homeShots += 1;
    state.stats.homeXG += xg;
    if (onTarget) state.stats.homeOnTarget += 1;
  } else {
    state.stats.awayShots += 1;
    state.stats.awayXG += xg;
    if (onTarget) state.stats.awayOnTarget += 1;
  }

  state.crowdExcitement = Math.min(0.82, state.crowdExcitement + 0.16);
  state.shake = Math.max(state.shake, 3 + p * 4.5);

  spawnParticles(state, state.ball.x, state.ball.y, 14, {
    colors: ['#fbbf24', '#fef08a', '#f97316', '#ffffff'],
    speedMin: 60,
    speedMax: 195,
    lifeMin: 0.22,
    lifeMax: 0.5,
    sizeMin: 2.5,
    sizeMax: 5.5,
    gravity: 220,
    z: 6,
    vzMin: 40,
    vzMax: 130,
  });

  return SFX_SHOT;
}

export function performSlideTackle(state, player, dirX, dirY) {
  if (player.tackleTimer > 0 || player.tackleCooldown > 0) return SFX_NONE;
  const len = Math.hypot(dirX, dirY);
  const tx = len > 0.1 ? dirX / len : Math.cos(player.facing);
  const ty = len > 0.1 ? dirY / len : Math.sin(player.facing);

  player.tackleTimer = 0.28;
  player.tackleCooldown = 0.72;
  player.tackleDirX = tx;
  player.tackleDirY = ty;
  player.facing = Math.atan2(ty, tx);
  spendTackleStamina(player);

  spawnParticles(state, player.x, player.y, 12, {
    colors: ['#4ade80', '#22c55e', '#78350f', '#dcfce7'],
    speedMin: 35,
    speedMax: 120,
    lifeMin: 0.25,
    lifeMax: 0.55,
    sizeMin: 2.5,
    sizeMax: 5,
    gravity: 260,
    z: 2,
    vzMin: 30,
    vzMax: 95,
  });

  return SFX_TACKLE;
}

function handleGoalScored(state, scoringTeam) {
  if (scoringTeam === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;

  const scorer =
    state.ball.lastTouchPlayerId !== null && state.players[state.ball.lastTouchPlayerId]
      ? state.players[state.ball.lastTouchPlayerId]
      : state.players.find((p) => p.team === scoringTeam && p.role === 'ST');

  const isOwnGoal = scorer && scorer.team !== scoringTeam;
  const minutes = Math.floor(state.clock / 60);
  const seconds = Math.floor(state.clock % 60);
  const timeStamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const club = scoringTeam === 'home' ? TEAMS.home : state.awayClub;

  const entry = {
    team: scoringTeam,
    clubCode: club.code,
    scorerName: isOwnGoal ? 'OWN GOAL' : scorer ? scorer.name : club.code,
    scorerNumber: isOwnGoal ? '' : scorer ? `#${scorer.number}` : '',
    timeStamp,
    speedKmh: Math.max(58, Math.min(118, state.ball.lastShotSpeedKmh || 88)),
    placement:
      state.ball.z > 24 && Math.abs(state.ball.y - PITCH.cy) > 26
        ? 'TOP CORNER'
        : state.ball.z > 26
          ? 'RISING STRIKE'
          : 'CLINICAL FINISH',
  };

  state.stats.goalLog.push(entry);
  state.goalBanner = entry;
  state.phase = PHASE_GOAL;
  state.phaseTimer = MATCH_RULES.goalCelebrateDuration;
  state.hitStop = 0.085;
  state.shake = 6.5;
  state.cameraZoom = 1.0;
  state.cameraFocusX = PITCH.cx;
  state.cameraFocusY = PITCH.cy;
  state.crowdExcitement = 1.0;
  state.crowdWaveOriginX = scoringTeam === 'home' ? PITCH.right : PITCH.left;
  state.crowdWaveTime = 0;
  state.ledMode = scoringTeam === 'home' ? 'goal_home' : 'goal_away';
  state.chargingShot = false;
  state.shotCharge = 0;
  state.pendingPass = null;

  // Immediate net ripple impulse even before backwall hit so goal frames look explosive.
  impulseNet(scoringTeam === 'home' ? state.nets.right : state.nets.left, state.ball.y, state.ball.z, 250);
  spawnGoalCelebrationBursts(state, scoringTeam);
}

function scheduleRestart(state, outKind, outX, outY) {
  const lastTeam = state.ball.lastTouchTeam ?? 'away';
  const receivingTeam = lastTeam === 'home' ? 'away' : 'home';
  let label = 'THROW-IN';
  let rx = Math.max(PITCH.left + 26, Math.min(PITCH.right - 26, outX));
  let ry = Math.max(PITCH.top + 18, Math.min(PITCH.bottom - 18, outY));
  let takerTeam = receivingTeam;

  if (outKind === 'end_left') {
    if (lastTeam === 'home') {
      label = 'CORNER KICK';
      takerTeam = 'away';
      rx = PITCH.left + 16;
      ry = outY < PITCH.cy ? PITCH.top + 16 : PITCH.bottom - 16;
    } else {
      label = 'GOAL KICK';
      takerTeam = 'home';
      rx = PITCH.left + 54;
      ry = PITCH.cy;
    }
  } else if (outKind === 'end_right') {
    if (lastTeam === 'away') {
      label = 'CORNER KICK';
      takerTeam = 'home';
      rx = PITCH.right - 16;
      ry = outY < PITCH.cy ? PITCH.top + 16 : PITCH.bottom - 16;
    } else {
      label = 'GOAL KICK';
      takerTeam = 'away';
      rx = PITCH.right - 54;
      ry = PITCH.cy;
    }
  }

  state.phase = PHASE_RESTART;
  state.phaseTimer = MATCH_RULES.restartDelay;
  state.restartInfo = { label, team: takerTeam, x: rx, y: ry };
  state.noticeText = `${label} · ${takerTeam === 'home' ? TEAMS.home.code : state.awayClub.code}`;
  state.noticeTimer = 1.1;
  state.chargingShot = false;
  state.shotCharge = 0;
  state.pendingPass = null;
  resetBall(state.ball, rx, ry);
}

function applyRestartPlacement(state) {
  const info = state.restartInfo;
  if (!info) return;
  let taker = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team !== info.team) continue;
    if (info.label === 'GOAL KICK' && p.role === 'GK') {
      taker = p;
      break;
    }
    if (info.label !== 'GOAL KICK' && p.role === 'GK') continue;
    const d = Math.hypot(p.x - info.x, p.y - info.y);
    if (d < bestDist) {
      bestDist = d;
      taker = p;
    }
  }
  if (taker) {
    taker.x = info.x;
    taker.y = info.y;
    taker.vx = 0;
    taker.vy = 0;
    state.ball.ownerId = taker.id;
    state.ball.lastTouchTeam = taker.team;
    state.ball.lastTouchPlayerId = taker.id;
    if (taker.team === 'home' && taker.role !== 'GK') {
      state.controlledId = taker.id;
    }
  }
  state.restartInfo = null;
  state.phase = PHASE_PLAY;
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vz -= pt.gravity * dt;
    pt.z += pt.vz * dt;
    if (pt.z < 0) {
      pt.z = 0;
      pt.vz = -pt.vz * 0.35;
      pt.vx *= 0.68;
      pt.vy *= 0.68;
    }
    pt.rot += pt.vrot * dt;
  }
}

function stepPlayerMovement(p, moveX, moveY, sprinting, pressing, hasBall, speedScale, dt) {
  if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
  if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  if (p.diveCooldown > 0) p.diveCooldown = Math.max(0, p.diveCooldown - dt);

  if (p.diveTimer > 0) {
    p.diveTimer = Math.max(0, p.diveTimer - dt);
    p.vx *= Math.exp(-5 * dt);
    p.vy = p.diveDirY * 210 * (p.diveTimer / 0.36);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const clamped = clampToPitch(p.x, p.y, 16);
    p.x = clamped.x;
    p.y = clamped.y;
    updatePlayerStamina(p, { sprinting: false, pressing: false, movingSpeed: 0 }, dt);
    return;
  }

  if (p.tackleTimer > 0) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    const surge = 310 * (0.45 + 0.55 * (p.tackleTimer / 0.28));
    p.vx = p.tackleDirX * surge;
    p.vy = p.tackleDirY * surge;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const clamped = clampToPitch(p.x, p.y, 16);
    p.x = clamped.x;
    p.y = clamped.y;
    return;
  }

  const len = Math.hypot(moveX, moveY);
  const nx = len > 0.05 ? moveX / len : 0;
  const ny = len > 0.05 ? moveY / len : 0;
  const mag = Math.min(1, len);

  const canSprint = sprinting && p.stamina > 4 && !p.exhausted;
  let maxSpd = (PHYSICS.baseSpeed + (canSprint ? PHYSICS.sprintBonus : 0)) * staminaSpeedFactor(p) * speedScale;
  if (hasBall) maxSpd *= PHYSICS.dribbleSpeedFactor;

  const targetVx = nx * maxSpd * mag;
  const targetVy = ny * maxSpd * mag;
  const accel = 11.5;
  p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
  p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const clamped = clampToPitch(p.x, p.y, 16);
  p.x = clamped.x;
  p.y = clamped.y;

  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 18) {
    p.facing = Math.atan2(p.vy, p.vx);
    p.stride += spd * dt * 0.095;
  }

  updatePlayerStamina(p, { sprinting: canSprint, pressing, movingSpeed: spd }, dt);
}

/**
 * Advance the match simulation by one fixed step (`dt`).
 * `controls` is null when running AI vs AI (attract title screen or demo).
 */
export function stepMatch(state, controls, dt, attractMode = false) {
  let sfx = SFX_NONE;
  state.time += dt;

  // Step spring-mesh goal nets and particles even during hit-stop!
  stepNetMesh(state.nets.left, dt);
  stepNetMesh(state.nets.right, dt);
  updateParticles(state, dt);

  if (state.noticeTimer > 0) state.noticeTimer = Math.max(0, state.noticeTimer - dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
  state.crowdWaveTime += dt;
  state.crowdFlashTimer += dt;
  state.crowdExcitement = Math.max(0.18, state.crowdExcitement - dt * 0.085);

  // Keep broadcast wide framing centered so both goals and all four stands stay cleanly framed.
  state.cameraZoom = 1.0;
  state.cameraFocusX = PITCH.cx;
  state.cameraFocusY = PITCH.cy;

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return sfx;
  }

  // Handle non-playing match phases.
  if (state.phase === PHASE_FULLTIME) {
    return sfx;
  }

  if (state.phase === PHASE_KICKOFF) {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = PHASE_PLAY;
      sfx |= SFX_WHISTLE;
    }
    return sfx;
  }

  if (state.phase === PHASE_HALFTIME) {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      state.noticeText = 'SECOND HALF KICKOFF';
      state.noticeTimer = 1.6;
      // Refresh 25% stamina at halftime!
      for (const p of state.players) {
        p.stamina = Math.min(STAMINA.max, p.stamina + 25);
        p.exhausted = false;
      }
      positionForKickoff(state, 'away');
      sfx |= SFX_WHISTLE;
    }
    return sfx;
  }

  if (state.phase === PHASE_RESTART) {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      applyRestartPlacement(state);
    }
    return sfx;
  }

  if (state.phase === PHASE_GOAL) {
    stepBallPhysics(state.ball, state.nets, dt, false);
    // Celebrating players jog joyfully with raised arms.
    const scoringTeam = state.goalBanner ? state.goalBanner.team : 'home';
    for (const p of state.players) {
      if (p.team === scoringTeam && p.role !== 'GK') {
        const towardCenterX = PITCH.cx - p.x;
        const towardCenterY = PITCH.top + 80 - p.y;
        const len = Math.hypot(towardCenterX, towardCenterY) || 1;
        p.x += (towardCenterX / len) * 65 * dt;
        p.y += (towardCenterY / len) * 65 * dt;
        p.stride += 8 * dt;
        p.celebratePhase += dt * 9;
      }
    }
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.goalBanner = null;
      state.ledMode = 'default';
      // Golden Goal mode ends immediately on first goal!
      if (!attractMode && state.modeIndex === 1) {
        state.phase = PHASE_FULLTIME;
        state.ledMode = 'fulltime';
        sfx |= SFX_WHISTLE;
      } else {
        const nextKickoff = scoringTeam === 'home' ? 'away' : 'home';
        positionForKickoff(state, nextKickoff);
      }
    }
    return sfx;
  }

  // PHASE_PLAY: Advance match clock.
  if (!attractMode) {
    state.clock += dt;
    if (state.modeIndex !== 1 && state.half === 1 && state.clock >= MATCH_RULES.halfDuration) {
      state.clock = MATCH_RULES.halfDuration;
      state.phase = PHASE_HALFTIME;
      state.phaseTimer = MATCH_RULES.halftimePauseDuration;
      state.noticeText = 'HALF TIME';
      state.noticeTimer = MATCH_RULES.halftimePauseDuration;
      state.chargingShot = false;
      state.shotCharge = 0;
      sfx |= SFX_WHISTLE;
      return sfx;
    }
    if (state.modeIndex !== 1 && state.clock >= MATCH_RULES.fullDuration) {
      state.clock = MATCH_RULES.fullDuration;
      state.phase = PHASE_FULLTIME;
      state.ledMode = 'fulltime';
      state.crowdExcitement = 0.85;
      state.chargingShot = false;
      state.shotCharge = 0;
      sfx |= SFX_WHISTLE;
      return sfx;
    }
  } else {
    state.clock = (state.clock + dt) % MATCH_RULES.fullDuration;
  }

  const diff = DIFFICULTIES[state.difficultyIndex] ?? DIFFICULTIES[1];

  // Track live possession time.
  if (state.ball.ownerId !== null && state.players[state.ball.ownerId]) {
    if (state.players[state.ball.ownerId].team === 'home') state.stats.homePossessionTime += dt;
    else state.stats.awayPossessionTime += dt;
  }

  // Handle player tactical switching & mentality changes from human input.
  if (!attractMode && controls) {
    if (controls.mentalitySelect !== null && controls.mentalitySelect !== state.mentalityIndex) {
      state.mentalityIndex = controls.mentalitySelect;
      state.noticeText = `TACTIC: ${MENTALITIES[state.mentalityIndex].label}`;
      state.noticeTimer = 1.15;
    }
    if (controls.switchPressed && state.ball.ownerId !== state.controlledId) {
      const next = selectSwitchCandidate(state.players, state.ball, state.controlledId);
      if (next) state.controlledId = next.id;
    }
  }

  // Determine active human-controlled player and teammate presser.
  const owner = state.ball.ownerId !== null ? state.players[state.ball.ownerId] : null;
  if (!attractMode && owner && owner.team === 'home' && owner.role !== 'GK') {
    state.controlledId = owner.id;
  }
  const controlled = state.players[state.controlledId] ?? state.players[4];

  const homeHasBall = owner && owner.team === 'home';
  const awayHasBall = owner && owner.team === 'away';

  // Active Team Press (`F` / Right-Click while out of possession).
  state.pressingActive = !attractMode && Boolean(controls && controls.pressHeld) && !homeHasBall;
  if (state.pressingActive) {
    const presser = selectPresser('home', state.players, state.ball, controlled.id);
    state.pressingId = presser ? presser.id : -1;
  } else {
    state.pressingId = -1;
  }

  // Evaluate live passing preview when human holds the ball.
  if (!attractMode && controls && owner && owner.id === controlled.id) {
    const aimX = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimX : Math.cos(controlled.facing);
    const aimY = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimY : Math.sin(controlled.facing);
    const mate = findBestPassTarget(controlled, state.players, aimX, aimY, false);
    state.passTargetId = mate ? mate.id : -1;
    state.passPreview = mate ? computeLeadPoint(controlled, mate, false) : null;
  } else {
    state.passTargetId = -1;
    state.passPreview = null;
  }

  // Process human actions (Pass, Through-Ball, Charged Shot, Tackle).
  if (!attractMode && controls) {
    const isCarrier = owner && owner.id === controlled.id;
    const aimX = Math.hypot(controls.aimX, controls.aimY) > 0.1
      ? controls.aimX
      : Math.hypot(controls.moveX, controls.moveY) > 0.1
        ? controls.moveX
        : Math.cos(controlled.facing);
    const aimY = Math.hypot(controls.aimX, controls.aimY) > 0.1
      ? controls.aimY
      : Math.hypot(controls.moveX, controls.moveY) > 0.1
        ? controls.moveY
        : Math.sin(controlled.facing);

    if (isCarrier) {
      if (controls.passPressed) {
        const mate = findBestPassTarget(controlled, state.players, aimX, aimY, false);
        if (mate) {
          sfx |= performPass(state, controlled, mate, false);
        } else {
          // Crisp driven pass along aim vector if no teammate matched.
          const len = Math.hypot(aimX, aimY) || 1;
          launchBall(state.ball, {
            vx: (aimX / len) * PHYSICS.passSpeed,
            vy: (aimY / len) * PHYSICS.passSpeed,
            vz: 24,
            kind: 'pass',
            team: 'home',
            playerId: controlled.id,
          });
          controlled.pickupCooldown = 0.28;
          sfx |= SFX_PASS;
        }
        state.chargingShot = false;
        state.shotCharge = 0;
      } else if (controls.throughPressed) {
        const mate = findBestPassTarget(controlled, state.players, aimX, aimY, true);
        if (mate) {
          sfx |= performPass(state, controlled, mate, true);
        } else {
          const len = Math.hypot(aimX, aimY) || 1;
          launchBall(state.ball, {
            vx: (aimX / len) * PHYSICS.throughSpeed,
            vy: (aimY / len) * PHYSICS.throughSpeed,
            vz: 195,
            kind: 'through',
            team: 'home',
            playerId: controlled.id,
          });
          controlled.pickupCooldown = 0.28;
          sfx |= SFX_PASS;
        }
        state.chargingShot = false;
        state.shotCharge = 0;
      } else if (controls.shootHeld) {
        state.chargingShot = true;
        state.shotCharge = Math.min(1, state.shotCharge + dt / PHYSICS.chargeTimeMax);
        state.shotAimX = aimX;
        state.shotAimY = aimY;
      } else if (state.chargingShot && !controls.shootHeld) {
        sfx |= performShot(state, controlled, state.shotAimX, state.shotAimY, state.shotCharge, controls.chipHeld);
        state.chargingShot = false;
        state.shotCharge = 0;
      }
    } else {
      state.chargingShot = false;
      state.shotCharge = 0;
      if (controls.shootPressed) {
        const toBallX = state.ball.x - controlled.x;
        const toBallY = state.ball.y - controlled.y;
        const dirX = Math.hypot(controls.moveX, controls.moveY) > 0.15 ? controls.moveX : toBallX;
        const dirY = Math.hypot(controls.moveX, controls.moveY) > 0.15 ? controls.moveY : toBallY;
        sfx |= performSlideTackle(state, controlled, dirX, dirY);
      }
    }
  }

  // Pick AI chasers (1 per team for loose/defending ball pursuit so teammates don't clump!).
  const homeChaser = selectPresser('home', state.players, state.ball, attractMode ? -1 : controlled.id);
  const awayChaser = selectPresser('away', state.players, state.ball, -1);

  // Step every player (human controlled + 9 AI players).
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    const isCarrier = state.ball.ownerId === p.id;
    if (isCarrier) p.holdTime += dt;
    else p.holdTime = 0;

    // Human controlled outfield player.
    if (!attractMode && controls && p.id === controlled.id) {
      stepPlayerMovement(
        p,
        controls.moveX,
        controls.moveY,
        controls.sprintHeld,
        false,
        isCarrier,
        1.02,
        dt
      );
      continue;
    }

    // Goalkeepers.
    if (p.role === 'GK') {
      if (isCarrier) {
        const action = decideAIBallAction(p, state, diff);
        if (action.type === 'pass' && action.target) {
          sfx |= performPass(state, p, action.target, false);
        } else if (action.type === 'clear') {
          launchBall(state.ball, {
            vx: action.dirX * 520,
            vy: action.dirY * 520,
            vz: 210,
            kind: 'clear',
            team: p.team,
            playerId: p.id,
          });
          p.pickupCooldown = 0.4;
          sfx |= SFX_SHOT;
        }
        stepPlayerMovement(p, 0, 0, false, false, true, 0.85, dt);
      } else {
        const plan = computeGoalkeeperPlan(p, state.ball, diff);
        if (plan.shouldDive) {
          p.diveTimer = 0.36;
          p.diveCooldown = 0.85;
          p.diveDirY = plan.diveDirY;
          p.facing = p.team === 'home' ? 0 : Math.PI;
        }
        const dx = plan.targetX - p.x;
        const dy = plan.targetY - p.y;
        const d = Math.hypot(dx, dy);
        stepPlayerMovement(
          p,
          d > 6 ? dx / d : 0,
          d > 6 ? dy / d : 0,
          d > 48,
          false,
          false,
          0.95 * diff.gkReflex + 0.1,
          dt
        );
      }
      continue;
    }

    // AI ball carrier (away team, or home team during attract mode).
    if (isCarrier) {
      const action = decideAIBallAction(p, state, diff);
      if (action.type === 'shoot') {
        sfx |= performShot(state, p, action.aimX, action.aimY, action.power, false);
      } else if (action.type === 'pass' && action.target) {
        sfx |= performPass(state, p, action.target, false);
      } else if (action.type === 'through' && action.target) {
        sfx |= performPass(state, p, action.target, true);
      } else if (action.type === 'dribble') {
        stepPlayerMovement(p, action.moveX, action.moveY, action.sprint, false, true, diff.aiSpeed, dt);
        continue;
      }
      stepPlayerMovement(p, 0, 0, false, false, false, diff.aiSpeed, dt);
      continue;
    }

    // AI off-ball movement: active team press, loose-ball pursuit, or tactical formation shape!
    const isHumanPressingHelper = p.id === state.pressingId;
    const isAwayDefenderPressing =
      p.team === 'away' &&
      !awayHasBall &&
      awayChaser &&
      awayChaser.id === p.id;
    const isHomeAttractChaser =
      attractMode &&
      p.team === 'home' &&
      !homeHasBall &&
      homeChaser &&
      homeChaser.id === p.id;

    if (isHumanPressingHelper || isAwayDefenderPressing || isHomeAttractChaser) {
      const targetX = state.ball.x + state.ball.vx * 0.14;
      const targetY = state.ball.y + state.ball.vy * 0.14;
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const shouldSprint = d > 65 && p.stamina > 26;
      stepPlayerMovement(
        p,
        dx / d,
        dy / d,
        shouldSprint,
        true,
        false,
        p.team === 'home' ? 0.99 : diff.aiSpeed,
        dt
      );

      // AI defender tackle attempt if right next to opposing carrier.
      if (owner && owner.team !== p.team && d < 32 && p.tackleCooldown <= 0 && state.rng.next() < 0.045 * diff.aiReaction) {
        sfx |= performSlideTackle(state, p, dx, dy);
      }
    } else {
      const anchor = computeFormationTarget(p, state);
      const dx = anchor.x - p.x;
      const dy = anchor.y - p.y;
      const d = Math.hypot(dx, dy);
      const mag = d > 12 ? Math.min(1, d / 56) : 0;
      const runSprint = d > 135 && p.stamina > 45;
      stepPlayerMovement(
        p,
        d > 1 ? (dx / d) * mag : 0,
        d > 1 ? (dy / d) * mag : 0,
        runSprint,
        false,
        false,
        p.team === 'home' ? 0.96 : diff.aiSpeed * 0.95,
        dt
      );
    }
  }

  // Soft player-to-player body separation (keeps silhouettes clean and readable).
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      const a = state.players[i];
      const b = state.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minSep = PHYSICS.playerRadius * 1.9;
      if (dist > 0.01 && dist < minSep) {
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Ball possession, dribbling, tackling, goalkeeper saves, and 3D flight!
  const currentOwner = state.ball.ownerId !== null ? state.players[state.ball.ownerId] : null;
  if (currentOwner) {
    // Keep ball smoothly tucked at the dribbler's leading foot.
    const leadDist = PHYSICS.playerRadius + 7.5;
    const targetBx = currentOwner.x + Math.cos(currentOwner.facing) * leadDist;
    const targetBy = currentOwner.y + Math.sin(currentOwner.facing) * leadDist;
    state.ball.x += (targetBx - state.ball.x) * Math.min(1, dt * 24);
    state.ball.y += (targetBy - state.ball.y) * Math.min(1, dt * 24);
    state.ball.z = 0;
    state.ball.vx = currentOwner.vx;
    state.ball.vy = currentOwner.vy;
    state.ball.vz = 0;
    state.ball.rollAngle += Math.hypot(currentOwner.vx, currentOwner.vy) * dt * 0.1;
    if (state.ball.trail.length > 0) state.ball.trail.shift();

    // Check opponents challenging/tackling the ball carrier.
    for (let i = 0; i < state.players.length; i++) {
      const opp = state.players[i];
      if (opp.team === currentOwner.team || opp.pickupCooldown > 0) continue;
      const d = Math.hypot(opp.x - state.ball.x, opp.y - state.ball.y);
      const reach = opp.tackleTimer > 0 ? PHYSICS.tackleReach : PHYSICS.controlRadius * 0.86;
      if (d < reach) {
        const winChance = opp.tackleTimer > 0 ? 0.85 : 0.22;
        if (opp.tackleTimer > 0 || state.rng.next() < winChance) {
          currentOwner.pickupCooldown = 0.62;
          state.ball.ownerId = opp.id;
          state.ball.lastTouchTeam = opp.team;
          state.ball.lastTouchPlayerId = opp.id;
          if (opp.team === 'home') state.stats.homeTackles += 1;
          else state.stats.awayTackles += 1;
          if (!attractMode && opp.team === 'home' && opp.role !== 'GK') {
            state.controlledId = opp.id;
          }
          state.chargingShot = false;
          state.shotCharge = 0;
          sfx |= SFX_TACKLE;
          break;
        }
      }
    }
  } else {
    // Free ball in 3D motion!
    const result = stepBallPhysics(state.ball, state.nets, dt, true);
    if (result.events & BALL_EVENT_BOUNCE) sfx |= SFX_BOUNCE;
    if (result.events & BALL_EVENT_POST) {
      sfx |= SFX_POST;
      state.shake = Math.max(state.shake, 7.5);
      state.crowdExcitement = Math.min(0.92, state.crowdExcitement + 0.28);
      spawnParticles(state, state.ball.x, state.ball.y, 16, {
        colors: ['#ffffff', '#fef08a', '#fbbf24'],
        speedMin: 80,
        speedMax: 210,
        lifeMin: 0.25,
        lifeMax: 0.5,
        sizeMin: 2.5,
        sizeMax: 5,
        gravity: 260,
        z: state.ball.z,
        vzMin: 40,
        vzMax: 120,
      });
    }
    if (result.events & BALL_EVENT_GOAL_HOME) {
      handleGoalScored(state, 'home');
      return sfx | SFX_GOAL;
    }
    if (result.events & BALL_EVENT_GOAL_AWAY) {
      handleGoalScored(state, 'away');
      return sfx | SFX_GOAL;
    }
    if (result.events & BALL_EVENT_OUT) {
      scheduleRestart(state, result.outKind, result.outX, result.outY);
      return sfx | SFX_WHISTLE;
    }

    // Check goalkeeper diving saves & outfield ball interceptions/traps.
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.pickupCooldown > 0) continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      const maxReachZ = p.role === 'GK' ? (p.diveTimer > 0 ? 34 : 25) : 24;
      const reachXY = p.role === 'GK' ? (p.diveTimer > 0 ? 27 : 22) : PHYSICS.controlRadius;

      if (d < reachXY && state.ball.z <= maxReachZ) {
        const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
        // Goalkeeper parries blistering shots or catches routine ones!
        if (p.role === 'GK' && ballSpeed > 340 && state.ball.lastTouchTeam !== p.team) {
          const deflectX = attackDirection(p.team) * 220;
          const deflectY = (p.y < state.ball.y ? 1 : -1) * state.rng.range(140, 240);
          launchBall(state.ball, {
            vx: deflectX,
            vy: deflectY,
            vz: 140,
            kind: 'clear',
            team: p.team,
            playerId: p.id,
          });
          p.pickupCooldown = 0.35;
          state.noticeText = `SAVE! ${p.name}`;
          state.noticeTimer = 1.05;
          state.crowdExcitement = Math.min(0.88, state.crowdExcitement + 0.25);
          state.shake = Math.max(state.shake, 5);
          sfx |= SFX_SAVE;
          break;
        }

        // Clean trap / reception!
        if (state.pendingPass && state.pendingPass.team === p.team && state.pendingPass.fromId !== p.id) {
          if (p.team === 'home') state.stats.homePasses += 1;
          else state.stats.awayPasses += 1;
        }
        state.pendingPass = null;
        state.ball.ownerId = p.id;
        state.ball.lastTouchTeam = p.team;
        state.ball.lastTouchPlayerId = p.id;
        state.ball.z = 0;
        state.ball.vz = 0;
        if (!attractMode && p.team === 'home' && p.role !== 'GK') {
          state.controlledId = p.id;
        }
        break;
      }
    }
  }

  return sfx;
}
