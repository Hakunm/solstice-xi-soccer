// Set pieces (corners, throw-ins, goal kicks, free kicks with 2-player walls)
// and playable 5-round + sudden-death Penalty Shootout tiebreaker mode.

import { GOAL, PITCH, TEAMS } from './config.js';
import { impulseNet, launchBall, resetBall, stepBallPhysics } from './ballPhysics.js';
import { commentOnEvent } from './commentary.js';
import { SFX_GOAL, SFX_NONE, SFX_POST, SFX_SAVE, SFX_SHOT, SFX_WHISTLE, spawnGoalCelebrationBursts, spawnParticles } from './crowdAndAudio.js';

export const PHASE_PENALTIES = 'penalties';

export const createPenaltyState = () => ({
  active: false, turn: 'home', round: 1, maxRounds: 5, homeKicks: [], awayKicks: [], homeGoals: 0, awayGoals: 0,
  subPhase: 'aim', aimY: PITCH.cy, charge: 0, charging: false, keeperDiveY: 0, timer: 0, resultText: '', shooterId: 6, keeperId: 7,
});

export function scheduleSetPiece(s, outKind, ox, oy, foulTeam = null) {
  const lt = s.ball.lastTouchTeam ?? 'away';
  let label = 'THROW-IN', team = lt === 'home' ? 'away' : 'home', kind = 'throw';
  let rx = Math.max(PITCH.left + 26, Math.min(PITCH.right - 26, ox)), ry = Math.max(PITCH.top + 18, Math.min(PITCH.bottom - 18, oy));
  if (foulTeam) { label = 'FREE KICK'; kind = 'freekick'; team = foulTeam === 'home' ? 'away' : 'home'; }
  else if (outKind === 'end_left') {
    if (lt === 'home') { label = 'CORNER KICK'; kind = 'corner'; team = 'away'; rx = PITCH.left + 14; ry = oy < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14; }
    else { label = 'GOAL KICK'; kind = 'goalkick'; team = 'home'; rx = PITCH.left + 52; ry = PITCH.cy; }
  } else if (outKind === 'end_right') {
    if (lt === 'away') { label = 'CORNER KICK'; kind = 'corner'; team = 'home'; rx = PITCH.right - 14; ry = oy < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14; }
    else { label = 'GOAL KICK'; kind = 'goalkick'; team = 'away'; rx = PITCH.right - 52; ry = PITCH.cy; }
  }
  Object.assign(s, {
    phase: 'restart', phaseTimer: 0.72, restartInfo: { label, kind, team, x: rx, y: ry },
    noticeText: `${label} · ${team === 'home' ? TEAMS.home.code : s.awayClub.code}`, noticeTimer: 1.3,
    chargingShot: false, shotCharge: 0, pendingPass: null,
  });
  resetBall(s.ball, rx, ry);
  commentOnEvent(s, 'setpiece', { label, team });
}

export function applySetPiecePlacement(s) {
  const info = s.restartInfo;
  if (!info) return;
  let taker = null, best = Infinity;
  for (const p of s.players) {
    if (p.team !== info.team) continue;
    if (info.kind === 'goalkick' && p.role === 'GK') { taker = p; break; }
    if (info.kind !== 'goalkick' && p.role === 'GK') continue;
    const d = Math.hypot(p.x - info.x, p.y - info.y);
    if (d < best) { best = d; taker = p; }
  }
  if (taker) {
    const gx = info.team === 'home' ? PITCH.right : PITCH.left;
    Object.assign(taker, { x: info.x, y: info.y, vx: 0, vy: 0, facing: Math.atan2(PITCH.cy - info.y, gx - info.x) });
    Object.assign(s.ball, { ownerId: taker.id, lastTouchTeam: taker.team, lastTouchPlayerId: taker.id });
    if (taker.team === 'home' && taker.role !== 'GK') s.controlledId = taker.id;
    if (info.kind === 'freekick' || info.kind === 'corner') {
      const defs = s.players.filter((p) => p.team !== info.team && p.role !== 'GK');
      const a = Math.atan2(PITCH.cy - info.y, gx - info.x), wx = info.x + Math.cos(a) * 76, wy = info.y + Math.sin(a) * 76;
      for (let i = 0; i < Math.min(2, defs.length); i++) {
        const o = (i - 0.5) * 28;
        Object.assign(defs[i], { x: Math.max(PITCH.left + 28, Math.min(PITCH.right - 28, wx - Math.sin(a) * o)), y: Math.max(PITCH.top + 28, Math.min(PITCH.bottom - 28, wy + Math.cos(a) * o)), vx: 0, vy: 0 });
      }
    }
  }
  s.restartInfo = null; s.phase = 'play';
}

