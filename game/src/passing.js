// Weighted ground passing, lofted through-balls, lane scoring, and pass-network logging.

import { PHYSICS } from './config.js';
import { launchBall } from './ballPhysics.js';
import { commentOnEvent } from './commentary.js';
import { SFX_PASS, spawnParticles } from './crowdAndAudio.js';
import { attackDirection, clampToPitch } from './tactics.js';

export function findBestPassTarget(passer, players, ax, ay, through = false) {
  const al = Math.hypot(ax, ay), dx0 = al > 0.15 ? ax / al : Math.cos(passer.facing), dy0 = al > 0.15 ? ay / al : Math.sin(passer.facing);
  const ad = attackDirection(passer.team);
  let best = null, bs = -Infinity;
  for (const m of players) {
    if (m.team !== passer.team || m.id === passer.id) continue;
    const dx = m.x - passer.x, dy = m.y - passer.y, d = Math.hypot(dx, dy);
    if (d < 42 || d > 640) continue;
    const align = (dx / d) * dx0 + (dy / d) * dy0;
    if (align < -0.18) continue;
    let blk = 0;
    for (const o of players) {
      if (o.team === passer.team) continue;
      const t = Math.max(0.08, Math.min(0.92, ((o.x - passer.x) * dx + (o.y - passer.y) * dy) / (d * d)));
      const od = Math.hypot(o.x - (passer.x + dx * t), o.y - (passer.y + dy * t));
      if (od < 46) blk += (46 - od) * 0.045;
    }
    const sc = align * 2.3 + (1 - Math.abs(d - (through ? 250 : 178)) / 480) * 0.9 + ((dx * ad) / 255) * (through ? 1.4 : 0.68) - blk * (through ? 0.42 : 1) + (m.role === 'GK' ? (through ? -2.2 : -0.65) : 0) + (through && (m.role === 'ST' || m.role === 'LW' || m.role === 'RW') ? 0.58 : 0);
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}

export function computeLeadPoint(passer, rec, through = false) {
  const d = Math.hypot(rec.x - passer.x, rec.y - passer.y);
  const tr = Math.min(0.86, d / (through ? PHYSICS.throughSpeed : PHYSICS.passSpeed));
  return clampToPitch(rec.x + rec.vx * tr * 0.64 + attackDirection(passer.team) * (through ? 58 : 15), rec.y + rec.vy * tr * 0.56, 24);
}

export function performPass(s, passer, rec, through = false) {
  const ld = computeLeadPoint(passer, rec, through), dx = ld.x - passer.x, dy = ld.y - passer.y, d = Math.hypot(dx, dy) || 1;
  const sp = Math.max(305, Math.min((through ? PHYSICS.throughSpeed : PHYSICS.passSpeed) + d * 0.36, 595));
  launchBall(s.ball, { vx: (dx / d) * sp, vy: (dy / d) * sp, vz: through ? Math.min(280, 155 + d * 0.28) : 24, spin: through ? (dy > 0 ? -0.34 : 0.34) : 0, kind: through ? 'through' : 'pass', team: passer.team, playerId: passer.id });
  Object.assign(passer, { pickupCooldown: 0.28, kickTimer: 0.24, kickKind: through ? 'through' : 'pass', facing: Math.atan2(dy, dx) });
  s.pendingPass = { team: passer.team, fromId: passer.id, toId: rec.id, targetX: ld.x, targetY: ld.y, throughMode: through };
  if (passer.team === 'home') {
    s.stats.homePassAttempts += 1;
    if (rec.role !== 'GK') s.controlledId = rec.id;
    if (through) commentOnEvent(s, 'through', { playerName: passer.name, targetName: rec.name });
  } else s.stats.awayPassAttempts += 1;
  spawnParticles(s, s.ball.x, s.ball.y, through ? 13 : 9, { colors: ['#e2e8f0', '#7dd3fc', '#4ade80', '#dcfce7'], speedMin: 40, speedMax: 135, lifeMin: 0.22, lifeMax: 0.48, sizeMin: 2, sizeMax: 4.4, gravity: 215, z: 3, vzMin: 24, vzMax: 85 });
  return SFX_PASS;
}

export function recordCompletedPass(s, from, to) {
  if (!from || !to || from.team !== to.team) return;
  if (from.team === 'home') {
    s.stats.homePasses += 1;
    const key = from.number < to.number ? `${from.number}-${to.number}` : `${to.number}-${from.number}`;
    const ex = s.stats.passLinks.find((l) => l.key === key);
    if (ex) ex.count += 1; else s.stats.passLinks.push({ key, aNum: from.number, bNum: to.number, ax: from.x, ay: from.y, bx: to.x, by: to.y, count: 1 });
  } else s.stats.awayPasses += 1;
}
