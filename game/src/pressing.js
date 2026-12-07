// Coordinated team pressing (`F` / Right-Click), pressing-trap lane closure cones,
// slide-tackle lunges, turf spray, and live press-recovery statistics.

import { PHYSICS } from './config.js';
import { SFX_NONE, SFX_TACKLE, spawnParticles } from './crowdAndAudio.js';
import { spendTackleStamina } from './stamina.js';

export function selectPresser(teamId, players, ball, excludeId = -1) {
  let best = null, bestDist = Infinity;
  for (const p of players) {
    if (p.team !== teamId || p.role === 'GK' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

export function computePressingTrap(state) {
  if (!state.pressingActive || state.pressingId === -1) return null;
  const presser = state.players[state.pressingId];
  if (!presser) return null;

  let targetX = state.ball.x + state.ball.vx * 0.14;
  let targetY = state.ball.y + state.ball.vy * 0.14;
  let targetPlayer = null;
  const owner = state.ball.ownerId !== null ? state.players[state.ball.ownerId] : null;
  if (owner && owner.team === 'away') {
    targetPlayer = owner; targetX = owner.x; targetY = owner.y;
  } else {
    let bestOpp = null, bestD = 220;
    for (const opp of state.players) {
      if (opp.team !== 'away' || opp.role === 'GK') continue;
      const d = Math.hypot(opp.x - presser.x, opp.y - presser.y);
      if (d < bestD) { bestD = d; bestOpp = opp; }
    }
    if (bestOpp) { targetPlayer = bestOpp; targetX = bestOpp.x; targetY = bestOpp.y; }
  }

  const dx = targetX - presser.x, dy = targetY - presser.y;
  return {
    presserId: presser.id, x: presser.x, y: presser.y, targetX, targetY,
    targetPlayerId: targetPlayer ? targetPlayer.id : -1,
    angle: Math.atan2(dy, dx), range: Math.min(138, Math.max(62, Math.hypot(dx, dy) || 1)),
  };
}

export function performSlideTackle(state, player, dirX, dirY) {
  if (player.tackleTimer > 0 || player.tackleCooldown > 0) return SFX_NONE;
  const l = Math.hypot(dirX, dirY);
  const tx = l > 0.1 ? dirX / l : Math.cos(player.facing);
  const ty = l > 0.1 ? dirY / l : Math.sin(player.facing);
  Object.assign(player, { tackleTimer: 0.3, tackleCooldown: 0.72, tackleDirX: tx, tackleDirY: ty, facing: Math.atan2(ty, tx) });
  spendTackleStamina(player);
  spawnParticles(state, player.x, player.y, 15, {
    colors: ['#4ade80', '#22c55e', '#78350f', '#dcfce7'], speedMin: 40, speedMax: 135, lifeMin: 0.25, lifeMax: 0.58, sizeMin: 2.5, sizeMax: 5.5, gravity: 260, z: 2, vzMin: 35, vzMax: 105,
  });
  return SFX_TACKLE;
}

export function resolveBallChallenges(state, currentOwner, attractMode) {
  for (const opp of state.players) {
    if (opp.team === currentOwner.team || opp.pickupCooldown > 0) continue;
    const reach = opp.tackleTimer > 0 ? PHYSICS.tackleReach : PHYSICS.controlRadius * 0.88;
    if (Math.hypot(opp.x - state.ball.x, opp.y - state.ball.y) < reach && (opp.tackleTimer > 0 || state.rng.next() < 0.23)) {
      currentOwner.pickupCooldown = 0.62;
      Object.assign(state.ball, { ownerId: opp.id, lastTouchTeam: opp.team, lastTouchPlayerId: opp.id });
      if (opp.team === 'home') { state.stats.homeTackles += 1; state.stats.homePressRecoveries += 1; }
      else { state.stats.awayTackles += 1; state.stats.awayPressRecoveries += 1; }
      if (!attractMode && opp.team === 'home' && opp.role !== 'GK') state.controlledId = opp.id;
      state.chargingShot = false; state.shotCharge = 0;
      return SFX_TACKLE;
    }
  }
  return SFX_NONE;
}