function positionPenaltyRound(s) {
  const pen = s.penalties, sx = PITCH.right - PITCH.penaltySpotOffset, hk = pen.turn === 'home';
  const oh = [6, 4, 5, 3, 1, 2], oa = [13, 11, 12, 10, 8, 9];
  const idx = (hk ? pen.homeKicks.length : pen.awayKicks.length) % 6;
  Object.assign(pen, { shooterId: hk ? oh[idx] : oa[idx], keeperId: hk ? 7 : 0, subPhase: 'aim', aimY: PITCH.cy, charge: 0, charging: false, keeperDiveY: 0, timer: hk ? 0 : 0.95, resultText: '' });
  for (const p of s.players) {
    Object.assign(p, { vx: 0, vy: 0, diveTimer: 0, kickTimer: 0, tackleTimer: 0, celebrateSlide: false });
    if (p.id === pen.shooterId) Object.assign(p, { x: sx - 24, y: PITCH.cy, facing: 0 });
    else if (p.id === pen.keeperId) Object.assign(p, { x: PITCH.right - 14, y: PITCH.cy, facing: Math.PI });
    else Object.assign(p, { x: PITCH.cx - 35 + (p.team === 'home' ? -24 : 24), y: PITCH.cy - 110 + (p.id % 7) * 36, facing: 0 });
  }
  s.controlledId = hk ? pen.shooterId : pen.keeperId;
  resetBall(s.ball, sx, PITCH.cy);
}

export function setupPenaltyShootout(s) {
  s.penalties = createPenaltyState(); s.penalties.active = true;
  Object.assign(s, { phase: PHASE_PENALTIES, ledMode: 'default', goalBanner: null, pressingTrap: null, overlappingRun: null, noticeText: 'PENALTY SHOOTOUT · AIM & SHOOT (SPACE/CLICK)', noticeTimer: 2.6 });
  positionPenaltyRound(s); commentOnEvent(s, 'penalty_start');
}

