// 7v7 tactical formation shapes (2-3-1, 3-2-1, 2-2-2), passing triangles,
// overlapping winger runs, diegetic run arrows, and intelligent player switching.

import { FORMATIONS, MENTALITIES, PITCH } from './config.js';

export function attackDirection(teamId) { return teamId === 'home' ? 1 : -1; }
export function targetGoalX(teamId) { return teamId === 'home' ? PITCH.right : PITCH.left; }
export function ownGoalX(teamId) { return teamId === 'home' ? PITCH.left : PITCH.right; }

export function clampToPitch(x, y, margin = 16) {
  return {
    x: Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, x)),
    y: Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, y)),
  };
}

export function getFormationSlot(teamId, role, formationIndex) {
  const f = FORMATIONS[formationIndex % FORMATIONS.length] ?? FORMATIONS[0];
  const base = f.slots[role] ?? { x: 0.45, y: 0.5 };
  return teamId === 'home' ? { x: base.x, y: base.y } : { x: 1 - base.x, y: 1 - base.y };
}

export function selectSwitchCandidate(players, ball, currentId) {
  let best = null;
  let bestScore = Infinity;
  const predX = ball.x + ball.vx * 0.22;
  const predY = ball.y + ball.vy * 0.22;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== 'home' || p.role === 'GK' || p.id === currentId) continue;
    const score = Math.hypot(p.x - predX, p.y - predY) + (p.x > ball.x + 95 ? 55 : 0);
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

export function computeFormationTarget(player, state) {
  const { ball, players, mentalityIndex, formationIndex, time } = state;
  const atkDir = attackDirection(player.team);
  const mentality = player.team === 'home' ? MENTALITIES[mentalityIndex] : MENTALITIES[1];
  const slot = getFormationSlot(player.team, player.role, player.team === 'home' ? formationIndex : 0);
  const owner = ball.ownerId !== null ? players[ball.ownerId] : null;
  const teamHasBall =
    (owner && owner.team === player.team) ||
    (!owner && ball.lastTouchTeam === player.team && (ball.lastKickKind === 'pass' || ball.lastKickKind === 'through'));
  const oppHasBall = owner && owner.team !== player.team;

  let tx = PITCH.left + slot.x * PITCH.width + ((ball.x - PITCH.left) / PITCH.width - 0.5) * 285 + mentality.shiftX * atkDir;
  let ty = PITCH.top + slot.y * PITCH.height + ((ball.y - PITCH.top) / PITCH.height - 0.5) * 95;

  if (teamHasBall) {
    if (player.role === 'ST') {
      tx = Math.max(PITCH.left + 125, Math.min(PITCH.right - 115, ball.x + atkDir * (168 + 46 * mentality.runAggression)));
      ty = PITCH.cy + (ball.y < PITCH.cy ? 74 : -74) + Math.sin(time * 1.4 + player.id) * 22;
    } else if (player.role === 'LW' || player.role === 'RW') {
      const isTop = (player.role === 'LW' && player.team === 'home') || (player.role === 'RW' && player.team === 'away');
      tx = Math.max(PITCH.left + 135, Math.min(PITCH.right - 108, ball.x + atkDir * (145 + 55 * mentality.runAggression)));
      ty = isTop ? PITCH.top + 86 : PITCH.bottom - 86;
    } else if (player.role === 'CM') {
      tx = ball.x + atkDir * 68;
      ty = ball.y < PITCH.cy ? Math.min(PITCH.bottom - 110, ball.y + 115) : Math.max(PITCH.top + 110, ball.y - 115);
    } else if (player.role === 'LD' || player.role === 'RD') {
      const isTop = (player.role === 'LD' && player.team === 'home') || (player.role === 'RD' && player.team === 'away');
      const weak = (isTop && ball.y > PITCH.cy) || (!isTop && ball.y < PITCH.cy);
      tx += atkDir * (weak ? 75 : 22);
      ty = isTop ? PITCH.top + 122 : PITCH.bottom - 122;
    }
  } else if (oppHasBall) {
    tx -= atkDir * 54;
    if (player.role === 'LD' || player.role === 'RD') {
      const ownX = ownGoalX(player.team);
      tx = ownX + atkDir * Math.max(122, Math.min(340, Math.abs(ball.x - ownX) * 0.5));
      const isTop = (player.role === 'LD' && player.team === 'home') || (player.role === 'RD' && player.team === 'away');
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.42 + (isTop ? -76 : 76);
    } else if (player.role === 'LW' || player.role === 'RW') {
      const isTop = (player.role === 'LW' && player.team === 'home') || (player.role === 'RW' && player.team === 'away');
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.45 + (isTop ? -135 : 135);
    }
  }
  return clampToPitch(tx, ty, 30);
}

/** Identify an open attacking teammate (never the pressing player) making an overlapping run. */
export function computeOverlappingRunArrow(state) {
  const { ball, players, controlledId, pressingId, pressingActive } = state;
  const owner = ball.ownerId !== null ? players[ball.ownerId] : null;
  const homeAtk =
    (owner && owner.team === 'home') ||
    (!owner && ball.lastTouchTeam === 'home' && (ball.lastKickKind === 'pass' || ball.lastKickKind === 'through'));
  if (!homeAtk) return null;

  let bestRunner = null;
  let bestTarget = null;
  let bestScore = -Infinity;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== 'home' || p.role === 'GK' || p.id === controlledId || p.id === ball.ownerId) continue;
    if (pressingActive && p.id === pressingId) continue;
    if (p.role !== 'RW' && p.role !== 'LW' && p.role !== 'ST') continue;
    const target = computeFormationTarget(p, state);
    const runX = target.x - p.x;
    const runY = target.y - p.y;
    if (Math.hypot(runX, runY) < 40 || runX < 22) continue;
    const score = runX * 1.45 + (p.role === 'RW' || p.role === 'LW' ? 50 : 10);
    if (score > bestScore) { bestScore = score; bestRunner = p; bestTarget = target; }
  }
  if (!bestRunner || !bestTarget) return null;
  const endX = Math.min(PITCH.right - 46, bestRunner.x + Math.min(140, Math.max(96, bestTarget.x - bestRunner.x)));
  const endY = Math.max(PITCH.top + 34, Math.min(PITCH.bottom - 34, bestRunner.y + (bestRunner.y > PITCH.cy ? -34 : 34)));
  const bend = bestRunner.y > PITCH.cy ? 24 : -24;
  return {
    playerId: bestRunner.id,
    startX: bestRunner.x + 16,
    startY: bestRunner.y,
    ctrlX: (bestRunner.x + endX) * 0.52,
    ctrlY: (bestRunner.y + endY) * 0.5 + bend,
    endX,
    endY,
  };
}
