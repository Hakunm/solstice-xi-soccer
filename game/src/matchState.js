// Core 7v7 match state machine: kickoff, live play, rising/curved shots, set pieces,
// bench substitutions, instant replay capture/playback, penalty shootouts, and MOTM rating.

import { CUP_OPPONENTS, DIFFICULTIES, FORMATIONS, GOAL, MATCH_RULES, MENTALITIES, PHYSICS, PITCH, TEAMS } from './config.js';
import {
  BALL_EVENT_BOUNCE, BALL_EVENT_GOAL_AWAY, BALL_EVENT_GOAL_HOME, BALL_EVENT_OUT, BALL_EVENT_POST,
  createBall, createNetMesh, impulseNet, launchBall, resetBall, stepBallPhysics, stepNetMesh,
} from './ballPhysics.js';
import { commentOnEvent, createCommentaryState, formatMatchClock, formatMatchMinute, updateLiveCommentary } from './commentary.js';
import { SFX_BOUNCE, SFX_GOAL, SFX_NONE, SFX_PASS, SFX_POST, SFX_SHOT, SFX_WHISTLE, spawnGoalCelebrationBursts, spawnParticles, updateParticles } from './crowdAndAudio.js';
import { stepAIPlayer } from './aiController.js';
import { stepGoalkeeper, tryGoalkeeperParry } from './goalkeeper.js';
import { computeLeadPoint, findBestPassTarget, performPass, recordCompletedPass } from './passing.js';
import { computePressingTrap, performSlideTackle, resolveBallChallenges, selectPresser } from './pressing.js';
import { captureReplayFrame, createReplayBuffer, startGoalReplay, stepReplayPlayback, stopGoalReplay } from './replay.js';
import { applySetPiecePlacement, createPenaltyState, PHASE_PENALTIES, scheduleSetPiece, setupPenaltyShootout, stepPenaltyShootout } from './setPieces.js';
import { STAMINA, staminaAccuracyPenalty, staminaSpeedFactor, updatePlayerStamina } from './stamina.js';
import { applyFreshLegsBonus, createBenchState, performSubstitution } from './substitutions.js';
import { attackDirection, clampToPitch, computeOverlappingRunArrow, getFormationSlot, selectSwitchCandidate, targetGoalX } from './tactics.js';

export const PHASE_KICKOFF = 'kickoff', PHASE_PLAY = 'play', PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart', PHASE_HALFTIME = 'halftime', PHASE_FULLTIME = 'fulltime';
export { PHASE_PENALTIES };

function buildPlayers() {
  const list = []; let id = 0;
  for (const tk of ['home', 'away']) for (const s of TEAMS[tk].roster) {
    const c = getFormationSlot(tk, s.role, 0);
    list.push({ id: id++, team: tk, ...s, x: PITCH.left + c.x * PITCH.width, y: PITCH.top + c.y * PITCH.height, vx: 0, vy: 0, facing: tk === 'home' ? 0 : Math.PI, stride: 0, stamina: STAMINA.max, exhausted: false, breathTimer: 0, holdTime: 0, pickupCooldown: 0, kickTimer: 0, kickKind: 'pass', tackleTimer: 0, tackleCooldown: 0, tackleDirX: 0, tackleDirY: 0, diveTimer: 0, diveCooldown: 0, diveDirY: 0, celebratePhase: 0, celebrateSlide: false, isSub: false, freshLegsTimer: 0, goals: 0, passesCompleted: 0, tacklesWon: 0 });
  }
  return list;
}

const createStats = () => ({ homePossessionTime: 0, awayPossessionTime: 0, homeShots: 0, awayShots: 0, homeOnTarget: 0, awayOnTarget: 0, homePasses: 0, homePassAttempts: 0, awayPasses: 0, awayPassAttempts: 0, homeTackles: 0, awayTackles: 0, homePressRecoveries: 0, awayPressRecoveries: 0, homeXG: 0, awayXG: 0, goalLog: [], shotsLog: [], passLinks: [] });

