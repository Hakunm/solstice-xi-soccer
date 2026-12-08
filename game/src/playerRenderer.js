// Sculpted 2.5D broadcast athlete renderer, 3D rising/spinning soccer ball, particles,
// penalty shootout aim reticle, and diegetic tactical overlays.

import { PHYSICS, PITCH, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL, PHASE_PENALTIES } from './matchState.js';
import { STAMINA } from './stamina.js';
import { roundRectPath } from './pitchRenderer.js';

const TOWERS = [[22, 22], [VIEW.width - 22, 22], [22, VIEW.height - 22], [VIEW.width - 22, VIEW.height - 22]];
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); };
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
const seg = (c, x1, y1, x2, y2, x3, y3, x4, y4) => {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  if (x3 !== undefined) { c.moveTo(x3, y3); c.lineTo(x4, y4); }
  c.stroke();
};

export function drawTacticalOverlays(ctx, state, isTitle) {
  if (isTitle) return;
  const ctrl = state.players[state.controlledId], ball = state.ball, isGoal = state.phase === PHASE_GOAL;

  if (state.phase === PHASE_PENALTIES && state.penalties?.subPhase === 'aim') {
    const pen = state.penalties;
    ctx.save();
    if (pen.turn === 'home') {
      ctx.strokeStyle = 'rgba(251,191,36,0.75)'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 6]); seg(ctx, ball.x, ball.y, PITCH.right - 2, pen.aimY); ctx.setLineDash([]);
      const col = pen.charge < 0.45 ? '#38bdf8' : pen.charge < 0.78 ? '#fbbf24' : '#fb7185';
      ctx.strokeStyle = col; ctx.lineWidth = 3; dot(ctx, PITCH.right - 4, pen.aimY, 13 + pen.charge * 6); ctx.stroke();
      ctx.fillStyle = col; dot(ctx, PITCH.right - 4, pen.aimY, 4); ctx.fill();
    } else { ctx.strokeStyle = 'rgba(74,222,128,0.85)'; ctx.lineWidth = 2.6; dot(ctx, PITCH.right - 16, PITCH.cy + pen.keeperDiveY * 42, 15); ctx.stroke(); }
    ctx.restore(); return;
  }

  if (state.overlappingRun && !isGoal) {
    const r = state.overlappingRun, a = Math.atan2(r.endY - r.ctrlY, r.endX - r.ctrlX);
    ctx.save(); ctx.strokeStyle = 'rgba(74,222,128,0.88)'; ctx.lineWidth = 3.2; ctx.setLineDash([8, 6]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r.startX, r.startY); ctx.quadraticCurveTo(r.ctrlX, r.ctrlY, r.endX, r.endY); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.moveTo(r.endX + Math.cos(a) * 5, r.endY + Math.sin(a) * 5); ctx.lineTo(r.endX - Math.cos(a - 0.55) * 13, r.endY - Math.sin(a - 0.55) * 13); ctx.lineTo(r.endX - Math.cos(a + 0.55) * 13, r.endY - Math.sin(a + 0.55) * 13); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(74,222,128,0.48)'; ctx.lineWidth = 1.9; ell(ctx, r.endX, r.endY + 3, 14, 8.5); ctx.stroke(); ctx.restore();
  }

  const pt = !isGoal && ctrl && ball.ownerId === ctrl.id && state.passTargetId !== -1 && state.passPreview
    ? [ctrl.x, ctrl.y, state.passPreview.x, state.passPreview.y]
    : !isGoal && state.pendingPass?.team === 'home' ? [ball.x, ball.y, state.pendingPass.targetX, state.pendingPass.targetY] : null;
  if (pt) {
    const [fx, fy, tx, ty] = pt, pl = 1 + 0.1 * Math.sin(state.time * 9);
    ctx.save(); ctx.strokeStyle = 'rgba(125,211,252,0.56)'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 6]); seg(ctx, fx, fy, tx, ty); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(56,189,248,0.94)'; ctx.lineWidth = 2.7; ell(ctx, tx, ty + 5, 21 * pl, 13 * pl); ctx.stroke();
    ctx.fillStyle = 'rgba(125,211,252,0.9)'; dot(ctx, tx, ty + 5, 4); ctx.fill(); ctx.restore();
  }

  if (state.pressingTrap && !isGoal) {
    const tr = state.pressingTrap, pl = 1 + 0.08 * Math.sin(state.time * 10);
    ctx.save();
    const cg = ctx.createRadialGradient(tr.x, tr.y, 12, tr.x, tr.y, tr.range);
    cg.addColorStop(0, 'rgba(251,146,60,0.42)'); cg.addColorStop(0.7, 'rgba(249,115,22,0.18)'); cg.addColorStop(1, 'rgba(249,115,22,0.02)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.arc(tr.x, tr.y, tr.range, tr.angle - 0.35, tr.angle + 0.35); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(251,146,60,0.88)'; ctx.lineWidth = 2.3; ctx.setLineDash([6, 5]); seg(ctx, tr.x, tr.y, tr.targetX, tr.targetY); ctx.setLineDash([]);
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.8; ell(ctx, tr.x, tr.y + 8, 25 * pl, 15.5 * pl); ctx.stroke();
    roundRectPath(ctx, tr.x - 26, tr.y - 52, 52, 15, 4); ctx.fillStyle = 'rgba(154,52,18,0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251,146,60,0.9)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.font = '900 9.5px "Trebuchet MS",sans-serif'; ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PRESS', tr.x, tr.y - 44); ctx.restore();
  }

  if (!isGoal) {
    for (const p of state.players) {
      if (p.freshLegsTimer > 0) { ctx.save(); ctx.strokeStyle = 'rgba(74,222,128,0.74)'; ctx.lineWidth = 2; ell(ctx, p.x, p.y + 8, 25, 15); ctx.stroke(); ctx.restore(); }
      if (p.role === 'GK' || p.id === state.controlledId || (Math.hypot(p.x - ball.x, p.y - ball.y) >= 245 && p.stamina >= 82)) continue;
      const rt = Math.max(0, Math.min(1, p.stamina / STAMINA.max));
      ctx.save(); ctx.strokeStyle = 'rgba(10,18,32,0.72)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y + 22, 16, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      ctx.strokeStyle = p.exhausted || rt < 0.28 ? '#ef4444' : rt < 0.58 ? '#f59e0b' : '#4ade80'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y + 22, 16, Math.PI * 0.2, Math.PI * (0.2 + 0.6 * rt)); ctx.stroke(); ctx.restore();
    }
  }

  if (ctrl) {
    ctx.save();
    const cx = ctrl.x, cy = ctrl.y + 8;
    ctx.strokeStyle = 'rgba(251,191,36,0.34)'; ctx.lineWidth = 5.5; ell(ctx, cx, cy, 28, 17.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(251,191,36,0.98)'; ctx.lineWidth = 2.6; ell(ctx, cx, cy, 27, 17); ctx.stroke();
    ctx.fillStyle = '#fef08a'; dot(ctx, cx + Math.cos(ctrl.facing) * 33, cy + Math.sin(ctrl.facing) * 22, 4.4); ctx.fill();
    if (!isGoal) {
      const rt = Math.max(0, Math.min(1, ctrl.stamina / STAMINA.max));
      ctx.strokeStyle = 'rgba(15,23,42,0.84)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy + 20, 20, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
      ctx.strokeStyle = ctrl.exhausted || rt < 0.25 ? '#ef4444' : rt < 0.55 ? '#f59e0b' : '#4ade80'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(cx, cy + 20, 20, Math.PI * 0.18, Math.PI * (0.18 + 0.64 * rt)); ctx.stroke();
    }
    const fl = state.lastShotFlash?.playerId === ctrl.id ? state.lastShotFlash : null;
    if ((state.chargingShot && state.shotCharge > 0.02) || fl) {
      const p = state.chargingShot ? state.shotCharge : fl.power, col = p < 0.45 ? '#38bdf8' : p < 0.78 ? '#fbbf24' : '#fb7185';
      ctx.globalAlpha = state.chargingShot ? 1 : Math.min(1, fl.timer * 3);
      if (state.chargingShot) {
        const l = Math.hypot(state.shotAimX, state.shotAimY) || 1, al = 84 + p * 92;
        ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); seg(ctx, cx, cy - 6, cx + (state.shotAimX / l) * al, cy - 6 + (state.shotAimY / l) * al); ctx.setLineDash([]);
      }
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(15,23,42,0.88)'; ctx.lineWidth = 7.4; ctx.beginPath(); ctx.arc(cx, cy - 11, 36, -Math.PI * 0.86, -Math.PI * 0.14); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4.8; ctx.beginPath(); ctx.arc(cx, cy - 11, 36, -Math.PI * 0.86, -Math.PI * (0.86 - 0.72 * p)); ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawSculptedPlayer(ctx, p, state, isTitle) {
  const club = p.team === 'home' ? TEAMS.home : state.awayClub, isGK = p.role === 'GK';
  const isDiv = p.diveTimer > 0, isTck = p.tackleTimer > 0, isKck = p.kickTimer > 0 && !isDiv && !isTck;
  const isGoal = state.phase === PHASE_GOAL && Boolean(state.goalBanner);
  const isCel = isGoal && state.goalBanner.team === p.team, isSlu = isGoal && state.goalBanner.team !== p.team && !isDiv;
  const spd = Math.hypot(p.vx, p.vy), fc = Math.cos(p.facing), sS = spd > 14 ? Math.sin(p.stride) : 0, sC = spd > 14 ? Math.cos(p.stride) : 0;
  const jM = isGK ? club.gkPrimary : club.primary, jT = isGK ? club.gkSecondary : club.secondary;

  ctx.save(); ctx.translate(p.x, p.y);
  for (const [tx, ty] of TOWERS) {
    const dx = p.x - tx, dy = p.y - ty, d = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = 'rgba(3,19,10,0.14)'; ell(ctx, (dx / d) * (isDiv ? 16 : 10.5), (dy / d) * (isDiv ? 10 : 6.5) + 13, isDiv || isTck ? 22 : 14.5, 6.8, Math.atan2(dy, dx) * 0.25); ctx.fill();
  }
  ctx.fillStyle = 'rgba(2,16,9,0.5)'; ell(ctx, 0, 13.5, isDiv || isTck ? 24 : 15, 7); ctx.fill();
  ctx.scale(1.31, 1.31); ctx.lineCap = 'round';

  if (isDiv) {
    ctx.save(); ctx.translate(0, -11); ctx.rotate((p.diveDirY >= 0 ? 1 : -1) * 1.28);
    ctx.strokeStyle = club.shorts; ctx.lineWidth = 5.4; seg(ctx, -4, 5, -7.5, 17.5, 4, 5, 8, 15.5);
    ctx.fillStyle = '#0f172a'; ell(ctx, -8, 19, 3.8, 2.3); ctx.fill(); ell(ctx, 8.5, 17, 3.8, 2.3); ctx.fill();
    roundRectPath(ctx, -10.5, -14, 21, 19, 6); ctx.fillStyle = jM; ctx.fill(); ctx.fillStyle = jT; ctx.fillRect(-10.5, -14, 21, 5);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = jM; ctx.lineWidth = 5; seg(ctx, -7.5, -11.5, -10.5, -28.5, 7.5, -11.5, 10.5, -28.5);
    ctx.fillStyle = club.gkGloves; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2;
    for (const gx of [-11, 11]) { dot(ctx, gx, -30, 5.2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = p.skin; dot(ctx, 0, -19.5, 5.6); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, -21, 5.3, Math.PI, Math.PI * 2); ctx.fill();
    ctx.restore(); ctx.restore(); return;
  }

  if (isTck) {
    ctx.save(); ctx.translate(0, 2); ctx.scale(Math.cos(Math.atan2(p.tackleDirY, p.tackleDirX)) < 0 ? -1 : 1, 1); ctx.rotate(-0.18);
    ctx.strokeStyle = club.socks; ctx.lineWidth = 4.6; seg(ctx, 2, 3, 24, 5, -2, 4, 11, 9.5);
    ctx.fillStyle = '#0f172a'; ell(ctx, 25.5, 4.5, 4.6, 2.6, -0.2); ctx.fill(); ell(ctx, 12, 10, 3.8, 2.3); ctx.fill();
    roundRectPath(ctx, -6.5, -3.5, 13, 9.5, 3); ctx.fillStyle = club.shorts; ctx.fill();
    roundRectPath(ctx, -19, -12, 17, 14, 5); ctx.fillStyle = jM; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.4; seg(ctx, -16, -6, -24, 2.5);
    ctx.fillStyle = p.skin; dot(ctx, -21, -13, 5.5); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-22, -14.5, 5.1, Math.PI * 0.85, Math.PI * 2.1); ctx.fill();
    ctx.restore(); ctx.restore(); return;
  }

  ctx.translate(0, (spd > 18 && !isSlu ? -Math.abs(sC) * 2.6 : 0) + (isSlu ? 2.6 : 0));
  ctx.rotate((Math.min(0.2, (spd / 280) * 0.17) + (isKck ? (p.kickKind === 'shot' ? -0.24 : -0.11) : 0)) * (fc >= 0 ? 1 : -1));

  const lX = isKck ? -fc * 5 : sS * fc * 7.2, lY = isKck ? 4 : 6.2 + sS * 4.5;
  const rX = isKck ? fc * (p.kickKind === 'shot' ? 14.5 : 10) : -sS * fc * 7.2, rY = isKck ? (p.kickKind === 'shot' ? 1.5 : 4.8) : 6.2 - sS * 4.5;
  ctx.strokeStyle = p.skin; ctx.lineWidth = 4.6; seg(ctx, -4.4, 1.8, -4.4 + lX * 0.45, lY * 0.6 + 1.5, 4.4, 1.8, 4.4 + rX * 0.45, rY * 0.6 + 1.5);
  ctx.strokeStyle = club.socks; ctx.lineWidth = 4.3; seg(ctx, -4.4 + lX * 0.4, lY * 0.55 + 1.8, -4.4 + lX * 0.78, lY + 3.4, 4.4 + rX * 0.4, rY * 0.55 + 1.8, 4.4 + rX * 0.82, rY + 3.4);

  ctx.fillStyle = club.shorts; roundRectPath(ctx, -9, -1.6, 18, 7.6, 2.8); ctx.fill();
  ctx.fillStyle = jT; ctx.fillRect(-8.8, -0.5, 1.8, 5.2); ctx.fillRect(7, -0.5, 1.8, 5.2);
  ctx.fillStyle = '#0f172a'; ell(ctx, -4.4 + lX * 0.84 + fc * 1.5, lY + 5.2, 4.3, 2.4); ctx.fill(); ell(ctx, 4.4 + rX * 0.88 + fc * 1.9, rY + 5.2, 4.5, 2.4); ctx.fill();

  if (isCel) {
    const pm = Math.sin(p.celebratePhase) * 3.8;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.6; seg(ctx, -10.5, -11.5, -17, -26 + pm, 10.5, -11.5, 17, -26 - pm);
    ctx.strokeStyle = jM; ctx.lineWidth = 5.6; seg(ctx, -10.5, -11.5, -13.5, -17.5 + pm * 0.4, 10.5, -11.5, 13.5, -17.5 - pm * 0.4);
  } else if (isSlu) {
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-10, -10.5); ctx.lineTo(-14.5, -4.5); ctx.lineTo(-8.5, 0); ctx.moveTo(10, -10.5); ctx.lineTo(14.5, -4.5); ctx.lineTo(8.5, 0); ctx.stroke();
  } else {
    const sw = isKck ? 8.5 : sS * 5.6;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.3; seg(ctx, -10.5, -11.5, -14 - sw * 0.35, -3 + sw * 0.55, 10.5, -11.5, 14 + sw * 0.35, -3 - sw * 0.55);
    ctx.strokeStyle = jM; ctx.lineWidth = 5.4; seg(ctx, -10.2, -12, -12.5 - sw * 0.16, -7.8 + sw * 0.2, 10.2, -12, 12.5 + sw * 0.16, -7.8 - sw * 0.2);
    if (isGK) { ctx.fillStyle = club.gkGloves; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.1; for (const gx of [-14.2, 14.2]) { dot(ctx, gx, -2.5, 4); ctx.fill(); ctx.stroke(); } }
  }

  const torso = () => { ctx.beginPath(); ctx.moveTo(-12.2, -14.2); ctx.quadraticCurveTo(0, -17.4, 12.2, -14.2); ctx.lineTo(9.2, 0.8); ctx.quadraticCurveTo(0, 2.5, -9.2, 0.8); ctx.closePath(); };
  torso(); ctx.fillStyle = jM; ctx.fill(); ctx.save(); ctx.clip();
  if (isGK) { ctx.fillStyle = jT; ctx.fillRect(-13, -17.5, 26, 5.5); ctx.fillRect(-13, -6, 26, 2.6); }
  else if (p.team === 'home') {
    ctx.fillStyle = jT; ctx.beginPath(); ctx.moveTo(-12, -17); ctx.lineTo(-2.5, -17); ctx.lineTo(11.5, 2.5); ctx.lineTo(2, 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = club.accent; ctx.fillRect(-13, -17.5, 4.2, 9); ctx.fillRect(8.8, -17.5, 4.2, 9);
  } else {
    ctx.fillStyle = jT; ctx.fillRect(-13, -17.5, 4.5, 20); ctx.fillRect(8.5, -17.5, 4.5, 20);
    ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(0, -6); ctx.lineTo(11, -16); ctx.lineTo(11, -11.4); ctx.lineTo(0, -1.4); ctx.lineTo(-11, -11.4); ctx.closePath(); ctx.fill();
  }
  const hi = ctx.createLinearGradient(-12, -17, 12, 2);
  hi.addColorStop(0, 'rgba(255,255,255,0.28)'); hi.addColorStop(0.48, 'rgba(255,255,255,0)'); hi.addColorStop(1, 'rgba(15,23,42,0.28)');
  ctx.fillStyle = hi; ctx.fillRect(-14, -18, 28, 22); ctx.restore();

  torso(); ctx.strokeStyle = 'rgba(15,23,42,0.88)'; ctx.lineWidth = 1.45; ctx.stroke();
  ctx.strokeStyle = jT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-4, -15.2); ctx.lineTo(0, -12.4); ctx.lineTo(4, -15.2); ctx.stroke();

  ctx.font = '900 10px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = isGK ? '#0f172a' : club.numberColor;
  if (!isGK) { ctx.strokeStyle = p.team === 'home' ? '#7f1d1d' : '#fff'; ctx.lineWidth = p.team === 'home' ? 2.4 : 1.8; ctx.strokeText(String(p.number), 0, -6.5); }
  ctx.fillText(String(p.number), 0, -6.5);

  const hy = isSlu ? -18.5 : -21.2;
  ctx.fillStyle = p.skin; dot(ctx, fc * 0.7, hy, 5.8); ctx.fill(); ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.lineWidth = 1.15; ctx.stroke();
  ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-fc * 1.3, hy - 1.5, 5.4, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
  if (p.exhausted && !isTitle) { ctx.fillStyle = '#38bdf8'; dot(ctx, 7.5, hy - 4 - Math.sin(state.time * 10) * 2, 2.2); ctx.fill(); }
  ctx.restore();

  if (!isTitle && (p.id === state.controlledId || p.id === state.ball.ownerId)) {
    ctx.save(); ctx.font = '800 10.5px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const bdg = p.isSub ? `${p.name} ★` : p.name, w = ctx.measureText(bdg).width + 13, ly = p.y - 43;
    roundRectPath(ctx, p.x - w * 0.5, ly - 7.5, w, 15, 4);
    ctx.fillStyle = p.team === 'home' ? 'rgba(159,18,57,0.95)' : 'rgba(30,58,138,0.95)'; ctx.fill();
    ctx.strokeStyle = p.id === state.controlledId ? 'rgba(251,191,36,0.95)' : 'rgba(248,250,252,0.34)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillText(bdg, p.x, ly + 0.5); ctx.restore();
  }
}

