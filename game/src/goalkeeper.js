// Goalkeeper intelligence: angle-narrowing arc positioning, incoming shot prediction,
// full-stretch airborne diving saves, blistering shot parries, and fast distribution.

import { GOAL, PITCH } from './config.js';
import { launchBall } from './ballPhysics.js';
import { SFX_NONE, SFX_SAVE, SFX_SHOT, spawnParticles } from './crowdAndAudio.js';
import { findBestPassTarget, performPass } from './passing.js';
import { attackDirection, ownGoalX } from './tactics.js';

export function computeGoalkeeperPlan(gk, ball, diff) {
  const goalX = ownGoalX(gk.team), atkDir = attackDirection(gk.team);
  const distToGoal = Math.abs(ball.x - goalX);
  const targetX = goalX + atkDir * Math.max(24, Math.min(68, distToGoal * 0.16));
  const targetY = PITCH.cy + (Math.max(GOAL.top + 14, Math.min(GOAL.bottom - 14, ball.y)) - PITCH.cy) * 0.78;
  let shouldDive = false, diveDirY = 0;

  if (ball.vx * -atkDir > 170 && distToGoal < 395 && gk.diveTimer <= 0 && gk.diveCooldown <= 0) {
    const t = Math.abs((targetX - ball.x) / (ball.vx || 1));
    if (t > 0.04 && t < 0.65) {
      const predY = ball.y + ball.vy * t;
      const dY = predY - gk.y;
      if (predY > GOAL.top - 18 && predY < GOAL.bottom + 18 && Math.abs(dY) > 14 && Math.abs(dY) < 76 * diff.gkReflex + 20) {
        shouldDive = true; diveDirY = Math.sign(dY);
      }
    }
  }
  return { targetX, targetY, shouldDive, diveDirY };
}

export function stepGoalkeeper(gk, state, diff, stepMoveFn, dt) {
  let sfx = SFX_NONE;
  const atkDir = attackDirection(gk.team);
  if (state.ball.ownerId === gk.id) {
    if (gk.holdTime > 0.42) {
      const mate = findBestPassTarget(gk, state.players, atkDir, 0, false);
      if (mate) sfx |= performPass(state, gk, mate, false);
      else {
        launchBall(state.ball, { vx: atkDir * 525, vy: (state.rng.next() - 0.5) * 260, vz: 215, kind: 'clear', team: gk.team, playerId: gk.id });
        gk.pickupCooldown = 0.4; gk.kickTimer = 0.25; sfx |= SFX_SHOT;
      }
    }
    stepMoveFn(gk, atkDir * 0.25, 0, false, false, true, 0.85, dt);
    return sfx;
  }

  const plan = computeGoalkeeperPlan(gk, state.ball, diff);
  if (plan.shouldDive) { gk.diveTimer = 0.4; gk.diveCooldown = 0.85; gk.diveDirY = plan.diveDirY; gk.facing = gk.team === 'home' ? 0 : Math.PI; }
  const dx = plan.targetX - gk.x, dy = plan.targetY - gk.y, d = Math.hypot(dx, dy);
  stepMoveFn(gk, d > 6 ? dx / d : 0, d > 6 ? dy / d : 0, d > 46, false, false, 0.96 * diff.gkReflex + 0.1, dt);
  return sfx;
}

export function tryGoalkeeperParry(gk, state) {
  if (Math.hypot(state.ball.vx, state.ball.vy) <= 340 || state.ball.lastTouchTeam === gk.team) return false;
  launchBall(state.ball, {
    vx: attackDirection(gk.team) * 225, vy: (gk.y < state.ball.y ? 1 : -1) * state.rng.range(145, 245),
    vz: 145, kind: 'clear', team: gk.team, playerId: gk.id,
  });
  gk.pickupCooldown = 0.35;
  state.noticeText = `SAVE! ${gk.name}`; state.noticeTimer = 1.05;
  state.crowdExcitement = Math.min(0.88, state.crowdExcitement + 0.25);
  state.shake = Math.max(state.shake, 5);
  spawnParticles(state, state.ball.x, state.ball.y, 12, {
    colors: ['#ffffff', '#bae6fd', '#fef08a'], speedMin: 60, speedMax: 180, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 2.5, sizeMax: 5, gravity: 220, z: state.ball.z, vzMin: 35, vzMax: 110,
  });
  return SFX_SAVE;
}
