// 7v7 tactical formation shapes (2-3-1, 3-2-1, 2-2-2), passing triangles,
// overlapping winger runs, diegetic run arrows, and intelligent player switching.

import { FORMATIONS, MENTALITIES, PITCH } from './config.js';

export const attackDirection = (teamId) => (teamId === 'home' ? 1 : -1);
export const targetGoalX = (teamId) => (teamId === 'home' ? PITCH.right : PITCH.left);
export const ownGoalX = (teamId) => (teamId === 'home' ? PITCH.left : PITCH.right);
export const clampToPitch = (x, y, m = 16) => ({ x: Math.max(PITCH.left + m, Math.min(PITCH.right - m, x)), y: Math.max(PITCH.top + m, Math.min(PITCH.bottom - m, y)) });

export function getFormationSlot(teamId, role, fi) {
  const b = (FORMATIONS[fi % FORMATIONS.length] ?? FORMATIONS[0]).slots[role] ?? { x: 0.45, y: 0.5 };
  return teamId === 'home' ? { x: b.x, y: b.y } : { x: 1 - b.x, y: 1 - b.y };
}

export function selectSwitchCandidate(players, ball, currentId) {
  let best = null, bs = Infinity;
  const px = ball.x + ball.vx * 0.22, py = ball.y + ball.vy * 0.22;
  for (const p of players) {
    if (p.team !== 'home' || p.role === 'GK' || p.id === currentId) continue;
    const sc = Math.hypot(p.x - px, p.y - py) + (p.x > ball.x + 95 ? 55 : 0);
    if (sc < bs) { bs = sc; best = p; }
  }
  return best;
}

export function computeFormationTarget(p, s) {
  const { ball, players, mentalityIndex, formationIndex, time } = s, ad = attackDirection(p.team);
  const m = p.team === 'home' ? MENTALITIES[mentalityIndex] : MENTALITIES[1];
  const sl = getFormationSlot(p.team, p.role, p.team === 'home' ? formationIndex : 0);
  const ow = ball.ownerId !== null ? players[ball.ownerId] : null;
  const teamBall = ow?.team === p.team || (!ow && ball.lastTouchTeam === p.team && (ball.lastKickKind === 'pass' || ball.lastKickKind === 'through'));
  const oppBall = ow && ow.team !== p.team;
  let tx = PITCH.left + sl.x * PITCH.width + ((ball.x - PITCH.left) / PITCH.width - 0.5) * 285 + m.shiftX * ad;
  let ty = PITCH.top + sl.y * PITCH.height + ((ball.y - PITCH.top) / PITCH.height - 0.5) * 95;
  const isTopW = (p.role === 'LW' && p.team === 'home') || (p.role === 'RW' && p.team === 'away');
  const isTopD = (p.role === 'LD' && p.team === 'home') || (p.role === 'RD' && p.team === 'away');
  if (teamBall) {
    if (p.role === 'ST') { tx = Math.max(PITCH.left + 125, Math.min(PITCH.right - 115, ball.x + ad * (168 + 46 * m.runAggression))); ty = PITCH.cy + (ball.y < PITCH.cy ? 74 : -74) + Math.sin(time * 1.4 + p.id) * 22; }
    else if (p.role === 'LW' || p.role === 'RW') { tx = Math.max(PITCH.left + 135, Math.min(PITCH.right - 108, ball.x + ad * (145 + 55 * m.runAggression))); ty = isTopW ? PITCH.top + 86 : PITCH.bottom - 86; }
    else if (p.role === 'CM') { tx = ball.x + ad * 68; ty = ball.y < PITCH.cy ? Math.min(PITCH.bottom - 110, ball.y + 115) : Math.max(PITCH.top + 110, ball.y - 115); }
    else if (p.role === 'LD' || p.role === 'RD') { tx += ad * ((isTopD && ball.y > PITCH.cy) || (!isTopD && ball.y < PITCH.cy) ? 75 : 22); ty = isTopD ? PITCH.top + 122 : PITCH.bottom - 122; }
  } else if (oppBall) {
    tx -= ad * 54;
    if (p.role === 'LD' || p.role === 'RD') { const ox = ownGoalX(p.team); tx = ox + ad * Math.max(122, Math.min(340, Math.abs(ball.x - ox) * 0.5)); ty = PITCH.cy + (ball.y - PITCH.cy) * 0.42 + (isTopD ? -76 : 76); }
    else if (p.role === 'LW' || p.role === 'RW') ty = PITCH.cy + (ball.y - PITCH.cy) * 0.45 + (isTopW ? -135 : 135);
  }
  return clampToPitch(tx, ty, 30);
}

export function computeOverlappingRunArrow(s) {
  const { ball, players, controlledId, pressingId, pressingActive } = s, ow = ball.ownerId !== null ? players[ball.ownerId] : null;
  if (!(ow?.team === 'home' || (!ow && ball.lastTouchTeam === 'home' && (ball.lastKickKind === 'pass' || ball.lastKickKind === 'through')))) return null;
  let br = null, bt = null, bs = -Infinity;
  for (const p of players) {
    if (p.team !== 'home' || p.role === 'GK' || p.id === controlledId || p.id === ball.ownerId || (pressingActive && p.id === pressingId)) continue;
    if (p.role !== 'RW' && p.role !== 'LW' && p.role !== 'ST') continue;
    const t = computeFormationTarget(p, s), rx = t.x - p.x, ry = t.y - p.y;
    if (Math.hypot(rx, ry) < 40 || rx < 22) continue;
    const sc = rx * 1.45 + (p.role === 'ST' ? 10 : 50);
    if (sc > bs) { bs = sc; br = p; bt = t; }
  }
  if (!br || !bt) return null;
  const endX = Math.min(PITCH.right - 46, br.x + Math.min(140, Math.max(96, bt.x - br.x)));
  const endY = Math.max(PITCH.top + 34, Math.min(PITCH.bottom - 34, br.y + (br.y > PITCH.cy ? -34 : 34)));
  return { playerId: br.id, startX: br.x + 16, startY: br.y, ctrlX: (br.x + endX) * 0.52, ctrlY: (br.y + endY) * 0.5 + (br.y > PITCH.cy ? 24 : -24), endX, endY };
}