export function drawBall(ctx, ball) {
  ctx.save();
  const tr = ball.trail;
  if (tr.length >= 2) {
    if (ball.z > 6 || tr[tr.length - 1].z > 6) {
      ctx.strokeStyle = 'rgba(4,20,10,0.38)'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
      ctx.beginPath(); tr.forEach((t, i) => (i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y))); ctx.stroke();
      if (ball.lastKickKind === 'shot') { ctx.strokeStyle = 'rgba(254,240,138,0.42)'; ctx.lineWidth = 1.5; for (let i = 4; i < tr.length; i += 4) if (tr[i].z > 14) seg(ctx, tr[i].x, tr[i].y, tr[i].x, tr[i].y - tr[i].z * 1.18); }
    }
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i], f = i / tr.length, isS = b.kind === 'shot', isT = b.kind === 'through';
      ctx.strokeStyle = isS ? `rgba(251,191,36,${f * 0.95})` : isT ? `rgba(56,189,248,${f * 0.9})` : `rgba(224,242,254,${f * 0.85})`;
      ctx.lineWidth = (isS ? 15.5 : 10.5) * f; ctx.lineCap = 'round'; seg(ctx, a.x, a.y - a.z * 1.18, b.x, b.y - b.z * 1.18);
      if (isS && f > 0.32) { ctx.strokeStyle = `rgba(255,253,232,${f * 0.82})`; ctx.lineWidth = 4.6 * f; seg(ctx, a.x, a.y - a.z * 1.18, b.x, b.y - b.z * 1.18); }
    }
  }
  const alt = Math.max(0, ball.z), sc = Math.max(0.55, 1 - alt / 260);
  ctx.fillStyle = `rgba(2,14,8,${Math.max(0.36, 0.64 - alt / 300)})`; ell(ctx, ball.x + 2, ball.y + 4, 12 * sc, 7 * sc); ctx.fill();
  const dx = ball.x, dy = ball.y - alt * 1.18;
  if (alt > 14) { ctx.strokeStyle = 'rgba(254,240,138,0.56)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); seg(ctx, ball.x, ball.y, dx, dy + 9); ctx.setLineDash([]); }
  const r = PHYSICS.ballRadius * (1.04 + alt * 0.0054), spd = Math.hypot(ball.vx, ball.vy);
  if (ball.lastKickKind === 'shot' && spd > 240) {
    ctx.fillStyle = 'rgba(253,224,71,0.46)'; dot(ctx, dx, dy, r + 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,251,235,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(dx, dy, r + 4.4, ball.rollAngle, ball.rollAngle + 1.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(dx, dy, r + 4.4, ball.rollAngle + Math.PI, ball.rollAngle + Math.PI + 1.35); ctx.stroke();
  } else if ((ball.lastKickKind === 'pass' || ball.lastKickKind === 'through') && spd > 200) { ctx.fillStyle = 'rgba(125,211,252,0.38)'; dot(ctx, dx, dy, r + 5.2); ctx.fill(); }
  const bg = ctx.createRadialGradient(dx - r * 0.3, dy - r * 0.34, r * 0.12, dx, dy, r);
  bg.addColorStop(0, '#fff'); bg.addColorStop(0.74, '#f1f5f9'); bg.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bg; dot(ctx, dx, dy, r); ctx.fill();
  ctx.save(); dot(ctx, dx, dy, r); ctx.clip(); ctx.translate(dx, dy); ctx.rotate(ball.rollAngle);
  ctx.fillStyle = '#0f172a'; ctx.beginPath();
  for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5; k ? ctx.lineTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44) : ctx.moveTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44); }
  ctx.closePath(); ctx.fill();
  for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5; dot(ctx, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.3); ctx.fill(); }
  ctx.restore(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; dot(ctx, dx, dy, r); ctx.stroke(); ctx.restore();
}

export function drawParticles(ctx, particles) {
  ctx.save();
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / Math.min(0.45, pt.maxLife)));
    ctx.fillStyle = pt.color; const sy = pt.y - pt.z * 0.9;
    if (pt.shape === 'confetti') { ctx.save(); ctx.translate(pt.x, sy); ctx.rotate(pt.rot); ctx.fillRect(-pt.size * 0.68, -pt.size * 0.35, pt.size * 1.36, pt.size * 0.7); ctx.restore(); }
    else if (pt.shape === 'spark') { ctx.save(); ctx.translate(pt.x, sy); ctx.rotate(Math.atan2(pt.vy, pt.vx)); ctx.fillRect(-pt.size * 1.1, -pt.size * 0.28, pt.size * 2.2, pt.size * 0.56); ctx.restore(); }
    else { dot(ctx, pt.x, sy, pt.size * 0.55); ctx.fill(); }
  }
  ctx.restore();
}
