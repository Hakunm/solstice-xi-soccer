// 7v7 AI possession decision tree and off-ball team coordination:
// shapes passing triangles, triggers overlapping flank through-balls, shoots rising
// curlers when space opens, and avoids mindless ball-chasing clumps.

import { PITCH } from './config.js';
import { SFX_NONE } from './crowdAndAudio.js';
import { findBestPassTarget, performPass } from './passing.js';
import { performSlideTackle } from './pressing.js';
import { attackDirection, computeFormationTarget, targetGoalX } from './tactics.js';

export function decideAIBallAction(carrier, state, diff) {
  const { players, rng } = state;
  const atkDir = attackDirection(carrier.team), goalX = targetGoalX(carrier.team);
  const distToGoal = Math.hypot(goalX - carrier.x, PITCH.cy - carrier.y);

  let nearDist = Infinity, nearOpp = null;
  for (const opp of players) {
    if (opp.team === carrier.team) continue;
    const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
    if (d < nearDist) { nearDist = d; nearOpp = opp; }
  }

  if (distToGoal < 310 && Math.abs(carrier.y - PITCH.cy) < 190 && carrier.holdTime > 0.22) {
    if (rng.next() < (distToGoal < 220 ? 0.095 : 0.044) * diff.aiReaction || nearDist < 54) {
      const corner = (carrier.y > PITCH.cy ? -1 : 1) * rng.range(26, 54);
      return {
        type: 'shoot', aimX: goalX - carrier.x, aimY: PITCH.cy + corner - carrier.y,
        power: Math.min(1, Math.max(0.48, (distToGoal / 285) * 0.85 + rng.range(0.06, 0.22))),
      };
    }
  }

  if (carrier.holdTime > 0.32) {
    const wantThrough = rng.next() < 0.36;
    const mate = findBestPassTarget(carrier, players, atkDir, (PITCH.cy - carrier.y) * 0.003, wantThrough);
    if (mate) {
      const ahead = (mate.x - carrier.x) * atkDir > 72;
      if (rng.next() < (nearDist < 74 ? 0.13 : ahead ? 0.052 : 0.02) * diff.aiReaction) {
        return { type: wantThrough && ahead ? 'through' : 'pass', target: mate };
      }
    }
  }

  let moveX = atkDir, moveY = (PITCH.cy - carrier.y) * 0.0024;
  if (nearOpp && nearDist < 112) {
    const al = Math.hypot(carrier.x - nearOpp.x, carrier.y - nearOpp.y) || 1;
    moveX += ((carrier.x - nearOpp.x) / al) * 0.58;
    moveY += ((carrier.y - nearOpp.y) / al) * 0.96;
  }
  const len = Math.hypot(moveX, moveY) || 1;
  return { type: 'dribble', moveX: moveX / len, moveY: moveY / len, sprint: nearDist < 120 && carrier.stamina > 35 };
}

export function stepAIPlayer(p, state, ctx, dt) {
  const { diff, owner, homeHasBall, awayHasBall, homeChaser, awayChaser, attractMode, stepMoveFn, performShotFn } = ctx;
  let sfx = SFX_NONE;

  if (state.ball.ownerId === p.id) {
    const act = decideAIBallAction(p, state, diff);
    if (act.type === 'shoot') sfx |= performShotFn(state, p, act.aimX, act.aimY, act.power, false);
    else if (act.type === 'pass' && act.target) sfx |= performPass(state, p, act.target, false);
    else if (act.type === 'through' && act.target) sfx |= performPass(state, p, act.target, true);
    else if (act.type === 'dribble') { stepMoveFn(p, act.moveX, act.moveY, act.sprint, false, true, diff.aiSpeed, dt); return sfx; }
    stepMoveFn(p, 0, 0, false, false, false, diff.aiSpeed, dt);
    return sfx;
  }

  const pressing =
    (p.id === state.pressingId && state.pressingActive) ||
    (p.team === 'away' && !awayHasBall && awayChaser && awayChaser.id === p.id) ||
    (attractMode && p.team === 'home' && !homeHasBall && homeChaser && homeChaser.id === p.id);

  if (pressing) {
    const dx = state.ball.x + state.ball.vx * 0.14 - p.x;
    const dy = state.ball.y + state.ball.vy * 0.14 - p.y;
    const d = Math.hypot(dx, dy) || 1;
    stepMoveFn(p, dx / d, dy / d, d > 65 && p.stamina > 26, true, false, p.team === 'home' ? 0.99 : diff.aiSpeed, dt);
    if (owner && owner.team !== p.team && d < 34 && p.tackleCooldown <= 0 && state.rng.next() < 0.045 * diff.aiReaction) {
      sfx |= performSlideTackle(state, p, dx, dy);
    }
    return sfx;
  }

  const anchor = computeFormationTarget(p, state);
  const dx = anchor.x - p.x, dy = anchor.y - p.y, d = Math.hypot(dx, dy);
  const mag = d > 12 ? Math.min(1, d / 56) : 0;
  stepMoveFn(p, d > 1 ? (dx / d) * mag : 0, d > 1 ? (dy / d) * mag : 0, d > 135 && p.stamina > 45, false, false, p.team === 'home' ? 0.96 : diff.aiSpeed * 0.95, dt);
  return sfx;
}
