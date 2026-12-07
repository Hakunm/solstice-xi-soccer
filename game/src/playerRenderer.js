// Sculpted dynamic broadcast athlete renderer, 3D rising/spinning soccer ball,
// particles, and diegetic tactical overlays (overlapping run arrows, pass target rings,
// coordinated pressing-trap cones, per-player stamina arcs, and shot-power gauges).

import { PHYSICS, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL } from './matchState.js';
import { STAMINA } from './stamina.js';
import { roundRectPath } from './pitchRenderer.js';

const FLOODLIGHT_TOWERS = [
  [18, 18], [VIEW.width - 18, 18], [18, VIEW.height - 18], [VIEW.width - 18, VIEW.height - 18],
];

export function drawTacticalOverlays(ctx, state, isTitle) {
  if (isTitle) return;
  const controlled = state.players[state.controlledId];
  const ball = state.ball;
  const isGoal = state.phase === PHASE_GOAL;

  // 1. Overlapping off-ball run arrow (curved emerald dashed arrow into space).
  if (state.overlappingRun && !isGoal) {
    const r = state.overlappingRun;
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.84)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.startX, r.startY);
    ctx.quadraticCurveTo(r.ctrlX, r.ctrlY, r.endX, r.endY);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(r.endY - r.ctrlY, r.endX - r.ctrlX);
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(r.endX + Math.cos(ang) * 4, r.endY + Math.sin(ang) * 4);
    ctx.lineTo(r.endX - Math.cos(ang - 0.55) * 12, r.endY - Math.sin(ang - 0.55) * 12);
    ctx.lineTo(r.endX - Math.cos(ang + 0.55) * 12, r.endY - Math.sin(ang + 0.55) * 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(r.endX, r.endY + 3, 13, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 2. Weighted Pass / Through-Ball Lane & Target Ring.
  if (!isGoal && controlled && ball.ownerId === controlled.id && state.passTargetId !== -1 && state.passPreview) {
    const pulse = 1 + 0.1 * Math.sin(state.time * 7);
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.58)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(controlled.x, controlled.y); ctx.lineTo(state.passPreview.x, state.passPreview.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(state.passPreview.x, state.passPreview.y + 4, 19 * pulse, 12 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  } else if (!isGoal && state.pendingPass && state.pendingPass.team === 'home') {
    const pp = state.pendingPass;
    const pulse = 1 + 0.12 * Math.sin(state.time * 10);
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(pp.targetX, pp.targetY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(pp.targetX, pp.targetY + 4, 18 * pulse, 11.5 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.beginPath(); ctx.arc(pp.targetX, pp.targetY + 4, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 3. Coordinated Pressing Trap (`[F]` teammate press) — translucent closing-down cone + pulse ring!
  if (state.pressingTrap && !isGoal) {
    const tr = state.pressingTrap;
    const spread = 0.34;
    ctx.save();
    const cg = ctx.createRadialGradient(tr.x, tr.y, 10, tr.x, tr.y, tr.range);
    cg.addColorStop(0, 'rgba(251, 146, 60, 0.36)');
    cg.addColorStop(0.7, 'rgba(249, 115, 22, 0.16)');
    cg.addColorStop(1, 'rgba(249, 115, 22, 0.02)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.arc(tr.x, tr.y, tr.range, tr.angle - spread, tr.angle + spread); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.84)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.lineTo(tr.targetX, tr.targetY); ctx.stroke();
    ctx.setLineDash([]);

    const pPulse = 1 + 0.08 * Math.sin(state.time * 10);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(tr.x, tr.y + 6, 22 * pPulse, 14 * pPulse, 0, 0, Math.PI * 2); ctx.stroke();

    roundRectPath(ctx, tr.x - 24, tr.y + 27, 48, 13, 4);
    ctx.fillStyle = 'rgba(154, 52, 18, 0.92)';
    ctx.fill();
    ctx.font = '900 8.8px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fed7aa';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PRESS', tr.x, tr.y + 34);
    ctx.restore();
  }

  // 4. Subtle per-player stamina arcs during live play.
  if (!isGoal) {
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.role === 'GK' || p.id === state.controlledId) continue;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) >= 235 && p.stamina >= 82) continue;
      const ratio = Math.max(0, Math.min(1, p.stamina / STAMINA.max));
      const col = p.exhausted || ratio < 0.28 ? '#ef4444' : ratio < 0.58 ? '#f59e0b' : '#4ade80';
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 18, 32, 0.68)';
      ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.arc(p.x, p.y + 18, 15, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(p.x, p.y + 18, 15, Math.PI * 0.2, Math.PI * (0.2 + 0.6 * ratio)); ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Controlled player golden command ring, stamina arc, and shot-power gauge.
  if (controlled) {
    ctx.save();
    const cx = controlled.x;
    const cy = controlled.y + 6;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.96)';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.ellipse(cx, cy, 25, 16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(cx + Math.cos(controlled.facing) * 31, cy + Math.sin(controlled.facing) * 21, 4, 0, Math.PI * 2); ctx.fill();

    if (!isGoal) {
      const ratio = Math.max(0, Math.min(1, controlled.stamina / STAMINA.max));
      const col = controlled.exhausted || ratio < 0.25 ? '#ef4444' : ratio < 0.55 ? '#f59e0b' : '#4ade80';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.arc(cx, cy + 19, 19, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(cx, cy + 19, 19, Math.PI * 0.18, Math.PI * (0.18 + 0.64 * ratio)); ctx.stroke();
    }

    const flash = state.lastShotFlash && state.lastShotFlash.playerId === controlled.id ? state.lastShotFlash : null;
    if ((state.chargingShot && state.shotCharge > 0.02) || flash) {
      const p = state.chargingShot ? state.shotCharge : flash.power;
      ctx.globalAlpha = state.chargingShot ? 1 : Math.min(1, flash.timer * 3);
      const col = p < 0.45 ? '#38bdf8' : p < 0.78 ? '#fbbf24' : '#fb7185';
      if (state.chargingShot) {
        const len = Math.hypot(state.shotAimX, state.shotAimY) || 1;
        const aimLen = 78 + p * 90;
        ctx.strokeStyle = col; ctx.lineWidth = 2.8; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx + (state.shotAimX / len) * aimLen, cy - 4 + (state.shotAimY / len) * aimLen); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.86)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(cx, cy - 8, 33, -Math.PI * 0.86, -Math.PI * 0.14); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.arc(cx, cy - 8, 33, -Math.PI * 0.86, -Math.PI * (0.86 - 0.72 * p)); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Sculpted broadcast athlete with 4-corner floodlight shadows & dynamic action poses. */
export function drawSculptedPlayer(ctx, p, state, isTitle) {
  const club = p.team === 'home' ? TEAMS.home : state.awayClub;
  const isGK = p.role === 'GK';
  const isDiving = p.diveTimer > 0;
  const isTackling = p.tackleTimer > 0;
  const isKicking = p.kickTimer > 0 && !isDiving && !isTackling;
  const isGoal = state.phase === PHASE_GOAL && Boolean(state.goalBanner);
  const isCelebrating = isGoal && state.goalBanner.team === p.team;
  const isSlumping = isGoal && state.goalBanner.team !== p.team && !isDiving;

  const speed = Math.hypot(p.vx, p.vy);
  const faceCos = Math.cos(p.facing);
  const strideSin = speed > 14 ? Math.sin(p.stride) : 0;
  const strideCos = speed > 14 ? Math.cos(p.stride) : 0;
  const jerseyMain = isGK ? club.gkPrimary : club.primary;
  const jerseyTrim = isGK ? club.gkSecondary : club.secondary;

  ctx.save();
  ctx.translate(p.x, p.y);

  // 4-corner directional floodlight shadows + grounded contact shadow.
  for (const [tx, ty] of FLOODLIGHT_TOWERS) {
    const dx = p.x - tx;
    const dy = p.y - ty;
    const d = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = 'rgba(4, 22, 12, 0.14)';
    ctx.beginPath();
    ctx.ellipse((dx / d) * (isDiving ? 14 : 9), (dy / d) * (isDiving ? 9 : 6) + 11, isDiving || isTackling ? 19 : 13, 6.2, Math.atan2(dy, dx) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(3, 18, 10, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 11.5, isDiving || isTackling ? 21 : 13.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(1.18, 1.18);

  if (isDiving) {
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate((p.diveDirY >= 0 ? 1 : -1) * 1.28);
    ctx.strokeStyle = club.shorts; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-7, 16); ctx.moveTo(4, 4); ctx.lineTo(8, 14); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.ellipse(-7.5, 17.5, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(8.5, 15.5, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    roundRectPath(ctx, -9.5, -13, 19, 17.5, 6);
    ctx.fillStyle = jerseyMain; ctx.fill();
    ctx.fillStyle = jerseyTrim; ctx.fillRect(-9.5, -13, 19, 4.5);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = jerseyMain; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(-7, -11); ctx.lineTo(-10, -27); ctx.moveTo(7, -11); ctx.lineTo(10, -27); ctx.stroke();
    ctx.fillStyle = club.gkGloves; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.2;
    for (const gx of [-10.5, 10.5]) { ctx.beginPath(); ctx.arc(gx, -28.5, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(0, -18.5, 5.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, -19.8, 5.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  if (isTackling) {
    const flip = Math.cos(Math.atan2(p.tackleDirY, p.tackleDirX)) < 0 ? -1 : 1;
    ctx.save();
    ctx.translate(0, 2);
    ctx.scale(flip, 1);
    ctx.rotate(-0.18);
    ctx.strokeStyle = club.socks; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(22, 5); ctx.moveTo(-2, 4); ctx.lineTo(10, 9); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.ellipse(23.5, 4.5, 4.4, 2.5, -0.2, 0, Math.PI * 2); ctx.ellipse(11, 9.5, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    roundRectPath(ctx, -6, -3, 12, 9, 3); ctx.fillStyle = club.shorts; ctx.fill();
    roundRectPath(ctx, -18, -11, 16, 13, 5); ctx.fillStyle = jerseyMain; ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(-23, 2); ctx.stroke();
    ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(-20, -12, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-21, -13.5, 5.2, Math.PI * 0.85, Math.PI * 2.1); ctx.fill();
    ctx.restore();
    ctx.restore();
    return;
  }

  const lean = (Math.min(0.18, (speed / 280) * 0.16) + (isKicking ? (p.kickKind === 'shot' ? -0.22 : -0.1) : 0)) * (faceCos >= 0 ? 1 : -1);
  ctx.translate(0, (speed > 18 && !isSlumping ? -Math.abs(strideCos) * 2.4 : 0) + (isSlumping ? 2.6 : 0));
  ctx.rotate(lean);

  // Articulated running legs, socks, shorts, and boots.
  const lX = isKicking ? -faceCos * 4.5 : strideSin * faceCos * 6.5;
  const lY = isKicking ? 3.5 : 5.5 + strideSin * 4.2;
  const rX = isKicking ? faceCos * (p.kickKind === 'shot' ? 13.5 : 9.5) : -strideSin * faceCos * 6.5;
  const rY = isKicking ? (p.kickKind === 'shot' ? 1.5 : 4.5) : 5.5 - strideSin * 4.2;

  ctx.strokeStyle = club.socks; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4.2, 1.5); ctx.lineTo(-4.2 + lX * 0.7, lY + 2.5); ctx.moveTo(4.2, 1.5); ctx.lineTo(4.2 + rX * 0.75, rY + 2.5); ctx.stroke();
  ctx.fillStyle = club.shorts; roundRectPath(ctx, -8.5, -1.5, 17, 7.2, 2.5); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(-4.2 + lX * 0.78 + faceCos * 1.4, lY + 4.4, 4.1, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(4.2 + rX * 0.85 + faceCos * 1.8, rY + 4.4, 4.3, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms / keeper gloves / raised celebration fists / slumped hands on hips.
  ctx.lineCap = 'round';
  if (isCelebrating) {
    const pump = Math.sin(p.celebratePhase) * 3.5;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(-9.5, -10); ctx.lineTo(-16, -24 + pump); ctx.moveTo(9.5, -10); ctx.lineTo(16, -24 - pump); ctx.stroke();
    ctx.strokeStyle = jerseyMain; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-9.5, -10); ctx.lineTo(-12.5, -16 + pump * 0.4); ctx.moveTo(9.5, -10); ctx.lineTo(12.5, -16 - pump * 0.4); ctx.stroke();
  } else if (isSlumping) {
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(-9.5, -9); ctx.lineTo(-13.5, -4); ctx.lineTo(-8, 0); ctx.moveTo(9.5, -9); ctx.lineTo(13.5, -4); ctx.lineTo(8, 0); ctx.stroke();
  } else {
    const sw = isKicking ? 8 : strideSin * 5.2;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-9.6, -10); ctx.lineTo(-12.8 - sw * 0.35, -3 + sw * 0.55); ctx.moveTo(9.6, -10); ctx.lineTo(12.8 + sw * 0.35, -3 - sw * 0.55); ctx.stroke();
    if (isGK) {
      ctx.fillStyle = club.gkGloves; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
      for (const gx of [-13, 13]) { ctx.beginPath(); ctx.arc(gx, -2, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
  }

  // Tapered athletic torso & high-contrast kit sash/chevron.
  const traceTorso = () => {
    ctx.beginPath();
    ctx.moveTo(-11.4, -12.5);
    ctx.quadraticCurveTo(0, -15.6, 11.4, -12.5);
    ctx.lineTo(9.2, 0.8);
    ctx.quadraticCurveTo(0, 2.4, -9.2, 0.8);
    ctx.closePath();
  };
  traceTorso();
  ctx.fillStyle = jerseyMain;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (isGK) {
    ctx.fillStyle = jerseyTrim;
    ctx.fillRect(-12, -15.5, 24, 5.2);
    ctx.fillRect(-12, -5.5, 24, 2.4);
  } else if (p.team === 'home') {
    ctx.fillStyle = jerseyTrim;
    ctx.beginPath(); ctx.moveTo(-11.5, -15); ctx.lineTo(-2.5, -15); ctx.lineTo(11, 2.5); ctx.lineTo(2, 2.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = club.accent; ctx.fillRect(-12, -15.5, 4, 8); ctx.fillRect(8, -15.5, 4, 8);
  } else {
    ctx.fillStyle = jerseyTrim;
    ctx.fillRect(-12, -15.5, 4.4, 18); ctx.fillRect(7.6, -15.5, 4.4, 18);
    ctx.beginPath(); ctx.moveTo(-10, -14.5); ctx.lineTo(0, -5.5); ctx.lineTo(10, -14.5); ctx.lineTo(10, -10.2); ctx.lineTo(0, -1.2); ctx.lineTo(-10, -10.2); ctx.closePath(); ctx.fill();
  }
  const hi = ctx.createLinearGradient(-11, -15, 11, 2);
  hi.addColorStop(0, 'rgba(255,255,255,0.24)'); hi.addColorStop(0.5, 'rgba(255,255,255,0)'); hi.addColorStop(1, 'rgba(15,23,42,0.24)');
  ctx.fillStyle = hi; ctx.fillRect(-13, -16, 26, 20);
  ctx.restore();

  traceTorso();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.86)'; ctx.lineWidth = 1.5; ctx.stroke();

  // Crisp jersey number.
  ctx.font = '900 9.6px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isGK ? '#0f172a' : club.numberColor;
  if (!isGK) {
    ctx.strokeStyle = p.team === 'home' ? '#7f1d1d' : '#ffffff';
    ctx.lineWidth = p.team === 'home' ? 2.4 : 1.7;
    ctx.strokeText(String(p.number), 0, -6);
  }
  ctx.fillText(String(p.number), 0, -6);

  // Sculpted head & directional hair.
  const headY = isSlumping ? -16.8 : -19.2;
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(faceCos * 0.8, headY, 6.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.74)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(-faceCos * 1.4, headY - 1.5, 5.7, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
  if (p.exhausted && !isTitle) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(7.5, headY - 4 - Math.sin(state.time * 10) * 2, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (!isTitle && (p.id === state.controlledId || p.id === state.ball.ownerId)) {
    ctx.save();
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(p.name).width + 12;
    const ly = p.y - 38;
    roundRectPath(ctx, p.x - w * 0.5, ly - 7.5, w, 15, 4);
    ctx.fillStyle = p.team === 'home' ? 'rgba(159, 18, 57, 0.94)' : 'rgba(30, 58, 138, 0.94)';
    ctx.fill();
    ctx.strokeStyle = p.id === state.controlledId ? 'rgba(251, 191, 36, 0.9)' : 'rgba(248, 250, 252, 0.32)';
    ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillText(p.name, p.x, ly + 0.5);
    ctx.restore();
  }
}

export function drawBall(ctx, ball) {
  ctx.save();
  const trail = ball.trail;
  if (trail.length >= 2) {
    if (ball.z > 6 || trail[trail.length - 1].z > 6) {
      ctx.strokeStyle = 'rgba(4, 20, 10, 0.36)';
      ctx.lineWidth = 5.2; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < trail.length; i++) { if (i === 0) ctx.moveTo(trail[i].x, trail[i].y); else ctx.lineTo(trail[i].x, trail[i].y); }
      ctx.stroke();
      if (ball.lastKickKind === 'shot') {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
        ctx.lineWidth = 1.4;
        for (let i = 4; i < trail.length; i += 4) {
          if (trail[i].z > 14) {
            ctx.beginPath(); ctx.moveTo(trail[i].x, trail[i].y); ctx.lineTo(trail[i].x, trail[i].y - trail[i].z * 1.16); ctx.stroke();
          }
        }
      }
    }
    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i - 1];
      const curr = trail[i];
      const frac = i / trail.length;
      const isShot = curr.kind === 'shot';
      const isThrough = curr.kind === 'through';
      ctx.strokeStyle = isShot ? `rgba(251,191,36,${frac * 0.94})` : isThrough ? `rgba(56,189,248,${frac * 0.88})` : `rgba(224,242,254,${frac * 0.84})`;
      ctx.lineWidth = (isShot ? 15 : 10) * frac;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y - prev.z * 1.16); ctx.lineTo(curr.x, curr.y - curr.z * 1.16); ctx.stroke();
      if (isShot && frac > 0.35) {
        ctx.strokeStyle = `rgba(255, 253, 230, ${frac * 0.78})`;
        ctx.lineWidth = 4.4 * frac;
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y - prev.z * 1.16); ctx.lineTo(curr.x, curr.y - curr.z * 1.16); ctx.stroke();
      }
    }
  }

  const alt = Math.max(0, ball.z);
  const sc = Math.max(0.55, 1 - alt / 260);
  ctx.fillStyle = `rgba(2, 14, 8, ${Math.max(0.35, 0.62 - alt / 300)})`;
  ctx.beginPath(); ctx.ellipse(ball.x + 2, ball.y + 4, 11.5 * sc, 6.8 * sc, 0, 0, Math.PI * 2); ctx.fill();

  const drawX = ball.x;
  const drawY = ball.y - alt * 1.16;
  if (alt > 14) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.52)';
    ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(drawX, drawY + 9); ctx.stroke();
    ctx.setLineDash([]);
  }

  const r = PHYSICS.ballRadius * (1 + alt * 0.0052);
  const spd = Math.hypot(ball.vx, ball.vy);
  if (ball.lastKickKind === 'shot' && spd > 240) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.44)';
    ctx.beginPath(); ctx.arc(drawX, drawY, r + 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)'; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.arc(drawX, drawY, r + 4.2, ball.rollAngle, ball.rollAngle + 1.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(drawX, drawY, r + 4.2, ball.rollAngle + Math.PI, ball.rollAngle + Math.PI + 1.35); ctx.stroke();
  } else if ((ball.lastKickKind === 'pass' || ball.lastKickKind === 'through') && spd > 200) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.beginPath(); ctx.arc(drawX, drawY, r + 5, 0, Math.PI * 2); ctx.fill();
  }

  const bg = ctx.createRadialGradient(drawX - r * 0.3, drawY - r * 0.34, r * 0.12, drawX, drawY, r);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.74, '#f1f5f9'); bg.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(drawX, drawY, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(drawX, drawY, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(drawX, drawY); ctx.rotate(ball.rollAngle);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5;
    if (k === 0) ctx.moveTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
    else ctx.lineTo(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44);
  }
  ctx.closePath(); ctx.fill();
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(drawX, drawY, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  ctx.save();
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / Math.min(0.45, pt.maxLife)));
    ctx.fillStyle = pt.color;
    const sy = pt.y - pt.z * 0.9;
    if (pt.shape === 'confetti') {
      ctx.save(); ctx.translate(pt.x, sy); ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size * 0.68, -pt.size * 0.35, pt.size * 1.36, pt.size * 0.7);
      ctx.restore();
    } else if (pt.shape === 'spark') {
      ctx.save(); ctx.translate(pt.x, sy); ctx.rotate(Math.atan2(pt.vy, pt.vx));
      ctx.fillRect(-pt.size * 1.1, -pt.size * 0.28, pt.size * 2.2, pt.size * 0.56);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(pt.x, sy, pt.size * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
