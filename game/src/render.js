// Match entity renderer and broadcast UI overlays for Solstice XI.
// Renders tactical ground indicators, expressive 2.5D players, 3D ball & velocity arcs,
// particles, broadcast scoreboard, tactical HUD bar, goal banner, and menus.

import { DIFFICULTIES, MENTALITIES, MODES, PHYSICS, TEAMS, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_HALFTIME } from './match.js';
import { STAMINA } from './stamina.js';
import {
  buildCrowdSeats,
  createStaticStadiumCanvas,
  drawAnimatedCrowd,
  drawCornerFlags,
  drawFloodlightBeams,
  drawGoalBackAndNet,
  drawGoalFrontFrame,
  drawLedPerimeterBoards,
  roundRectPath,
} from './stadium.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const staticBackdrop = createStaticStadiumCanvas();
  const seats = buildCrowdSeats();
  let interactiveButtons = [];

  function syncCanvasSize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(VIEW.width * dpr);
    const targetH = Math.round(VIEW.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pointInRect(pt, rect) {
    return pt && pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
  }

  function drawTacticalGroundOverlays(state, screen) {
    if (screen === SCREEN_TITLE) return;
    const controlled = state.players[state.controlledId];
    const ball = state.ball;

    // 1. Tactical Pass-Lane Preview when holding possession.
    if (controlled && state.ball.ownerId === controlled.id && state.passTargetId !== -1 && state.passPreview) {
      const targetMate = state.players[state.passTargetId];
      if (targetMate) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(controlled.x, controlled.y);
        ctx.lineTo(state.passPreview.x, state.passPreview.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulse = 1 + 0.1 * Math.sin(state.time * 7);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(targetMate.x, targetMate.y + 5, 21 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
        ctx.beginPath();
        ctx.arc(state.passPreview.x, state.passPreview.y, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Active Team Press Indicator (`F` / Right-Click).
    if (state.pressingActive && state.pressingId !== -1) {
      const presser = state.players[state.pressingId];
      if (presser) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(presser.x, presser.y);
        ctx.lineTo(ball.x, ball.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(presser.x, presser.y + 5, 22, 15, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '800 9.5px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#fed7aa';
        ctx.textAlign = 'center';
        ctx.fillText('PRESS', presser.x, presser.y + 29);
        ctx.restore();
      }
    }

    // 3. Controlled Player Ring, Diegetic Stamina Gauge, and Shot Charge Power Arc.
    if (controlled) {
      ctx.save();
      const rx = 24;
      const ry = 16;
      const cx = controlled.x;
      const cy = controlled.y + 5;

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.94)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const fx = cx + Math.cos(controlled.facing) * (rx + 6);
      const fy = cy + Math.sin(controlled.facing) * (ry + 5);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.8, 0, Math.PI * 2);
      ctx.fill();

      const stamRatio = Math.max(0, Math.min(1, controlled.stamina / STAMINA.max));
      const stamColor =
        controlled.exhausted || stamRatio < 0.25
          ? '#ef4444'
          : stamRatio < 0.55
            ? '#f59e0b'
            : '#4ade80';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(cx, cy + 17, 18, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
      ctx.strokeStyle = stamColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy + 17, 18, Math.PI * 0.18, Math.PI * (0.18 + 0.64 * stamRatio));
      ctx.stroke();

      if (state.chargingShot && state.shotCharge > 0.02) {
        const p = state.shotCharge;
        const chargeColor = p < 0.45 ? '#38bdf8' : p < 0.8 ? '#fbbf24' : '#f43f5e';
        const aimLen = 75 + p * 85;
        const len = Math.hypot(state.shotAimX, state.shotAimY) || 1;
        const dx = state.shotAimX / len;
        const dy = state.shotAimY / len;

        ctx.strokeStyle = chargeColor;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(cx, cy - 4);
        ctx.lineTo(cx + dx * aimLen, cy - 4 + dy * aimLen);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 30, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
        ctx.strokeStyle = chargeColor;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 30, -Math.PI * 0.85, -Math.PI * (0.85 - 0.7 * p));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPlayer(p, state, screen) {
    const club = p.team === 'home' ? TEAMS.home : state.awayClub;
    const isGK = p.role === 'GK';
    const isDiving = p.diveTimer > 0;
    const isTackling = p.tackleTimer > 0;
    const isCelebrating = state.phase === PHASE_GOAL && state.goalBanner && state.goalBanner.team === p.team;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1.12, 1.12);

    // Grounded elliptical shadow.
    ctx.fillStyle = 'rgba(5, 24, 14, 0.44)';
    ctx.beginPath();
    ctx.ellipse(2, 9.5, isDiving || isTackling ? 19 : 13.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isDiving) {
      ctx.translate(0, -6);
      ctx.rotate(p.diveDirY * 1.18);
    } else if (isTackling) {
      ctx.rotate(Math.atan2(p.tackleDirY, p.tackleDirX) * 0.3);
    }

    const speed = Math.hypot(p.vx, p.vy);
    const swing = speed > 15 ? Math.sin(p.stride) * 5.5 : 0;
    const leftLegY = isTackling ? 5 : 4 + swing;
    const rightLegY = isTackling ? 9 : 4 - swing;

    // Shorts & boots.
    ctx.fillStyle = club.shorts;
    ctx.fillRect(-7.5, 0, 6, 7.2);
    ctx.fillRect(1.5, 0, 6, 7.2);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-4.5, leftLegY + 4, 3.8, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5, rightLegY + 4, 3.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // High-contrast kit jersey.
    const jerseyMain = isGK ? club.gkPrimary : club.primary;
    const jerseyTrim = isGK ? club.gkSecondary : club.secondary;

    roundRectPath(ctx, -10.8, -13.5, 21.6, 16.5, 6);
    ctx.fillStyle = jerseyMain;
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, -10.8, -13.5, 21.6, 16.5, 6);
    ctx.clip();
    if (isGK) {
      ctx.fillStyle = jerseyTrim;
      ctx.fillRect(-11, -13.5, 22, 4.6);
    } else if (p.team === 'home') {
      ctx.fillStyle = jerseyTrim;
      ctx.fillRect(-3.4, -13.5, 6.8, 16.5);
      ctx.fillRect(-10.8, -13.5, 21.6, 3.2);
    } else {
      ctx.fillStyle = jerseyTrim;
      ctx.beginPath();
      ctx.moveTo(-11, -13.5);
      ctx.lineTo(-1.5, -13.5);
      ctx.lineTo(11, 3.2);
      ctx.lineTo(1.5, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-10.8, -13.5, 4, 16.5);
      ctx.fillRect(6.8, -13.5, 4, 16.5);
    }
    ctx.restore();

    roundRectPath(ctx, -10.8, -13.5, 21.6, 16.5, 6);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Arms / goalkeeper gloves / raised celebration fists.
    if (isDiving && isGK) {
      ctx.strokeStyle = jerseyMain;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.lineTo(-21, -15);
      ctx.moveTo(9, -8);
      ctx.lineTo(21, -15);
      ctx.stroke();
      ctx.fillStyle = club.gkGloves;
      ctx.beginPath();
      ctx.arc(-22, -16, 4.6, 0, Math.PI * 2);
      ctx.arc(22, -16, 4.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (isCelebrating) {
      const pump = Math.sin(p.celebratePhase) * 3.2;
      ctx.strokeStyle = p.skin;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9.5, -8);
      ctx.lineTo(-14.5, -21 + pump);
      ctx.moveTo(9.5, -8);
      ctx.lineTo(14.5, -21 - pump);
      ctx.stroke();
    } else if (isGK) {
      ctx.fillStyle = club.gkGloves;
      ctx.beginPath();
      ctx.arc(-11.8, -3, 3.3, 0, Math.PI * 2);
      ctx.arc(11.8, -3, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp kit number.
    ctx.font = '900 9.8px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isGK ? '#0f172a' : club.numberColor;
    if (p.team === 'home' && !isGK) {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2.5;
      ctx.strokeText(String(p.number), 0, -4.5);
    }
    ctx.fillText(String(p.number), 0, -4.5);

    // Head & hair.
    const headY = -18;
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(0, headY, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const hairShiftX = -Math.cos(p.facing) * 1.6;
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(hairShiftX, headY - 1.4, 5.8, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    if (p.exhausted && screen === SCREEN_PLAY) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(7.5, headY - 4 - Math.sin(state.time * 10) * 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (screen !== SCREEN_TITLE) {
      const showLabel = p.id === state.controlledId || p.id === state.ball.ownerId;
      if (showLabel) {
        ctx.save();
        ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = p.name;
        const w = ctx.measureText(label).width + 12;
        const ly = p.y - 34;
        roundRectPath(ctx, p.x - w * 0.5, ly - 7, w, 14, 4);
        ctx.fillStyle = p.team === 'home' ? 'rgba(159, 18, 57, 0.92)' : 'rgba(30, 58, 138, 0.92)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, p.x, ly + 0.5);
        ctx.restore();
      }
    }
  }

  function drawBall(ball) {
    ctx.save();
    const trail = ball.trail;
    if (trail.length >= 2) {
      // Ground projection shadow trail makes rising height unmistakable!
      if (ball.z > 6 || trail[trail.length - 1].z > 6) {
        ctx.strokeStyle = 'rgba(5, 24, 14, 0.28)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < trail.length; i++) {
          if (i === 0) ctx.moveTo(trail[i].x, trail[i].y);
          else ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.stroke();
      }

      // Luminous 3D velocity ribbon.
      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1];
        const curr = trail[i];
        const frac = i / trail.length;
        const isShot = curr.kind === 'shot';
        const isThrough = curr.kind === 'through';
        ctx.strokeStyle = isShot
          ? `rgba(251, 191, 36, ${frac * 0.9})`
          : isThrough
            ? `rgba(56, 189, 248, ${frac * 0.85})`
            : `rgba(224, 242, 254, ${frac * 0.82})`;
        ctx.lineWidth = (isShot ? 12.5 : 9.5) * frac;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y - prev.z * 0.94);
        ctx.lineTo(curr.x, curr.y - curr.z * 0.94);
        ctx.stroke();
      }
    }

    // Separated elliptical ground shadow directly underneath (x, y).
    const altitude = Math.max(0, ball.z);
    const shadowScale = Math.max(0.55, 1 - altitude / 240);
    const shadowAlpha = Math.max(0.32, 0.58 - altitude / 280);
    ctx.fillStyle = `rgba(3, 16, 9, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, 11 * shadowScale, 6.6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle vertical altitude hint shimmer when ball is high in flight.
    const drawX = ball.x;
    const drawY = ball.y - altitude * 0.94;
    if (altitude > 16) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(drawX, drawY + 8);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const radius = PHYSICS.ballRadius * (1 + altitude * 0.0046);
    if (ball.lastKickKind === 'shot' && Math.hypot(ball.vx, ball.vy) > 260) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
      ctx.beginPath();
      ctx.arc(drawX, drawY, radius + 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if ((ball.lastKickKind === 'pass' || ball.lastKickKind === 'through') && Math.hypot(ball.vx, ball.vy) > 220) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.34)';
      ctx.beginPath();
      ctx.arc(drawX, drawY, radius + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const ballGrad = ctx.createRadialGradient(
      drawX - radius * 0.3,
      drawY - radius * 0.35,
      radius * 0.12,
      drawX,
      drawY,
      radius
    );
    ballGrad.addColorStop(0, '#ffffff');
    ballGrad.addColorStop(0.76, '#f1f5f9');
    ballGrad.addColorStop(1, '#cbd5e1');

    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(drawX, drawY);
    ctx.rotate(ball.rollAngle);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5;
      const px = Math.cos(a) * radius * 0.43;
      const py = Math.sin(a) * radius * 0.43;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92, radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(particles) {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = Math.max(0, Math.min(1, pt.life / Math.min(0.45, pt.maxLife)));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      const sy = pt.y - pt.z * 0.85;
      if (pt.shape === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, sy);
        ctx.rotate(pt.rot);
        ctx.fillRect(-pt.size * 0.65, -pt.size * 0.34, pt.size * 1.3, pt.size * 0.68);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, sy, pt.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawClubCrest(x, y, radius, primary, secondary, isHome) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.88, -radius * 0.55);
    ctx.lineTo(radius * 0.72, radius * 0.48);
    ctx.lineTo(0, radius);
    ctx.lineTo(-radius * 0.72, radius * 0.48);
    ctx.lineTo(-radius * 0.88, -radius * 0.55);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = secondary;
    if (isHome) {
      ctx.beginPath();
      ctx.arc(0, -1, radius * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.48);
      ctx.lineTo(radius * 0.4, 0);
      ctx.lineTo(0, radius * 0.48);
      ctx.lineTo(-radius * 0.4, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBroadcastScoreboard(state) {
    const bw = 472;
    const bh = 44;
    const bx = (VIEW.width - bw) * 0.5;
    const by = 12;

    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 10);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    roundRectPath(ctx, bx + 2, by + 2, 128, bh - 4, 8);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.3)';
    ctx.fill();
    roundRectPath(ctx, bx + 206, by + 2, 128, bh - 4, 8);
    ctx.fillStyle = 'rgba(29, 78, 216, 0.34)';
    ctx.fill();

    drawClubCrest(bx + 24, by + bh * 0.5, 13, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(bx + 312, by + bh * 0.5, 13, state.awayClub.secondary, state.awayClub.primary, false);

    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(TEAMS.home.code, bx + 46, by + bh * 0.5 + 1);
    ctx.textAlign = 'right';
    ctx.fillText(state.awayClub.code, bx + 290, by + bh * 0.5 + 1);

    roundRectPath(ctx, bx + 124, by + 4, 88, bh - 8, 7);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${state.scoreHome} - ${state.scoreAway}`, bx + 168, by + bh * 0.5 + 1.5);

    roundRectPath(ctx, bx + 340, by + 5, 124, bh - 10, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    const mins = Math.floor(state.clock / 60);
    const secs = Math.floor(state.clock % 60);
    const clockText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const halfTag =
      state.phase === PHASE_FULLTIME
        ? 'FT'
        : state.phase === PHASE_HALFTIME
          ? 'HT'
          : state.modeIndex === 1
            ? 'GG'
            : state.half === 1
              ? '1ST'
              : '2ND';

    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(clockText, bx + 353, by + bh * 0.5 + 1);
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'right';
    ctx.fillText(halfTag, bx + 454, by + bh * 0.5 + 1);

    const totalPoss = state.stats.homePossessionTime + state.stats.awayPossessionTime;
    const homeShare = totalPoss > 0.2 ? state.stats.homePossessionTime / totalPoss : 0.5;
    ctx.fillStyle = TEAMS.home.primary;
    ctx.fillRect(bx + 18, by + bh + 2, (bw - 36) * homeShare, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx + 18 + (bw - 36) * homeShare, by + bh + 2, (bw - 36) * (1 - homeShare), 3);

    if (state.noticeTimer > 0 && state.noticeText && state.phase !== PHASE_GOAL) {
      ctx.globalAlpha = Math.min(1, state.noticeTimer * 2);
      const nw = Math.max(190, ctx.measureText(state.noticeText).width + 48);
      roundRectPath(ctx, (VIEW.width - nw) * 0.5, by + bh + 10, nw, 24, 12);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = '800 11.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.fillText(state.noticeText, VIEW.width * 0.5, by + bh + 22.5);
    }
    ctx.restore();
  }

  function drawBottomTacticalBar(state) {
    const controlled = state.players[state.controlledId] ?? state.players[4];
    const barY = 674;
    const barH = 36;

    ctx.save();
    roundRectPath(ctx, 84, barY, 1112, barH, 9);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.93)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`#${controlled.number} ${controlled.name}`, 100, barY + barH * 0.5 + 0.5);

    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('STAMINA', 194, barY + barH * 0.5 + 0.5);

    const meterX = 246;
    const meterW = 112;
    const meterH = 10;
    roundRectPath(ctx, meterX, barY + (barH - meterH) * 0.5, meterW, meterH, 5);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    const ratio = Math.max(0, Math.min(1, controlled.stamina / STAMINA.max));
    const fillCol =
      controlled.exhausted || ratio < 0.25 ? '#ef4444' : ratio < 0.55 ? '#f59e0b' : '#4ade80';
    if (ratio > 0.02) {
      roundRectPath(ctx, meterX, barY + (barH - meterH) * 0.5, meterW * ratio, meterH, 5);
      ctx.fillStyle = fillCol;
      ctx.fill();
    }

    let mx = 382;
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < MENTALITIES.length; i++) {
      const m = MENTALITIES[i];
      const active = i === state.mentalityIndex;
      const mw = 96;
      roundRectPath(ctx, mx, barY + 6, mw, barH - 12, 6);
      ctx.fillStyle = active ? '#fbbf24' : 'rgba(30, 41, 59, 0.9)';
      ctx.fill();
      ctx.fillStyle = active ? '#0f172a' : '#cbd5e1';
      ctx.fillText(`[${i + 1}] ${m.label}`, mx + mw * 0.5, barY + barH * 0.5 + 0.5);
      mx += mw + 6;
    }

    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(
      'WASD Move · SPACE/Click Shoot·Tackle · E Pass · R Through · F Press · Q Switch · SHIFT Sprint',
      1182,
      barY + barH * 0.5 + 0.5
    );
    ctx.restore();
  }

  function drawGoalCelebrationBanner(state) {
    const g = state.goalBanner;
    if (!g) return;
    const isHome = g.team === 'home';
    const club = isHome ? TEAMS.home : state.awayClub;

    const bw = 600;
    const bh = 68;
    const bx = (VIEW.width - bw) * 0.5;
    const by = 540;

    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(10, 16, 30, 0.95)';
    ctx.fill();
    ctx.strokeStyle = isHome ? '#fbbf24' : '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    roundRectPath(ctx, bx + 5, by + 5, 148, bh - 10, 8);
    ctx.fillStyle = isHome ? '#e11d48' : '#1d4ed8';
    ctx.fill();

    ctx.font = '900 31px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', bx + 79, by + bh * 0.5 + 1);

    ctx.textAlign = 'left';
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${club.name}  ·  ${g.scorerNumber} ${g.scorerName}`, bx + 170, by + 24);

    ctx.font = '800 12.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${g.timeStamp}   ·   ${g.speedKmh} KM/H   ·   ${g.placement}`, bx + 170, by + 48);
    ctx.restore();
  }

  function drawButton(rect, label, opts = {}) {
    const { active = false, primary = false, hovered = false } = opts;
    interactiveButtons.push(rect);
    ctx.save();
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
    if (primary) {
      ctx.fillStyle = hovered ? '#fcd34d' : '#fbbf24';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
    } else if (active) {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = hovered ? 'rgba(51, 65, 85, 0.95)' : 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
    }
    ctx.font = primary ? '900 17px "Trebuchet MS", sans-serif' : '800 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 1);
    ctx.restore();
  }

  function drawTitleOverlay(state, pointer) {
    const cw = 590;
    const ch = 424;
    const cx = (VIEW.width - cw) * 0.5;
    const cy = (VIEW.height - ch) * 0.5 + 6;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.52)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    roundRectPath(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.93)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.68)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('FLOODLIGHT 5V5 TACTICAL SOCCER', VIEW.width * 0.5, cy + 32);

    ctx.font = '900 44px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SOLSTICE XI', VIEW.width * 0.5, cy + 74);

    drawClubCrest(VIEW.width * 0.5 - 126, cy + 122, 16, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(VIEW.width * 0.5 + 126, cy + 122, 16, state.awayClub.secondary, state.awayClub.primary, false);
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fda4af';
    ctx.fillText('SOLARIS FC', VIEW.width * 0.5 - 58, cy + 122);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('VS', VIEW.width * 0.5, cy + 122);
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('AZURIA SC', VIEW.width * 0.5 + 58, cy + 122);

    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('MATCH MODE', VIEW.width * 0.5, cy + 160);
    for (let i = 0; i < MODES.length; i++) {
      const bw = 166;
      const bx = cx + 32 + i * (bw + 14);
      const rect = { x: bx, y: cy + 174, w: bw, h: 38, action: 'mode', value: i };
      drawButton(rect, MODES[i].label, { active: state.modeIndex === i, hovered: pointInRect(pointer, rect) });
    }

    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('OPPONENT DIFFICULTY', VIEW.width * 0.5, cy + 232);
    for (let i = 0; i < DIFFICULTIES.length; i++) {
      const bw = 166;
      const bx = cx + 32 + i * (bw + 14);
      const rect = { x: bx, y: cy + 246, w: bw, h: 34, action: 'difficulty', value: i };
      drawButton(rect, DIFFICULTIES[i].label, {
        active: state.difficultyIndex === i,
        hovered: pointInRect(pointer, rect),
      });
    }

    const playRect = { x: cx + 130, y: cy + 298, w: cw - 260, h: 48, action: 'start' };
    drawButton(playRect, 'KICK OFF  (ENTER / SPACE)', { primary: true, hovered: pointInRect(pointer, playRect) });

    ctx.font = '700 11.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('WASD / Arrows Move  ·  SPACE / Left-Click Charge Shot or Tackle  ·  SHIFT Sprint', VIEW.width * 0.5, cy + 372);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('E Ground Pass  ·  R Lofted Through-Ball  ·  F / Right-Click Team Press  ·  Q Switch  ·  1-3 Tactics', VIEW.width * 0.5, cy + 394);
    ctx.restore();
  }

  function drawPauseOverlay(pointer, isMuted) {
    const cw = 360;
    const ch = 264;
    const cx = (VIEW.width - cw) * 0.5;
    const cy = (VIEW.height - ch) * 0.5;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.58)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRectPath(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '900 28px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MATCH PAUSED', VIEW.width * 0.5, cy + 40);

    const btns = [
      { action: 'resume', label: 'RESUME MATCH', primary: true },
      { action: 'restart', label: 'RESTART MATCH', primary: false },
      { action: 'mute', label: isMuted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', primary: false },
      { action: 'menu', label: 'MAIN MENU', primary: false },
    ];
    for (let i = 0; i < btns.length; i++) {
      const rect = { x: cx + 44, y: cy + 72 + i * 44, w: cw - 88, h: 36, action: btns[i].action };
      drawButton(rect, btns[i].label, { primary: btns[i].primary, hovered: pointInRect(pointer, rect) });
    }
    ctx.restore();
  }

  function drawFulltimeOverlay(state, pointer) {
    const cw = 656;
    const ch = 462;
    const cx = (VIEW.width - cw) * 0.5;
    const cy = (VIEW.height - ch) * 0.5 + 10;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.54)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRectPath(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(11, 18, 34, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.74)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const won = state.scoreHome > state.scoreAway;
    const draw = state.scoreHome === state.scoreAway;
    const headline = won
      ? state.modeIndex === 2 && state.cupRound >= 2
        ? '★ SOLSTICE CUP CHAMPIONS! ★'
        : '★ FULL TIME · SOLARIS FC VICTORY ★'
      : draw
        ? 'FULL TIME · MATCH DRAWN'
        : `FULL TIME · ${state.awayClub.name} WIN`;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 13.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(headline, VIEW.width * 0.5, cy + 28);

    drawClubCrest(cx + 108, cy + 78, 22, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(cx + cw - 108, cy + 78, 22, state.awayClub.secondary, state.awayClub.primary, false);

    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS.home.name, cx + 142, cy + 78);
    ctx.textAlign = 'right';
    ctx.fillText(state.awayClub.name, cx + cw - 142, cy + 78);

    ctx.font = '900 42px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, VIEW.width * 0.5, cy + 78);

    const st = state.stats;
    const totalPoss = st.homePossessionTime + st.awayPossessionTime;
    const homePossPct = totalPoss > 0.1 ? Math.round((st.homePossessionTime / totalPoss) * 100) : 50;
    const awayPossPct = 100 - homePossPct;
    const homePassAcc = st.homePassAttempts > 0 ? Math.round((st.homePasses / st.homePassAttempts) * 100) : 0;
    const awayPassAcc = st.awayPassAttempts > 0 ? Math.round((st.awayPasses / st.awayPassAttempts) * 100) : 0;

    const rows = [
      { label: 'POSSESSION', hText: `${homePossPct}%`, aText: `${awayPossPct}%`, hVal: homePossPct, aVal: awayPossPct },
      {
        label: 'SHOTS (ON TARGET)',
        hText: `${st.homeShots} (${st.homeOnTarget})`,
        aText: `${st.awayShots} (${st.awayOnTarget})`,
        hVal: st.homeShots,
        aVal: st.awayShots,
      },
      { label: 'PASS ACCURACY', hText: `${homePassAcc}%`, aText: `${awayPassAcc}%`, hVal: homePassAcc, aVal: awayPassAcc },
      { label: 'TACKLES WON', hText: `${st.homeTackles}`, aText: `${st.awayTackles}`, hVal: st.homeTackles, aVal: st.awayTackles },
      {
        label: 'EXPECTED GOALS (xG)',
        hText: st.homeXG.toFixed(1),
        aText: st.awayXG.toFixed(1),
        hVal: st.homeXG,
        aVal: st.awayXG,
      },
    ];

    let ry = cy + 132;
    for (const row of rows) {
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#fda4af';
      ctx.textAlign = 'left';
      ctx.fillText(row.hText, cx + 48, ry);
      ctx.font = '800 11.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText(row.label, VIEW.width * 0.5, ry);
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#93c5fd';
      ctx.textAlign = 'right';
      ctx.fillText(row.aText, cx + cw - 48, ry);

      const barX = cx + 48;
      const barW = cw - 96;
      const sum = row.hVal + row.aVal;
      const share = sum > 0.001 ? row.hVal / sum : 0.5;
      roundRectPath(ctx, barX, ry + 11, barW, 6, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      roundRectPath(ctx, barX, ry + 11, Math.max(4, barW * share), 6, 3);
      ctx.fillStyle = TEAMS.home.primary;
      ctx.fill();
      roundRectPath(ctx, barX + barW * share + 2, ry + 11, Math.max(4, barW * (1 - share) - 2), 6, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ry += 36;
    }

    roundRectPath(ctx, cx + 44, cy + 318, cw - 88, 60, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText('MATCH SCORERS', VIEW.width * 0.5, cy + 332);

    const log = st.goalLog.slice(-4);
    if (log.length === 0) {
      ctx.font = '700 12.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('No goals scored — defensive masterclass', VIEW.width * 0.5, cy + 356);
    } else {
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      const spacing = (cw - 110) / log.length;
      for (let i = 0; i < log.length; i++) {
        const g = log[i];
        const gx = cx + 55 + spacing * (i + 0.5);
        ctx.fillStyle = g.team === 'home' ? '#fbbf24' : '#38bdf8';
        ctx.fillText(`${g.timeStamp} ${g.clubCode}`, gx, cy + 349);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${g.scorerName}`, gx, cy + 365);
      }
    }

    const canAdvanceCup = state.modeIndex === 2 && won && state.cupRound < 2;
    const primaryAction = canAdvanceCup ? 'next_cup' : 'restart';
    const primaryLabel = canAdvanceCup ? 'NEXT CUP ROUND (ENTER)' : 'PLAY AGAIN (ENTER)';
    const leftBtn = { x: cx + 78, y: cy + 396, w: 268, h: 44, action: primaryAction };
    const rightBtn = { x: cx + 366, y: cy + 396, w: 212, h: 44, action: 'menu' };
    drawButton(leftBtn, primaryLabel, { primary: true, hovered: pointInRect(pointer, leftBtn) });
    drawButton(rightBtn, 'MAIN MENU', { hovered: pointInRect(pointer, rightBtn) });
    ctx.restore();
  }

  function draw(state, screen, pointer = null, isMuted = false) {
    syncCanvasSize();
    interactiveButtons = [];

    ctx.fillStyle = '#0a1020';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.save();
    const shakeX = state.shake > 0.2 ? Math.sin(state.time * 62) * state.shake : 0;
    const shakeY = state.shake > 0.2 ? Math.cos(state.time * 54) * state.shake * 0.7 : 0;
    if (shakeX !== 0 || shakeY !== 0) {
      ctx.translate(shakeX, shakeY);
    }

    ctx.drawImage(staticBackdrop, 0, 0);
    drawAnimatedCrowd(ctx, seats, state);
    drawLedPerimeterBoards(ctx, state);
    drawGoalBackAndNet(ctx, 'left', state.nets.left);
    drawGoalBackAndNet(ctx, 'right', state.nets.right);
    drawTacticalGroundOverlays(state, screen);

    const sortedPlayers = [...state.players].sort((a, b) => a.y - b.y);
    let ballDrawn = false;
    for (let i = 0; i < sortedPlayers.length; i++) {
      const p = sortedPlayers[i];
      if (!ballDrawn && state.ball.z < 18 && state.ball.y < p.y) {
        drawBall(state.ball);
        ballDrawn = true;
      }
      drawPlayer(p, state, screen);
    }
    if (!ballDrawn) drawBall(state.ball);

    drawGoalFrontFrame(ctx, 'left');
    drawGoalFrontFrame(ctx, 'right');
    drawCornerFlags(ctx, state.time);
    drawParticles(ctx, state.particles);
    drawFloodlightBeams(ctx, state);
    ctx.restore();

    if (screen !== SCREEN_TITLE) {
      drawBroadcastScoreboard(state);
      drawBottomTacticalBar(state);
    }
    if (screen === SCREEN_PLAY && state.phase === PHASE_GOAL) {
      drawGoalCelebrationBanner(state);
    } else if (screen === SCREEN_TITLE) {
      drawTitleOverlay(state, pointer);
    } else if (screen === SCREEN_PAUSED) {
      drawPauseOverlay(pointer, isMuted);
    } else if (screen === SCREEN_FULLTIME) {
      drawFulltimeOverlay(state, pointer);
    }
  }

  function hitTestButton(pt) {
    for (let i = 0; i < interactiveButtons.length; i++) {
      if (pointInRect(pt, interactiveButtons[i])) return interactiveButtons[i];
    }
    return null;
  }

  return { draw, hitTestButton };
}