export function createMatch(rng) {
  const s = { rng, time: 0, clock: 0, half: 1, phase: PHASE_KICKOFF, phaseTimer: MATCH_RULES.kickoffFreeze, modeIndex: 0, difficultyIndex: 1, mentalityIndex: 1, formationIndex: 0, cupRound: 0, awayClub: { ...TEAMS.away }, scoreHome: 0, scoreAway: 0, penaltyWin: null, kickoffTeam: 'home', controlledId: 6, pressingId: -1, pressingActive: false, pressingTrap: null, overlappingRun: null, passTargetId: -1, passPreview: null, shotCharge: 0, chargingShot: false, lastShotFlash: null, shotAimX: 1, shotAimY: 0, pendingPass: null, restartInfo: null, goalBanner: null, noticeText: '', noticeTimer: 0, hitStop: 0, shake: 0, crowdExcitement: 0.22, crowdWaveOriginX: PITCH.cx, crowdWaveTime: 0, crowdFlashTimer: 0, ledMode: 'default', players: buildPlayers(), ball: createBall(), nets: { left: createNetMesh('left'), right: createNetMesh('right') }, particles: [], stats: createStats(), commentary: createCommentaryState(), bench: createBenchState(), replay: createReplayBuffer(), replayView: null, penalties: createPenaltyState() };
  positionForKickoff(s, 'home'); return s;
}

export function resetMatch(s, o = {}) {
  if (typeof o.modeIndex === 'number') s.modeIndex = o.modeIndex;
  if (typeof o.difficultyIndex === 'number') s.difficultyIndex = o.difficultyIndex;
  if (typeof o.formationIndex === 'number') s.formationIndex = o.formationIndex;
  s.cupRound = typeof o.cupRound === 'number' ? o.cupRound : 0;
  s.awayClub = s.modeIndex === 2 ? { ...TEAMS.away, ...CUP_OPPONENTS[s.cupRound % CUP_OPPONENTS.length] } : { ...TEAMS.away };
  Object.assign(s, { time: 0, clock: 0, half: 1, scoreHome: 0, scoreAway: 0, penaltyWin: null, mentalityIndex: 1, shotCharge: 0, chargingShot: false, lastShotFlash: null, pressingActive: false, pressingId: -1, pressingTrap: null, overlappingRun: null, passTargetId: -1, passPreview: null, pendingPass: null, restartInfo: null, goalBanner: null, noticeText: s.modeIndex === 2 ? `SOLSTICE CUP · ROUND ${s.cupRound + 1}/3` : s.modeIndex === 1 ? 'GOLDEN GOAL · NEXT GOAL WINS' : `KICKOFF · ${FORMATIONS[s.formationIndex].label}`, noticeTimer: 1.8, hitStop: 0, shake: 0, crowdExcitement: 0.22, ledMode: 'default', stats: createStats(), commentary: createCommentaryState(), bench: createBenchState(), replay: createReplayBuffer(), replayView: null, penalties: createPenaltyState() });
  s.particles.length = 0; s.nets.left = createNetMesh('left'); s.nets.right = createNetMesh('right');
  buildPlayers().forEach((fp, i) => Object.assign(s.players[i], fp));
  if (s.modeIndex === 3) { setupPenaltyShootout(s); return; }
  positionForKickoff(s, 'home'); commentOnEvent(s, 'kickoff');
}

