// Weighted ground passing, lofted through-balls into space, lane obstruction scoring,
// dynamic lead-point targeting, and live pass-network logging for post-match analytics.

import { PHYSICS } from './config.js';
import { launchBall } from './ballPhysics.js';
import { SFX_PASS, spawnParticles } from './crowdAndAudio.js';
import { attackDirection, clampToPitch } from './tactics.js';

export function findBestPassTarget(passer, players, aimX, aimY, throughMode = false) {
  const aimLen = Math.hypot(aimX, aimY);
  const dirX = aimLen > 0.15 ? aimX / aimLen : Math.cos(passer.facing);
  const dirY = aimLen > 0.15 ? aimY / aimLen : Math.sin(passer.facing);
  const atkDir = attackDirection(passer.team);
  let best = null, bestScore = -Infinity;

  for (const mate of players) {
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x, dy = mate.y - passer.y, dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 640) continue;
    const align = (dx / dist) * dirX + (dy / dist) * dirY;
    if (align < -0.18) continue;

    let laneBlock = 0;
    for (const opp of players) {
      if (opp.team === passer.team) continue;
      const t = Math.max(0.08, Math.min(0.92, ((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist)));
      const d = Math.hypot(opp.x - (passer.x + dx * t), opp.y - (passer.y + dy * t));
      if (d < 46) laneBlock += (46 - d) * 0.045;
    }

    const score =
      align * 2.3 +
      (1 - Math.abs(dist - (throughMode ? 250 : 178)) / 480) * 0.9 +
      ((dx * atkDir) / 255) * (throughMode ? 1.4 : 0.68) -
      laneBlock * (throughMode ? 0.42 : 1.0) +
      (mate.role === 'GK' ? (throughMode ? -2.2 : -0.65) : 0) +
      (throughMode && (mate.role === 'ST' || mate.role === 'LW' || mate.role === 'RW') ? 0.58 : 0);
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function computeLeadPoint(passer, receiver, throughMode = false) {
  const dist = Math.hypot(receiver.x - passer.x, receiver.y - passer.y);
  const travel = Math.min(0.86, dist / (throughMode ? PHYSICS.throughSpeed : PHYSICS.passSpeed));
  const extra = attackDirection(passer.team) * (throughMode ? 58 : 15);
  return clampToPitch(receiver.x + receiver.vx * travel * 0.64 + extra, receiver.y + receiver.vy * travel * 0.56, 24);
}

export function performPass(state, passer, receiver, throughMode = false) {
  const lead = computeLeadPoint(passer, receiver, throughMode);
  const dx = lead.x - passer.x, dy = lead.y - passer.y, dist = Math.hypot(dx, dy) || 1;
  const speed = Math.max(305, Math.min((throughMode ? PHYSICS.throughSpeed : PHYSICS.passSpeed) + dist * 0.36, 595));
  launchBall(state.ball, {
    vx: (dx / dist) * speed, vy: (dy / dist) * speed,
    vz: throughMode ? Math.min(280, 155 + dist * 0.28) : 24,
    spin: throughMode ? (dy > 0 ? -0.34 : 0.34) : 0,
    kind: throughMode ? 'through' : 'pass', team: passer.team, playerId: passer.id,
  });

  passer.pickupCooldown = 0.28; passer.kickTimer = 0.24;
  passer.kickKind = throughMode ? 'through' : 'pass';
  passer.facing = Math.atan2(dy, dx);
  state.pendingPass = { team: passer.team, fromId: passer.id, toId: receiver.id, targetX: lead.x, targetY: lead.y, throughMode };

  if (passer.team === 'home') {
    state.stats.homePassAttempts += 1;
    if (receiver.role !== 'GK') state.controlledId = receiver.id;
  } else state.stats.awayPassAttempts += 1;

  spawnParticles(state, state.ball.x, state.ball.y, 8, {
    colors: ['#e2e8f0', '#7dd3fc'], speedMin: 35, speedMax: 115, lifeMin: 0.2, lifeMax: 0.42, sizeMin: 2, sizeMax: 4, gravity: 200, z: 3, vzMin: 22, vzMax: 75,
  });
  return SFX_PASS;
}

export function recordCompletedPass(state, from, to) {
  if (!from || !to || from.team !== to.team) return;
  if (from.team === 'home') {
    state.stats.homePasses += 1;
    const key = from.number < to.number ? `${from.number}-${to.number}` : `${to.number}-${from.number}`;
    const existing = state.stats.passLinks.find((l) => l.key === key);
    if (existing) existing.count += 1;
    else state.stats.passLinks.push({ key, aNum: from.number, bNum: to.number, ax: from.x, ay: from.y, bx: to.x, by: to.y, count: 1 });
  } else state.stats.awayPasses += 1;
}
