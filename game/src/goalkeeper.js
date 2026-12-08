// Goalkeeper intelligence: angle-narrowing arc positioning, diving saves & distribution.

import { GOAL, PITCH } from './config.js';
import { launchBall } from './ballPhysics.js';
import { commentOnEvent } from './commentary.js';
import { SFX_NONE, SFX_SAVE, SFX_SHOT, spawnParticles } from './crowdAndAudio.js';
import { findBestPassTarget, performPass } from './passing.js';
import { attackDirection, ownGoalX } from './tactics.js';

export function computeGoalkeeperPlan(gk, ball, diff) {
  const gx = ownGoalX(gk.team), ad = attackDirection(gk.team), dg = Math.abs(ball.x - gx);
  const tx = gx + ad * Math.max(24, Math.min(68, dg * 0.16));
  const ty = PITCH.cy + (Math.max(GOAL.top + 14, Math.min(GOAL.bottom - 14, ball.y)) - PITCH.cy) * 0.78;
  let shouldDive = false, diveDirY = 0;
  if (ball.vx * -ad > 170 && dg < 395 && gk.diveTimer <= 0 && gk.diveCooldown <= 0) {
    const t = Math.abs((tx - ball.x) / (ball.vx || 1));
    if (t > 0.04 && t < 0.65) {
      const py = ball.y + ball.vy * t, dy = py - gk.y;
      if (py > GOAL.top - 18 && py < GOAL.bottom + 18 && Math.abs(dy) > 14 && Math.abs(dy) < 76 * diff.gkReflex + 20) { shouldDive = true; diveDirY = Math.sign(dy); }
    }
  }
  return { targetX: tx, targetY: ty, shouldDive, diveDirY };
}

export function stepGoalkeeper(gk, s, diff, mv, dt) {
  let sfx = SFX_NONE; const ad = attackDirection(gk.team);
  if (s.ball.ownerId === gk.id) {
    if (gk.holdTime > 0.42) {
      const m = findBestPassTarget(gk, s.players, ad, 0, false);
      if (m) sfx |= performPass(s, gk, m, false);
      else { launchBall(s.ball, { vx: ad * 525, vy: (s.rng.next() - 0.5) * 260, vz: 215, kind: 'clear', team: gk.team, playerId: gk.id }); gk.pickupCooldown = 0.4; gk.kickTimer = 0.25; sfx |= SFX_SHOT; }
    }
    mv(gk, ad * 0.25, 0, false, false, true, 0.85, dt); return sfx;
  }
  const pl = computeGoalkeeperPlan(gk, s.ball, diff);
  if (pl.shouldDive) Object.assign(gk, { diveTimer: 0.4, diveCooldown: 0.85, diveDirY: pl.diveDirY, facing: gk.team === 'home' ? 0 : Math.PI });
  const dx = pl.targetX - gk.x, dy = pl.targetY - gk.y, d = Math.hypot(dx, dy);
  mv(gk, d > 6 ? dx / d : 0, d > 6 ? dy / d : 0, d > 46, false, false, 0.96 * diff.gkReflex + 0.1, dt);
  return sfx;
}

export function tryGoalkeeperParry(gk, s) {
  if (Math.hypot(s.ball.vx, s.ball.vy) <= 340 || s.ball.lastTouchTeam === gk.team) return false;
  launchBall(s.ball, { vx: attackDirection(gk.team) * 225, vy: (gk.y < s.ball.y ? 1 : -1) * s.rng.range(145, 245), vz: 145, kind: 'clear', team: gk.team, playerId: gk.id });
  gk.pickupCooldown = 0.35; s.noticeText = `SAVE! ${gk.name}`; s.noticeTimer = 1.05; commentOnEvent(s, 'save', { playerName: gk.name });
  s.crowdExcitement = Math.min(0.88, s.crowdExcitement + 0.25); s.shake = Math.max(s.shake, 5);
  spawnParticles(s, s.ball.x, s.ball.y, 12, { colors: ['#fff', '#bae6fd', '#fef08a'], speedMin: 60, speedMax: 180, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 2.5, sizeMax: 5, gravity: 220, z: s.ball.z, vzMin: 35, vzMax: 110 });
  return SFX_SAVE;
}