export function positionForKickoff(s, kickoffTeam) {
  Object.assign(s, {
    kickoffTeam, phase: PHASE_KICKOFF, phaseTimer: MATCH_RULES.kickoffFreeze, chargingShot: false, shotCharge: 0,
    lastShotFlash: null, pendingPass: null, pressingActive: false, pressingId: -1, pressingTrap: null, overlappingRun: null,
  });
  resetBall(s.ball, PITCH.cx, PITCH.cy);
  for (const p of s.players) {
    const sl = getFormationSlot(p.team, p.role, p.team === 'home' ? s.formationIndex : 0);
    let x = PITCH.left + sl.x * PITCH.width, y = PITCH.top + sl.y * PITCH.height;
    if (p.team === 'home') {
      x = Math.min(PITCH.cx - 26, x);
      if (p.role === 'ST') { x = kickoffTeam === 'home' ? PITCH.cx - 16 : PITCH.cx - 72; y = PITCH.cy; }
      else if (p.role === 'CM') { x = PITCH.cx - 102; y = PITCH.cy + 36; }
    } else {
      x = Math.max(PITCH.cx + 26, x);
      if (p.role === 'ST') { x = kickoffTeam === 'away' ? PITCH.cx + 16 : PITCH.cx + 72; y = PITCH.cy; }
      else if (p.role === 'CM') { x = PITCH.cx + 102; y = PITCH.cy - 36; }
    }
    Object.assign(p, { x, y, vx: 0, vy: 0, facing: p.team === 'home' ? 0 : Math.PI, holdTime: 0, pickupCooldown: 0, kickTimer: 0, tackleTimer: 0, tackleCooldown: 0, diveTimer: 0, diveCooldown: 0, celebrateSlide: false });
  }
  s.controlledId = 6;
}

export function performShot(s, sh, ax, ay, pNorm, chip = false) {
  const gx = targetGoalX(sh.team);
  let dx = ax, dy = ay;
  if (Math.hypot(dx, dy) < 0.15) { dx = gx - sh.x; dy = PITCH.cy - sh.y; }
  else {
    const tgx = gx - sh.x, tgy = PITCH.cy - sh.y, gl = Math.hypot(tgx, tgy) || 1, al = Math.hypot(dx, dy);
    if ((dx / al) * (tgx / gl) + (dy / al) * (tgy / gl) > 0.45) { dx = (dx / al) * 0.82 + (tgx / gl) * 0.18; dy = (dy / al) * 0.82 + (tgy / gl) * 0.18; }
  }
  const len = Math.hypot(dx, dy) || 1;
  let dirX = dx / len, dirY = dy / len;
  const pen = staminaAccuracyPenalty(sh);
  if (pen > 0) { const j = s.rng.range(-pen, pen); [dirX, dirY] = [dirX * Math.cos(j) - dirY * Math.sin(j), dirX * Math.sin(j) + dirY * Math.cos(j)]; }

  const p = Math.max(0.2, Math.min(1, pNorm));
  const spd = chip ? PHYSICS.minShotSpeed + p * 170 : PHYSICS.minShotSpeed + p * (PHYSICS.maxShotSpeed - PHYSICS.minShotSpeed);
  const vz = chip ? 285 + p * 75 : 148 + p * 195;
  const spin = (sh.y > PITCH.cy ? 1 : -1) * (chip ? 0.24 : 0.4 + p * 0.52) * attackDirection(sh.team);
  const xg = Math.max(0.05, Math.min(0.74, 0.8 * Math.exp(-Math.hypot(gx - sh.x, PITCH.cy - sh.y) / 185) * (1 - (Math.abs(sh.y - PITCH.cy) / 260) * 0.42)));

  launchBall(s.ball, { vx: dirX * spd, vy: dirY * spd, vz, spin, kind: 'shot', team: sh.team, playerId: sh.id, xg });
  Object.assign(sh, { pickupCooldown: 0.34, kickTimer: 0.34, kickKind: 'shot', facing: Math.atan2(dirY, dirX) });
  s.pendingPass = null; s.lastShotFlash = { playerId: sh.id, power: p, timer: 0.45, aimAngle: Math.atan2(dirY, dirX) };

  const py = sh.y + s.ball.vy * Math.abs((gx - sh.x) / (s.ball.vx || 1));
  const onT = s.ball.vx * attackDirection(sh.team) > 80 && py > GOAL.top - 12 && py < GOAL.bottom + 12;
  if (sh.team === 'home') { s.stats.homeShots += 1; s.stats.homeXG += xg; if (onT) s.stats.homeOnTarget += 1; }
  else { s.stats.awayShots += 1; s.stats.awayXG += xg; if (onT) s.stats.awayOnTarget += 1; }
  s.stats.shotsLog.push({ team: sh.team, x: sh.x, y: sh.y, targetY: Math.max(GOAL.top, Math.min(GOAL.bottom, py)), goal: false, onTarget: onT, xg, playerName: sh.name, playerNumber: sh.number });
  s.crowdExcitement = Math.min(0.84, s.crowdExcitement + 0.18); s.shake = Math.max(s.shake, 3 + p * 4.5);
  commentOnEvent(s, 'shot', { playerName: sh.name, power: p, chip });
  spawnParticles(s, s.ball.x, s.ball.y, 18, { colors: ['#fbbf24', '#fef08a', '#f97316', '#fff', '#4ade80'], speedMin: 65, speedMax: 215, lifeMin: 0.24, lifeMax: 0.56, sizeMin: 2.5, sizeMax: 5.5, gravity: 220, z: 6, vzMin: 48, vzMax: 145, shape: 'spark' });
  return SFX_SHOT;
}