export function stepPenaltyShootout(s, ctl, dt) {
  const pen = s.penalties, sh = s.players[pen.shooterId], gk = s.players[pen.keeperId], hk = pen.turn === 'home';
  let sfx = SFX_NONE;
  if (pen.subPhase === 'aim') {
    if (hk && ctl) {
      if (ctl.mouseActive && ctl.mouseX > PITCH.cx) pen.aimY = Math.max(GOAL.top + 8, Math.min(GOAL.bottom - 8, ctl.mouseY));
      else if (Math.abs(ctl.moveY) > 0.1) pen.aimY = Math.max(GOAL.top + 8, Math.min(GOAL.bottom - 8, pen.aimY + ctl.moveY * 210 * dt));
      if (ctl.shootHeld) { pen.charging = true; pen.charge = Math.min(1, pen.charge + dt * 1.45); }
      else if (pen.charging) {
        const p = Math.max(0.32, pen.charge), dx = PITCH.right - s.ball.x, dy = pen.aimY - s.ball.y, d = Math.hypot(dx, dy) || 1, sp = 480 + p * 230;
        launchBall(s.ball, { vx: (dx / d) * sp, vy: (dy / d) * sp, vz: 105 + p * 125, spin: dy > 0 ? -0.32 : 0.32, kind: 'shot', team: 'home', playerId: sh.id });
        sh.kickTimer = 0.34; pen.keeperDiveY = s.rng.next() < 0.36 ? Math.sign(pen.aimY - PITCH.cy) || 1 : (s.rng.next() < 0.5 ? -1 : 1);
        gk.diveTimer = 0.42; gk.diveDirY = pen.keeperDiveY; pen.subPhase = 'flight'; pen.timer = 0; sfx |= SFX_SHOT;
      }
    } else {
      if (ctl) { const dr = ctl.moveY !== 0 ? Math.sign(ctl.moveY) : ctl.mouseActive ? Math.sign(ctl.mouseY - PITCH.cy) : 0; if (dr) pen.keeperDiveY = dr; }
      if ((pen.timer -= dt) <= 0) {
        const ty = PITCH.cy + s.rng.pick([-48, -22, 0, 22, 48]), dx = PITCH.right - s.ball.x, dy = ty - s.ball.y, d = Math.hypot(dx, dy) || 1;
        launchBall(s.ball, { vx: (dx / d) * 610, vy: (dy / d) * 610, vz: 155, spin: 0.25, kind: 'shot', team: 'away', playerId: sh.id });
        sh.kickTimer = 0.34; gk.diveTimer = 0.42; gk.diveDirY = pen.keeperDiveY || (s.rng.next() < 0.5 ? -1 : 1); pen.subPhase = 'flight'; pen.timer = 0; sfx |= SFX_SHOT;
      }
    }
    return sfx;
  }
  if (pen.subPhase === 'flight') {
    pen.timer += dt;
    if (gk.diveTimer > 0) { gk.diveTimer = Math.max(0, gk.diveTimer - dt); gk.y = Math.max(GOAL.top + 10, Math.min(GOAL.bottom - 10, gk.y + gk.diveDirY * 225 * (gk.diveTimer / 0.42) * dt)); }
    const res = stepBallPhysics(s.ball, s.nets, dt, true);
    if (Math.hypot(gk.x - s.ball.x, gk.y - s.ball.y) < 30 && s.ball.z < 46 && s.ball.x < PITCH.right + 4) {
      launchBall(s.ball, { vx: -195, vy: gk.diveDirY * 180, vz: 120, kind: 'clear', team: gk.team, playerId: gk.id });
      pen.subPhase = 'resolve'; pen.timer = 1.25; pen.resultText = 'SAVED!'; (hk ? pen.homeKicks : pen.awayKicks).push(false);
      commentOnEvent(s, 'penalty_save');
      spawnParticles(s, s.ball.x, s.ball.y, 14, { colors: ['#fff', '#38bdf8', '#fef08a'], speedMin: 70, speedMax: 180, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 3, sizeMax: 5, gravity: 200, z: 16, vzMin: 40, vzMax: 110 });
      return sfx | SFX_SAVE;
    }
    if (s.ball.inGoal === 'right') {
      pen.subPhase = 'resolve'; pen.timer = 1.35; pen.resultText = 'GOAL!';
      if (hk) { pen.homeKicks.push(true); pen.homeGoals += 1; } else { pen.awayKicks.push(true); pen.awayGoals += 1; }
      impulseNet(s.nets.right, s.ball.y, s.ball.z, 320); spawnGoalCelebrationBursts(s, hk ? 'home' : 'away'); commentOnEvent(s, 'penalty_goal', { playerName: sh.name }); return sfx | SFX_GOAL;
    }
    if (res.events & 2) sfx |= SFX_POST;
    if ((res.events & 16) || pen.timer > 1.45) { pen.subPhase = 'resolve'; pen.timer = 1.15; pen.resultText = 'MISSED!'; (hk ? pen.homeKicks : pen.awayKicks).push(false); return sfx | SFX_WHISTLE; }
    return sfx;
  }
  stepBallPhysics(s.ball, s.nets, dt, false);
  if ((pen.timer -= dt) <= 0) {
    const hd = pen.homeKicks.length, ad = pen.awayKicks.length, hr = Math.max(0, pen.maxRounds - hd), ar = Math.max(0, pen.maxRounds - ad);
    const win = (hd <= pen.maxRounds && ad <= pen.maxRounds && (pen.homeGoals > pen.awayGoals + ar ? 'home' : pen.awayGoals > pen.homeGoals + hr ? 'away' : null)) || (hd === ad && hd >= pen.maxRounds && pen.homeGoals !== pen.awayGoals ? (pen.homeGoals > pen.awayGoals ? 'home' : 'away') : null);
    if (win) { pen.active = false; Object.assign(s, { scoreHome: pen.homeGoals, scoreAway: pen.awayGoals, penaltyWin: win, phase: 'fulltime', ledMode: 'fulltime', crowdExcitement: 0.94 }); return sfx | SFX_WHISTLE; }
    pen.turn = hk ? 'away' : 'home'; pen.round = Math.floor((hd + ad) / 2) + 1; positionPenaltyRound(s);
    s.noticeText = pen.turn === 'home' ? 'YOUR PENALTY · AIM & SHOOT' : 'DEFEND PENALTY · PRESS W/S TO DIVE!'; s.noticeTimer = 1.6;
  }
  return sfx;
}
