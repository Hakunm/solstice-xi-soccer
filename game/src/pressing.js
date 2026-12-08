// Coordinated team pressing (`F`), pressing-trap cones, slide tackles, fouls & recoveries.

import { PHYSICS } from './config.js';
import { commentOnEvent } from './commentary.js';
import { SFX_NONE, SFX_TACKLE, SFX_WHISTLE, spawnParticles } from './crowdAndAudio.js';
import { scheduleSetPiece } from './setPieces.js';
import { spendTackleStamina } from './stamina.js';

export function selectPresser(teamId, players, ball, excludeId = -1) {
  let best = null, bd = Infinity;
  for (const p of players) if (p.team === teamId && p.role !== 'GK' && p.id !== excludeId) { const d = Math.hypot(p.x - ball.x, p.y - ball.y); if (d < bd) { bd = d; best = p; } }
  return best;
}

export function computePressingTrap(s) {
  if (!s.pressingActive || s.pressingId === -1) return null;
  const pr = s.players[s.pressingId]; if (!pr) return null;
  let tx = s.ball.x + s.ball.vx * 0.14, ty = s.ball.y + s.ball.vy * 0.14, tp = null;
  const ow = s.ball.ownerId !== null ? s.players[s.ball.ownerId] : null;
  if (ow?.team === 'away') { tp = ow; tx = ow.x; ty = ow.y; }
  else {
    let bo = null, bd = 220;
    for (const o of s.players) if (o.team === 'away' && o.role !== 'GK') { const d = Math.hypot(o.x - pr.x, o.y - pr.y); if (d < bd) { bd = d; bo = o; } }
    if (bo) { tp = bo; tx = bo.x; ty = bo.y; }
  }
  const dx = tx - pr.x, dy = ty - pr.y;
  return { presserId: pr.id, x: pr.x, y: pr.y, targetX: tx, targetY: ty, targetPlayerId: tp ? tp.id : -1, angle: Math.atan2(dy, dx), range: Math.min(138, Math.max(62, Math.hypot(dx, dy) || 1)) };
}

export function performSlideTackle(s, p, dx, dy) {
  if (p.tackleTimer > 0 || p.tackleCooldown > 0) return SFX_NONE;
  const l = Math.hypot(dx, dy), tx = l > 0.1 ? dx / l : Math.cos(p.facing), ty = l > 0.1 ? dy / l : Math.sin(p.facing);
  Object.assign(p, { tackleTimer: 0.3, tackleCooldown: 0.72, tackleDirX: tx, tackleDirY: ty, facing: Math.atan2(ty, tx) });
  spendTackleStamina(p);
  spawnParticles(s, p.x, p.y, 18, { colors: ['#4ade80', '#22c55e', '#78350f', '#dcfce7', '#d9f99d'], speedMin: 45, speedMax: 155, lifeMin: 0.28, lifeMax: 0.62, sizeMin: 2.5, sizeMax: 5.8, gravity: 250, z: 2, vzMin: 40, vzMax: 118 });
  return SFX_TACKLE;
}

export function resolveBallChallenges(s, ow, attract) {
  for (const o of s.players) {
    if (o.team === ow.team || o.pickupCooldown > 0) continue;
    const rc = o.tackleTimer > 0 ? PHYSICS.tackleReach : PHYSICS.controlRadius * 0.88;
    const db = Math.hypot(o.x - s.ball.x, o.y - s.ball.y), dp = Math.hypot(o.x - ow.x, o.y - ow.y);
    if (o.tackleTimer > 0 && db >= rc && dp < 20 && !attract && s.rng.next() < 0.14) { scheduleSetPiece(s, 'foul', ow.x, ow.y, o.team); return SFX_WHISTLE; }
    if (db < rc && (o.tackleTimer > 0 || s.rng.next() < 0.23)) {
      ow.pickupCooldown = 0.62; Object.assign(s.ball, { ownerId: o.id, lastTouchTeam: o.team, lastTouchPlayerId: o.id }); o.tacklesWon += 1;
      if (o.team === 'home') { s.stats.homeTackles += 1; s.stats.homePressRecoveries += 1; if (o.isSub && s.bench) s.bench.subRecoveries += 1; commentOnEvent(s, 'press', { playerName: o.name, team: 'home' }); }
      else { s.stats.awayTackles += 1; s.stats.awayPressRecoveries += 1; }
      if (!attract && o.team === 'home' && o.role !== 'GK') s.controlledId = o.id;
      s.chargingShot = false; s.shotCharge = 0; return SFX_TACKLE;
    }
  }
  return SFX_NONE;
}