export function computeManOfTheMatch(s) {
  let best = s.players[6], bestSc = -1;
  for (const p of s.players) {
    const sc = p.goals * 2.6 + p.passesCompleted * 0.14 + p.tacklesWon * 0.5 + (p.team === 'home' && s.scoreHome >= s.scoreAway ? 0.5 : 0);
    if (sc > bestSc) { bestSc = sc; best = p; }
  }
  return { number: best.number, name: best.name, team: best.team, clubCode: best.team === 'home' ? TEAMS.home.code : s.awayClub.code, rating: Math.min(9.8, Math.max(7.4, 7.1 + bestSc * 0.36)).toFixed(1) };
}

function handleGoalScored(s, team) {
  if (team === 'home') s.scoreHome += 1; else s.scoreAway += 1;
  const sc = s.ball.lastTouchPlayerId !== null && s.players[s.ball.lastTouchPlayerId] ? s.players[s.ball.lastTouchPlayerId] : s.players.find((p) => p.team === team && p.role === 'ST');
  const own = sc && sc.team !== team;
  if (sc && !own) { sc.goals += 1; sc.celebrateSlide = true; if (sc.isSub && s.bench) s.bench.subGoals += 1; }
  for (let i = s.stats.shotsLog.length - 1; i >= 0; i--) if (s.stats.shotsLog[i].team === team) { s.stats.shotsLog[i].goal = true; break; }
  const club = team === 'home' ? TEAMS.home : s.awayClub, kmh = Math.max(68, Math.min(118, s.ball.lastShotSpeedKmh || 98));
  const entry = {
    team, clubCode: club.code, scorerId: sc ? sc.id : -1, scorerName: own ? 'OWN GOAL' : sc ? sc.name : club.code,
    scorerNumber: own ? '' : sc ? `#${sc.number}` : '', timeStamp: formatMatchClock(s.clock), minuteLabel: formatMatchMinute(s.clock),
    speedKmh: kmh, xg: s.ball.lastShotXG > 0 ? s.ball.lastShotXG : 0.36,
    placement: s.ball.z > 22 && Math.abs(s.ball.y - PITCH.cy) > 20 ? 'TOP-CORNER CURLER' : s.ball.z > 24 ? 'RISING STRIKE' : 'CLINICAL FINISH',
  };
  s.stats.goalLog.push(entry);
  if (s.replay) s.replay.available = true;
  Object.assign(s, {
    goalBanner: entry, phase: PHASE_GOAL, phaseTimer: MATCH_RULES.goalCelebrateDuration, hitStop: 0.08, shake: 7.4,
    crowdExcitement: 1, crowdWaveOriginX: team === 'home' ? PITCH.right : PITCH.left, crowdWaveTime: 0,
    ledMode: team === 'home' ? 'goal_home' : 'goal_away', chargingShot: false, shotCharge: 0, pendingPass: null, pressingActive: false, pressingTrap: null, overlappingRun: null,
  });
  impulseNet(team === 'home' ? s.nets.right : s.nets.left, s.ball.y, s.ball.z, 345);
  spawnGoalCelebrationBursts(s, team);
  commentOnEvent(s, 'goal', { playerName: entry.scorerName, speedKmh: kmh });
}

