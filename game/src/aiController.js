// 7v7 AI decision tree: shapes passing triangles, overlapping runs, rising shots & pressing.

import { PITCH } from './config.js';
import { SFX_NONE } from './crowdAndAudio.js';
import { findBestPassTarget, performPass } from './passing.js';
import { performSlideTackle } from './pressing.js';
import { attackDirection, computeFormationTarget, targetGoalX } from './tactics.js';

export function decideAIBallAction(car, s, diff) {
  const { players, rng } = s, ad = attackDirection(car.team), gx = targetGoalX(car.team);
  const dg = Math.hypot(gx - car.x, PITCH.cy - car.y);
  let nd = Infinity, no = null;
  for (const o of players) if (o.team !== car.team) { const d = Math.hypot(o.x - car.x, o.y - car.y); if (d < nd) { nd = d; no = o; } }

  if (dg < 310 && Math.abs(car.y - PITCH.cy) < 190 && car.holdTime > 0.22 && (rng.next() < (dg < 220 ? 0.095 : 0.044) * diff.aiReaction || nd < 54)) {
    const c = (car.y > PITCH.cy ? -1 : 1) * rng.range(26, 54);
    return { type: 'shoot', aimX: gx - car.x, aimY: PITCH.cy + c - car.y, power: Math.min(1, Math.max(0.48, (dg / 285) * 0.85 + rng.range(0.06, 0.22))) };
  }
  if (car.holdTime > 0.32) {
    const wt = rng.next() < 0.36, m = findBestPassTarget(car, players, ad, (PITCH.cy - car.y) * 0.003, wt);
    if (m) { const ah = (m.x - car.x) * ad > 72; if (rng.next() < (nd < 74 ? 0.13 : ah ? 0.052 : 0.02) * diff.aiReaction) return { type: wt && ah ? 'through' : 'pass', target: m }; }
  }
  let mx = ad, my = (PITCH.cy - car.y) * 0.0024;
  if (no && nd < 112) { const l = Math.hypot(car.x - no.x, car.y - no.y) || 1; mx += ((car.x - no.x) / l) * 0.58; my += ((car.y - no.y) / l) * 0.96; }
  const l = Math.hypot(mx, my) || 1;
  return { type: 'dribble', moveX: mx / l, moveY: my / l, sprint: nd < 120 && car.stamina > 35 };
}

export function stepAIPlayer(p, s, ctx, dt) {
  const { diff, owner, homeHasBall, awayHasBall, homeChaser, awayChaser, attractMode, stepMoveFn, performShotFn } = ctx;
  let sfx = SFX_NONE;
  if (s.ball.ownerId === p.id) {
    const a = decideAIBallAction(p, s, diff);
    if (a.type === 'shoot') sfx |= performShotFn(s, p, a.aimX, a.aimY, a.power, false);
    else if (a.type === 'pass' && a.target) sfx |= performPass(s, p, a.target, false);
    else if (a.type === 'through' && a.target) sfx |= performPass(s, p, a.target, true);
    else if (a.type === 'dribble') { stepMoveFn(p, a.moveX, a.moveY, a.sprint, false, true, diff.aiSpeed, dt); return sfx; }
    stepMoveFn(p, 0, 0, false, false, false, diff.aiSpeed, dt); return sfx;
  }
  const prs = (p.id === s.pressingId && s.pressingActive) || (p.team === 'away' && !awayHasBall && awayChaser?.id === p.id) || (attractMode && p.team === 'home' && !homeHasBall && homeChaser?.id === p.id);
  if (prs) {
    const dx = s.ball.x + s.ball.vx * 0.14 - p.x, dy = s.ball.y + s.ball.vy * 0.14 - p.y, d = Math.hypot(dx, dy) || 1;
    stepMoveFn(p, dx / d, dy / d, d > 65 && p.stamina > 26, true, false, p.team === 'home' ? 0.99 : diff.aiSpeed, dt);
    if (owner && owner.team !== p.team && d < 34 && p.tackleCooldown <= 0 && s.rng.next() < 0.045 * diff.aiReaction) sfx |= performSlideTackle(s, p, dx, dy);
    return sfx;
  }
  const an = computeFormationTarget(p, s), dx = an.x - p.x, dy = an.y - p.y, d = Math.hypot(dx, dy), mg = d > 12 ? Math.min(1, d / 56) : 0;
  stepMoveFn(p, d > 1 ? (dx / d) * mg : 0, d > 1 ? (dy / d) * mg : 0, d > 135 && p.stamina > 45, false, false, p.team === 'home' ? 0.96 : diff.aiSpeed * 0.95, dt);
  return sfx;
}