function stepMove(p, mx, my, spr, prs, hb, sc, dt, s) {
  p.pickupCooldown = Math.max(0, p.pickupCooldown - dt); p.kickTimer = Math.max(0, p.kickTimer - dt);
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt); p.diveCooldown = Math.max(0, p.diveCooldown - dt);
  p.freshLegsTimer = Math.max(0, p.freshLegsTimer - dt);
  if (p.diveTimer > 0) {
    p.diveTimer = Math.max(0, p.diveTimer - dt); p.vx *= Math.exp(-5 * dt); p.vy = p.diveDirY * 225 * (p.diveTimer / 0.4);
    Object.assign(p, clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16));
    updatePlayerStamina(p, { sprinting: false, pressing: false, movingSpeed: 0 }, dt); return;
  }
  if (p.tackleTimer > 0) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt); const sg = 325 * (0.45 + 0.55 * (p.tackleTimer / 0.3));
    p.vx = p.tackleDirX * sg; p.vy = p.tackleDirY * sg; Object.assign(p, clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16)); return;
  }
  const len = Math.hypot(mx, my), nx = len > 0.05 ? mx / len : 0, ny = len > 0.05 ? my / len : 0;
  const canS = spr && p.stamina > 4 && !p.exhausted;
  let maxS = (PHYSICS.baseSpeed + (canS ? PHYSICS.sprintBonus : 0)) * staminaSpeedFactor(p) * applyFreshLegsBonus(p) * sc;
  if (hb) maxS *= PHYSICS.dribbleSpeedFactor;
  const acc = Math.min(1, 11.8 * dt), ovx = p.vx, ovy = p.vy;
  p.vx += (nx * maxS * Math.min(1, len) - p.vx) * acc; p.vy += (ny * maxS * Math.min(1, len) - p.vy) * acc;
  Object.assign(p, clampToPitch(p.x + p.vx * dt, p.y + p.vy * dt, 16));
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > 18) { p.facing = Math.atan2(p.vy, p.vx); p.stride += spd * dt * 0.1; }
  if (s && canS && spd > 180 && Math.hypot(p.vx - ovx, p.vy - ovy) > 22 && s.rng.next() < 0.25) {
    spawnParticles(s, p.x, p.y + 10, 2, { colors: ['#4ade80', '#bbf7d0', '#854d0e'], speedMin: 18, speedMax: 58, lifeMin: 0.18, lifeMax: 0.36, sizeMin: 2, sizeMax: 3.6, gravity: 200, z: 1, vzMin: 15, vzMax: 48 });
  }
  updatePlayerStamina(p, { sprinting: canS, pressing: prs, movingSpeed: spd }, dt);
}

export function stepMatch(s, controls, dt, attractMode = false) {
  let sfx = SFX_NONE;
  s.time += dt; stepNetMesh(s.nets.left, dt); stepNetMesh(s.nets.right, dt); updateParticles(s, dt); updateLiveCommentary(s, dt);
  s.noticeTimer = Math.max(0, s.noticeTimer - dt); s.shake = Math.max(0, s.shake - dt * 28);
  if (s.lastShotFlash && (s.lastShotFlash.timer -= dt) <= 0) s.lastShotFlash = null;
  s.crowdWaveTime += dt; s.crowdFlashTimer += dt; s.crowdExcitement = Math.max(0.22, s.crowdExcitement - dt * 0.085);

  if (s.replay?.active) {
    if (controls && (controls.shootPressed || controls.replayPressed)) { stopGoalReplay(s); s.replayView = null; }
    else { s.replayView = stepReplayPlayback(s, dt); if (s.replayView) return sfx; }
  } else s.replayView = null;

  if (s.phase === PHASE_PENALTIES) return stepPenaltyShootout(s, controls, dt);
  if (s.hitStop > 0) { s.hitStop = Math.max(0, s.hitStop - dt); return sfx; }
  if (s.phase === PHASE_FULLTIME) return sfx;
  if (s.phase === PHASE_KICKOFF) { if ((s.phaseTimer -= dt) <= 0) { s.phase = PHASE_PLAY; sfx |= SFX_WHISTLE; } return sfx; }
  if (s.phase === PHASE_HALFTIME) { if ((s.phaseTimer -= dt) <= 0) { s.half = 2; s.noticeText = 'SECOND HALF KICKOFF'; s.noticeTimer = 1.6; s.players.forEach((p) => { p.stamina = Math.min(STAMINA.max, p.stamina + 28); p.exhausted = false; }); positionForKickoff(s, 'away'); sfx |= SFX_WHISTLE; } return sfx; }
  if (s.phase === PHASE_RESTART) { if ((s.phaseTimer -= dt) <= 0) applySetPiecePlacement(s); return sfx; }
  if (s.phase === PHASE_GOAL) {
    if (!attractMode && controls && (controls.throughPressed || controls.replayPressed) && s.replay?.available) { startGoalReplay(s); return sfx; }
    stepBallPhysics(s.ball, s.nets, dt, false); captureReplayFrame(s, dt);
    const gt = s.goalBanner?.team ?? 'home';
    for (const p of s.players) {
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt * 0.45);
      if (p.team === gt && p.role !== 'GK') { const dx = (p.celebrateSlide ? Math.min(PITCH.right - 95, p.x + 55) : PITCH.cx + 120) - p.x, dy = PITCH.top + 88 - p.y, l = Math.hypot(dx, dy) || 1; p.x += (dx / l) * 62 * dt; p.y += (dy / l) * 62 * dt; p.stride += 9 * dt; p.celebratePhase += dt * 9.5; }
    }
    if ((s.phaseTimer -= dt) <= 0) { s.goalBanner = null; s.ledMode = 'default'; if (!attractMode && s.modeIndex === 1) { s.phase = PHASE_FULLTIME; s.ledMode = 'fulltime'; sfx |= SFX_WHISTLE; } else positionForKickoff(s, gt === 'home' ? 'away' : 'home'); }
    return sfx;
  }
  if (!attractMode) {
    s.clock += dt;
    if (s.modeIndex !== 1 && s.half === 1 && s.clock >= MATCH_RULES.halfDuration) { Object.assign(s, { clock: MATCH_RULES.halfDuration, phase: PHASE_HALFTIME, phaseTimer: MATCH_RULES.halftimePauseDuration, noticeText: 'HALF TIME', noticeTimer: MATCH_RULES.halftimePauseDuration, chargingShot: false, shotCharge: 0 }); return sfx | SFX_WHISTLE; }
    if (s.modeIndex !== 1 && s.clock >= MATCH_RULES.fullDuration) { if (s.modeIndex === 2 && s.scoreHome === s.scoreAway) { setupPenaltyShootout(s); return sfx | SFX_WHISTLE; } Object.assign(s, { clock: MATCH_RULES.fullDuration, phase: PHASE_FULLTIME, ledMode: 'fulltime', crowdExcitement: 0.88, chargingShot: false, shotCharge: 0 }); return sfx | SFX_WHISTLE; }
  } else s.clock = (s.clock + dt) % MATCH_RULES.fullDuration;

  const diff = DIFFICULTIES[s.difficultyIndex] ?? DIFFICULTIES[1];
  const ownPl = s.ball.ownerId !== null ? s.players[s.ball.ownerId] : null;
  if (ownPl) { if (ownPl.team === 'home') s.stats.homePossessionTime += dt; else s.stats.awayPossessionTime += dt; }

  if (!attractMode && controls) {
    if (controls.mentalitySelect !== null && controls.mentalitySelect !== s.mentalityIndex) { s.mentalityIndex = controls.mentalitySelect; s.noticeText = `TACTIC: ${MENTALITIES[s.mentalityIndex].label}`; s.noticeTimer = 1.2; }
    if (controls.formationCycle) { s.formationIndex = (s.formationIndex + 1) % FORMATIONS.length; const f = FORMATIONS[s.formationIndex]; s.noticeText = `FORMATION: ${f.label} · ${f.desc.toUpperCase()}`; s.noticeTimer = 1.25; }
    if (controls.subPressed) sfx |= performSubstitution(s);
    if (controls.replayPressed && s.replay?.available) { startGoalReplay(s); return sfx; }
    if (controls.switchPressed && s.ball.ownerId !== s.controlledId) { const nx = selectSwitchCandidate(s.players, s.ball, s.controlledId); if (nx) s.controlledId = nx.id; }
  }

  if (!attractMode && ownPl?.team === 'home' && ownPl.role !== 'GK') s.controlledId = ownPl.id;
  const ctrl = s.players[s.controlledId] ?? s.players[6];
  s.pressingActive = !attractMode && Boolean(controls?.pressHeld);
  if (s.pressingActive) { const pr = selectPresser('home', s.players, s.ball, ctrl.id); s.pressingId = pr ? pr.id : -1; s.pressingTrap = computePressingTrap(s); }
  else { s.pressingId = -1; s.pressingTrap = null; }

  if (!attractMode && controls && ownPl?.id === ctrl.id) {
    const ax = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimX : Math.cos(ctrl.facing);
    const ay = Math.hypot(controls.aimX, controls.aimY) > 0.1 ? controls.aimY : Math.sin(ctrl.facing);
    const m = findBestPassTarget(ctrl, s.players, ax, ay, false);
    s.passTargetId = m ? m.id : -1; s.passPreview = m ? computeLeadPoint(ctrl, m, false) : null;
  } else { s.passTargetId = -1; s.passPreview = null; }
  s.overlappingRun = !attractMode ? computeOverlappingRunArrow(s) : null;

  if (!attractMode && controls) {
    const isCar = ownPl?.id === ctrl.id, hA = Math.hypot(controls.aimX, controls.aimY) > 0.1, hM = Math.hypot(controls.moveX, controls.moveY) > 0.1;
    const ax = hA ? controls.aimX : hM ? controls.moveX : Math.cos(ctrl.facing), ay = hA ? controls.aimY : hM ? controls.moveY : Math.sin(ctrl.facing);
    if (isCar) {
      if (controls.passPressed || controls.throughPressed) {
        const th = Boolean(controls.throughPressed), m = findBestPassTarget(ctrl, s.players, ax, ay, th);
        if (m) sfx |= performPass(s, ctrl, m, th);
        else { const l = Math.hypot(ax, ay) || 1, sp = th ? PHYSICS.throughSpeed : PHYSICS.passSpeed; launchBall(s.ball, { vx: (ax / l) * sp, vy: (ay / l) * sp, vz: th ? 205 : 24, kind: th ? 'through' : 'pass', team: 'home', playerId: ctrl.id }); ctrl.pickupCooldown = 0.28; ctrl.kickTimer = 0.24; sfx |= SFX_PASS; }
        s.chargingShot = false; s.shotCharge = 0;
      } else if (controls.shootHeld) { s.chargingShot = true; s.shotCharge = Math.min(1, s.shotCharge + dt / PHYSICS.chargeTimeMax); s.shotAimX = ax; s.shotAimY = ay; }
      else if (s.chargingShot) { sfx |= performShot(s, ctrl, s.shotAimX, s.shotAimY, s.shotCharge, controls.chipHeld); s.chargingShot = false; s.shotCharge = 0; }
    } else { s.chargingShot = false; s.shotCharge = 0; if (controls.shootPressed) sfx |= performSlideTackle(s, ctrl, hM ? controls.moveX : s.ball.x - ctrl.x, hM ? controls.moveY : s.ball.y - ctrl.y); }
  }

  const m = (pl, x, y, sp, pr, hb, sc, d) => stepMove(pl, x, y, sp, pr, hb, sc, d, s);
  const aiCtx = { diff, owner: ownPl, homeHasBall: ownPl?.team === 'home', awayHasBall: ownPl?.team === 'away', attractMode, homeChaser: selectPresser('home', s.players, s.ball, attractMode ? -1 : ctrl.id), awayChaser: selectPresser('away', s.players, s.ball, -1), stepMoveFn: m, performShotFn: performShot };
  for (const p of s.players) {
    const ic = s.ball.ownerId === p.id; p.holdTime = ic ? p.holdTime + dt : 0;
    if (!attractMode && controls && p.id === ctrl.id) m(p, controls.moveX, controls.moveY, controls.sprintHeld, false, ic, 1.03, dt);
    else if (p.role === 'GK') sfx |= stepGoalkeeper(p, s, diff, m, dt); else sfx |= stepAIPlayer(p, s, aiCtx, dt);
  }
  for (let i = 0; i < s.players.length; i++) for (let j = i + 1; j < s.players.length; j++) {
    const a = s.players[i], b = s.players[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), ms = PHYSICS.playerRadius * 1.98;
    if (d > 0.01 && d < ms) { const p = (ms - d) * 0.5; a.x -= (dx / d) * p; a.y -= (dy / d) * p; b.x += (dx / d) * p; b.y += (dy / d) * p; }
  }

  const co = s.ball.ownerId !== null ? s.players[s.ball.ownerId] : null;
  if (co) {
    const ld = PHYSICS.playerRadius + 8;
    s.ball.x += (co.x + Math.cos(co.facing) * ld - s.ball.x) * Math.min(1, dt * 24);
    s.ball.y += (co.y + Math.sin(co.facing) * ld - s.ball.y) * Math.min(1, dt * 24);
    Object.assign(s.ball, { z: 0, vx: co.vx, vy: co.vy, vz: 0 }); s.ball.rollAngle += Math.hypot(co.vx, co.vy) * dt * 0.1;
    if (s.ball.trail.length) s.ball.trail.shift();
    sfx |= resolveBallChallenges(s, co, attractMode);
  } else {
    const res = stepBallPhysics(s.ball, s.nets, dt, true);
    if (res.events & BALL_EVENT_BOUNCE) sfx |= SFX_BOUNCE;
    if (res.events & BALL_EVENT_POST) {
      sfx |= SFX_POST; s.shake = Math.max(s.shake, 7.5); s.crowdExcitement = Math.min(0.92, s.crowdExcitement + 0.28); commentOnEvent(s, 'post');
      spawnParticles(s, s.ball.x, s.ball.y, 18, { colors: ['#fff', '#fef08a', '#fbbf24'], speedMin: 80, speedMax: 215, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 2.5, sizeMax: 5, gravity: 260, z: s.ball.z, vzMin: 40, vzMax: 120, shape: 'spark' });
    }
    if (res.events & BALL_EVENT_GOAL_HOME) { handleGoalScored(s, 'home'); return sfx | SFX_GOAL; }
    if (res.events & BALL_EVENT_GOAL_AWAY) { handleGoalScored(s, 'away'); return sfx | SFX_GOAL; }
    if (res.events & BALL_EVENT_OUT) { scheduleSetPiece(s, res.outKind, res.outX, res.outY); return sfx | SFX_WHISTLE; }

    for (const p of s.players) {
      if (p.pickupCooldown > 0) continue;
      const mz = p.role === 'GK' ? (p.diveTimer > 0 ? 34 : 25) : 24, rc = p.role === 'GK' ? (p.diveTimer > 0 ? 27 : 22) : PHYSICS.controlRadius;
      if (Math.hypot(p.x - s.ball.x, p.y - s.ball.y) < rc && s.ball.z <= mz) {
        if (p.role === 'GK') { const ps = tryGoalkeeperParry(p, s); if (ps) { sfx |= ps; break; } }
        if (s.pendingPass?.team === p.team && s.pendingPass.fromId !== p.id) { const psr = s.players[s.pendingPass.fromId]; recordCompletedPass(s, psr, p); if (psr) psr.passesCompleted += 1; }
        s.pendingPass = null; Object.assign(s.ball, { ownerId: p.id, lastTouchTeam: p.team, lastTouchPlayerId: p.id, z: 0, vz: 0 });
        if (!attractMode && p.team === 'home' && p.role !== 'GK') s.controlledId = p.id; break;
      }
    }
  }
  captureReplayFrame(s, dt);
  return sfx;
}
