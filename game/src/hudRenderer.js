// Broadcast HUD, Scoreboard, Tactical Bar, GOAL Lower-Third, Title/Pause Menus,
// and Full-Time Broadcast Match Desk with Man-of-the-Match & Live Pitch Shot-Map/Pass-Network.

import { DIFFICULTIES, FORMATIONS, MENTALITIES, MODES, PITCH, TEAMS, VIEW } from './config.js';
import { computeManOfTheMatch, PHASE_FULLTIME, PHASE_GOAL, PHASE_HALFTIME } from './matchState.js';
import { STAMINA } from './stamina.js';
import {
  buildCrowdSeats, createStaticStadiumCanvas, drawAnimatedCrowd, drawCornerFlags,
  drawFloodlightBeams, drawGoalBackAndNet, drawGoalFrontFrame, drawLedPerimeterBoards, roundRectPath,
} from './pitchRenderer.js';
import { drawBall, drawParticles, drawSculptedPlayer, drawTacticalOverlays } from './playerRenderer.js';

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
    const w = Math.round(VIEW.width * dpr);
    const h = Math.round(VIEW.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pointInRect(pt, r) {
    return pt && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  function drawClubCrest(x, y, r, primary, secondary, isHome) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.88, -r * 0.55); ctx.lineTo(r * 0.72, r * 0.48);
    ctx.lineTo(0, r); ctx.lineTo(-r * 0.72, r * 0.48); ctx.lineTo(-r * 0.88, -r * 0.55);
    ctx.closePath();
    ctx.fillStyle = primary; ctx.fill();
    ctx.strokeStyle = secondary; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = secondary;
    if (isHome) {
      ctx.beginPath(); ctx.arc(0, -1, r * 0.34, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(0, -r * 0.48); ctx.lineTo(r * 0.4, 0); ctx.lineTo(0, r * 0.48); ctx.lineTo(-r * 0.4, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawBroadcastScoreboard(state) {
    const bw = 486, bh = 46, bx = (VIEW.width - bw) * 0.5, by = 11;
    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 11);
    ctx.fillStyle = 'rgba(9, 15, 30, 0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)'; ctx.lineWidth = 1.5; ctx.stroke();

    roundRectPath(ctx, bx + 2, by + 2, 132, bh - 4, 9);
    ctx.fillStyle = 'rgba(220, 20, 60, 0.34)'; ctx.fill();
    roundRectPath(ctx, bx + 214, by + 2, 132, bh - 4, 9);
    ctx.fillStyle = 'rgba(29, 78, 216, 0.36)'; ctx.fill();

    drawClubCrest(bx + 25, by + bh * 0.5, 13.5, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(bx + 322, by + bh * 0.5, 13.5, state.awayClub.secondary, state.awayClub.primary, false);

    ctx.font = '900 17.5px "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left'; ctx.fillText(TEAMS.home.code, bx + 48, by + bh * 0.5 + 1);
    ctx.textAlign = 'right'; ctx.fillText(state.awayClub.code, bx + 298, by + bh * 0.5 + 1);

    roundRectPath(ctx, bx + 128, by + 4, 90, bh - 8, 7);
    ctx.fillStyle = '#0f172a'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)'; ctx.lineWidth = 1.6; ctx.stroke();

    ctx.font = '900 23px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
    ctx.fillText(`${state.scoreHome} - ${state.scoreAway}`, bx + 173, by + bh * 0.5 + 1.5);

    roundRectPath(ctx, bx + 352, by + 5, 126, bh - 10, 7);
    ctx.fillStyle = '#1e293b'; ctx.fill();

    const clockText = `${String(Math.floor(state.clock / 60)).padStart(2, '0')}:${String(Math.floor(state.clock % 60)).padStart(2, '0')}`;
    const halfTag = state.phase === PHASE_FULLTIME ? 'FT' : state.phase === PHASE_HALFTIME ? 'HT' : state.modeIndex === 1 ? 'GG' : state.half === 1 ? '1ST' : '2ND';
    ctx.font = '900 17px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.fillText(clockText, bx + 364, by + bh * 0.5 + 1);
    ctx.font = '900 11.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'right';
    ctx.fillText(halfTag, bx + 468, by + bh * 0.5 + 1);

    const totalPoss = state.stats.homePossessionTime + state.stats.awayPossessionTime;
    const share = totalPoss > 0.2 ? state.stats.homePossessionTime / totalPoss : 0.5;
    ctx.fillStyle = TEAMS.home.primary; ctx.fillRect(bx + 18, by + bh + 2, (bw - 36) * share, 3.2);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(bx + 18 + (bw - 36) * share, by + bh + 2, (bw - 36) * (1 - share), 3.2);

    if (state.noticeTimer > 0 && state.noticeText && state.phase !== PHASE_GOAL) {
      ctx.globalAlpha = Math.min(1, state.noticeTimer * 2);
      ctx.font = '800 11.5px "Trebuchet MS", sans-serif';
      const nw = Math.max(196, ctx.measureText(state.noticeText).width + 44);
      roundRectPath(ctx, (VIEW.width - nw) * 0.5, by + bh + 10, nw, 24, 12);
      ctx.fillStyle = 'rgba(12, 20, 38, 0.94)'; ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center';
      ctx.fillText(state.noticeText, VIEW.width * 0.5, by + bh + 22.5);
    }
    ctx.restore();
  }

  function drawBottomTacticalBar(state) {
    const controlled = state.players[state.controlledId] ?? state.players[6];
    const formation = FORMATIONS[state.formationIndex % FORMATIONS.length] ?? FORMATIONS[0];
    const barY = 674, barH = 36;

    ctx.save();
    roundRectPath(ctx, 78, barY, 1124, barH, 9);
    ctx.fillStyle = 'rgba(9, 15, 30, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'; ctx.lineWidth = 1.2; ctx.stroke();

    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#fbbf24';
    ctx.fillText(`#${controlled.number} ${controlled.name}`, 94, barY + 18.5);
    ctx.font = '800 9.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#94a3b8';
    ctx.fillText('STAMINA', 184, barY + 18.5);

    roundRectPath(ctx, 232, barY + 13, 94, 10, 5);
    ctx.fillStyle = '#1e293b'; ctx.fill();
    const ratio = Math.max(0, Math.min(1, controlled.stamina / STAMINA.max));
    if (ratio > 0.02) {
      roundRectPath(ctx, 232, barY + 13, 94 * ratio, 10, 5);
      ctx.fillStyle = controlled.exhausted || ratio < 0.25 ? '#ef4444' : ratio < 0.55 ? '#f59e0b' : '#4ade80';
      ctx.fill();
    }

    roundRectPath(ctx, 340, barY + 6, 76, 24, 6);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.96)'; ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.font = '900 10.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#7dd3fc'; ctx.textAlign = 'center';
    ctx.fillText(`[T] ${formation.label}`, 378, barY + 18.5);

    let mx = 426;
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    for (let i = 0; i < MENTALITIES.length; i++) {
      const active = i === state.mentalityIndex;
      roundRectPath(ctx, mx, barY + 6, 92, 24, 6);
      ctx.fillStyle = active ? '#fbbf24' : 'rgba(30, 41, 59, 0.9)'; ctx.fill();
      ctx.fillStyle = active ? '#0f172a' : '#cbd5e1';
      ctx.fillText(`[${i + 1}] ${MENTALITIES[i].label}`, mx + 46, barY + 18.5);
      mx += 97;
    }

    ctx.font = '700 10.5px "Trebuchet MS", sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#cbd5e1';
    ctx.fillText('WASD Move · SPACE/Click Shoot·Tackle · E Pass · R Through · F Press · Q Switch · SHIFT Sprint', 1188, barY + 18.5);
    ctx.restore();
  }

  function drawGoalCelebrationBanner(state) {
    const g = state.goalBanner;
    if (!g) return;
    const isHome = g.team === 'home';
    const club = isHome ? TEAMS.home : state.awayClub;
    const bw = 656, bh = 70, bx = (VIEW.width - bw) * 0.5, by = 540;

    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = 'rgba(9, 15, 28, 0.94)'; ctx.fill();
    ctx.strokeStyle = isHome ? '#fbbf24' : '#38bdf8'; ctx.lineWidth = 2.8; ctx.stroke();

    roundRectPath(ctx, bx + 5, by + 5, 146, bh - 10, 8);
    ctx.fillStyle = isHome ? '#dc143c' : '#1d4ed8'; ctx.fill();
    ctx.font = '900 32px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', bx + 78, by + bh * 0.5 + 1);

    ctx.textAlign = 'left'; ctx.font = '900 21px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText(`${club.name}  ·  ${g.scorerNumber} ${g.scorerName}`, bx + 168, by + 24);
    ctx.font = '800 12.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fbbf24';
    ctx.fillText(`${g.timeStamp}   ·   ${g.speedKmh} KM/H ${g.placement}   ·   xG ${(g.xg ?? 0.42).toFixed(2)}`, bx + 168, by + 49);
    ctx.restore();
  }

  function drawButton(rect, label, opts = {}) {
    const { active = false, primary = false, hovered = false } = opts;
    interactiveButtons.push(rect);
    ctx.save();
    roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
    if (primary) {
      ctx.fillStyle = hovered ? '#fcd34d' : '#fbbf24'; ctx.fill(); ctx.fillStyle = '#0f172a';
    } else if (active) {
      ctx.fillStyle = 'rgba(220, 20, 60, 0.92)'; ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = hovered ? 'rgba(51, 65, 85, 0.96)' : 'rgba(15, 23, 42, 0.9)'; ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = '#e2e8f0';
    }
    ctx.font = primary ? '900 16.5px "Trebuchet MS", sans-serif' : '800 12.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 1);
    ctx.restore();
  }

  function drawMiniPitchAnalytics(state, x, y, w, h) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 10);
    ctx.fillStyle = '#123821'; ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)'; ctx.lineWidth = 1.3; ctx.stroke();

    const px = x + 12, py = y + 24, pw = w - 24, ph = h - 48;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1b5e31' : '#216f3b';
      ctx.fillRect(px + (pw / 6) * i, py, pw / 6 + 0.5, ph);
    }
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)'; ctx.lineWidth = 1.2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.beginPath(); ctx.moveTo(px + pw * 0.5, py); ctx.lineTo(px + pw * 0.5, py + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + pw * 0.5, py + ph * 0.5, ph * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(px, py + ph * 0.22, pw * 0.16, ph * 0.56);
    ctx.strokeRect(px + pw * 0.84, py + ph * 0.22, pw * 0.16, ph * 0.56);

    const mapX = (wx) => px + Math.max(0, Math.min(1, (wx - PITCH.left) / PITCH.width)) * pw;
    const mapY = (wy) => py + Math.max(0, Math.min(1, (wy - PITCH.top) / PITCH.height)) * ph;

    // Pass-Network weighted links & jersey nodes!
    const nodes = new Map();
    for (const link of state.stats.passLinks) {
      const ax = mapX(link.ax), ay = mapY(link.ay), bx = mapX(link.bx), by = mapY(link.by);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
      ctx.lineWidth = Math.min(4.2, 1.3 + link.count * 0.65);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      nodes.set(link.aNum, { x: ax, y: ay });
      nodes.set(link.bNum, { x: bx, y: by });
    }
    ctx.font = '900 8px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [num, pt] of nodes.entries()) {
      ctx.fillStyle = '#9f1239'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillText(String(num), pt.x, pt.y + 0.5);
    }

    // Shot-Map arcs & markers.
    for (const sh of state.stats.shotsLog) {
      const sx = mapX(sh.x), sy = mapY(sh.y), gx = sh.team === 'home' ? px + pw : px, gy = mapY(sh.targetY);
      ctx.strokeStyle = sh.goal ? 'rgba(251, 191, 36, 0.85)' : sh.team === 'home' ? 'rgba(244, 63, 94, 0.48)' : 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = sh.goal ? 2.1 : 1.2;
      ctx.setLineDash(sh.goal ? [] : [3, 3]);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = sh.goal ? '#fbbf24' : sh.team === 'home' ? '#f43f5e' : '#38bdf8';
      ctx.beginPath(); ctx.arc(sx, sy, sh.goal ? 5.6 : 3.5 + sh.xg * 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = sh.goal ? 1.5 : 0.9; ctx.stroke();
    }

    ctx.font = '900 10px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#e2e8f0'; ctx.textAlign = 'center';
    ctx.fillText('SHOT MAP & PASSING NETWORK', x + w * 0.5, y + 12.5);
    ctx.font = '800 9.5px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
    const ly = y + h - 12;
    for (const [ox, col, lbl] of [[24, '#fbbf24', 'GOAL'], [84, '#f43f5e', 'SOL SHOT'], [166, '#38bdf8', 'AZR / PASSES']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + ox, ly, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1'; ctx.fillText(lbl, x + ox + 8, ly + 0.5);
    }
    ctx.restore();
  }

  function drawTitleOverlay(state, pointer) {
    const cw = 620, ch = 468, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5 + 4;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.52)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRectPath(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.94)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)'; ctx.lineWidth = 2; ctx.stroke();

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 12px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fbbf24';
    ctx.fillText('7V7 TACTICAL PITCH CHAMPIONSHIP', VIEW.width * 0.5, cy + 28);
    ctx.font = '900 44px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('SOLSTICE XI', VIEW.width * 0.5, cy + 68);

    drawClubCrest(VIEW.width * 0.5 - 128, cy + 112, 15, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(VIEW.width * 0.5 + 128, cy + 112, 15, state.awayClub.secondary, state.awayClub.primary, false);
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fda4af'; ctx.fillText('SOLARIS FC', VIEW.width * 0.5 - 58, cy + 112);
    ctx.fillStyle = '#94a3b8'; ctx.fillText('VS', VIEW.width * 0.5, cy + 112);
    ctx.fillStyle = '#93c5fd'; ctx.fillText('AZURIA SC', VIEW.width * 0.5 + 58, cy + 112);

    ctx.font = '800 10.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#94a3b8';
    ctx.fillText('MATCH MODE', VIEW.width * 0.5, cy + 146);
    for (let i = 0; i < MODES.length; i++) {
      const r = { x: cx + 32 + i * 190, y: cy + 158, w: 176, h: 35, action: 'mode', value: i };
      drawButton(r, MODES[i].label, { active: state.modeIndex === i, hovered: pointInRect(pointer, r) });
    }
    ctx.fillText('FORMATION  &  DIFFICULTY', VIEW.width * 0.5, cy + 211);
    for (let i = 0; i < FORMATIONS.length; i++) {
      const r = { x: cx + 32 + i * 190, y: cy + 223, w: 176, h: 32, action: 'formation', value: i };
      drawButton(r, `${FORMATIONS[i].label} · ${FORMATIONS[i].desc}`, { active: state.formationIndex === i, hovered: pointInRect(pointer, r) });
    }
    for (let i = 0; i < DIFFICULTIES.length; i++) {
      const r = { x: cx + 32 + i * 190, y: cy + 263, w: 176, h: 32, action: 'difficulty', value: i };
      drawButton(r, DIFFICULTIES[i].label, { active: state.difficultyIndex === i, hovered: pointInRect(pointer, r) });
    }
    const playRect = { x: cx + 135, y: cy + 314, w: cw - 270, h: 48, action: 'start' };
    drawButton(playRect, 'KICK OFF  (ENTER / SPACE)', { primary: true, hovered: pointInRect(pointer, playRect) });

    ctx.font = '700 11.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#cbd5e1';
    ctx.fillText('WASD / Arrows Move  ·  SPACE / Left-Click Charge Shot or Tackle  ·  SHIFT Sprint', VIEW.width * 0.5, cy + 388);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('E Pass  ·  R Through-Ball  ·  F / Right-Click Team Press  ·  Q Switch  ·  1-3 Tactics  ·  T Formation', VIEW.width * 0.5, cy + 410);
    ctx.restore();
  }

  function drawPauseOverlay(pointer, isMuted) {
    const cw = 360, ch = 264, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5;
    ctx.save();
    ctx.fillStyle = 'rgba(6, 12, 24, 0.58)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRectPath(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = 'rgba(10, 17, 32, 0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '900 28px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MATCH PAUSED', VIEW.width * 0.5, cy + 40);

    const btns = [
      ['resume', 'RESUME MATCH', true],
      ['restart', 'RESTART MATCH', false],
      ['mute', isMuted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', false],
      ['menu', 'MAIN MENU', false],
    ];
    for (let i = 0; i < btns.length; i++) {
      const r = { x: cx + 44, y: cy + 72 + i * 44, w: cw - 88, h: 36, action: btns[i][0] };
      drawButton(r, btns[i][1], { primary: btns[i][2], hovered: pointInRect(pointer, r) });
    }
    ctx.restore();
  }

  function drawFulltimeOverlay(state, pointer) {
    const cw = 820, ch = 486, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5 + 8;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 11, 22, 0.58)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    roundRectPath(ctx, cx, cy, cw, ch, 16);
    ctx.fillStyle = 'rgba(9, 15, 30, 0.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)'; ctx.lineWidth = 2.4; ctx.stroke();

    const won = state.scoreHome > state.scoreAway;
    const draw = state.scoreHome === state.scoreAway;
    const headline = won
      ? state.modeIndex === 2 && state.cupRound >= 2 ? '★ SOLSTICE CUP CHAMPIONS! ★' : '★ FULL TIME · SOLARIS FC VICTORY ★'
      : draw ? 'FULL TIME · MATCH DRAWN' : `FULL TIME · ${state.awayClub.name} WIN`;

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 13.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fbbf24';
    ctx.fillText(headline, VIEW.width * 0.5, cy + 25);

    drawClubCrest(cx + 178, cy + 68, 21, TEAMS.home.primary, TEAMS.home.secondary, true);
    drawClubCrest(cx + cw - 178, cy + 68, 21, state.awayClub.secondary, state.awayClub.primary, false);

    ctx.font = '900 20px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left'; ctx.fillText(TEAMS.home.name, cx + 212, cy + 68);
    ctx.textAlign = 'right'; ctx.fillText(state.awayClub.name, cx + cw - 212, cy + 68);
    ctx.font = '900 42px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
    ctx.fillText(`${state.scoreHome}  -  ${state.scoreAway}`, VIEW.width * 0.5, cy + 68);

    const leftX = cx + 32, leftW = 432, st = state.stats;
    const totalPoss = st.homePossessionTime + st.awayPossessionTime;
    const hPoss = totalPoss > 0.1 ? Math.round((st.homePossessionTime / totalPoss) * 100) : 50;
    const hAcc = st.homePassAttempts > 0 ? Math.round((st.homePasses / st.homePassAttempts) * 100) : 0;
    const aAcc = st.awayPassAttempts > 0 ? Math.round((st.awayPasses / st.awayPassAttempts) * 100) : 0;

    const rows = [
      ['POSSESSION', `${hPoss}%`, `${100 - hPoss}%`, hPoss, 100 - hPoss],
      ['SHOTS (ON TARGET)', `${st.homeShots} (${st.homeOnTarget})`, `${st.awayShots} (${st.awayOnTarget})`, st.homeShots, st.awayShots],
      ['PASS ACCURACY', `${hAcc}%`, `${aAcc}%`, hAcc, aAcc],
      ['PRESS RECOVERIES', `${st.homePressRecoveries}`, `${st.awayPressRecoveries}`, st.homePressRecoveries, st.awayPressRecoveries],
      ['EXPECTED GOALS (xG)', st.homeXG.toFixed(1), st.awayXG.toFixed(1), st.homeXG, st.awayXG],
    ];

    let ry = cy + 122;
    for (const [label, hText, aText, hVal, aVal] of rows) {
      ctx.font = '900 12.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#fda4af'; ctx.textAlign = 'left'; ctx.fillText(hText, leftX, ry);
      ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'center'; ctx.fillText(label, leftX + leftW * 0.5, ry);
      ctx.font = '900 12.5px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#93c5fd'; ctx.textAlign = 'right'; ctx.fillText(aText, leftX + leftW, ry);

      const share = hVal + aVal > 0.001 ? hVal / (hVal + aVal) : 0.5;
      roundRectPath(ctx, leftX, ry + 10, leftW, 6, 3); ctx.fillStyle = '#1e293b'; ctx.fill();
      roundRectPath(ctx, leftX, ry + 10, Math.max(4, leftW * share), 6, 3); ctx.fillStyle = TEAMS.home.primary; ctx.fill();
      roundRectPath(ctx, leftX + leftW * share + 2, ry + 10, Math.max(4, leftW * (1 - share) - 2), 6, 3); ctx.fillStyle = '#38bdf8'; ctx.fill();
      ry += 35;
    }

    roundRectPath(ctx, leftX, cy + 302, leftW, 56, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'; ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '800 9.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center';
    ctx.fillText('MATCH SCORERS', leftX + leftW * 0.5, cy + 315);

    const log = st.goalLog.slice(-4);
    if (log.length === 0) {
      ctx.font = '700 12px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#cbd5e1';
      ctx.fillText('No goals scored — tactical stalemate', leftX + leftW * 0.5, cy + 338);
    } else {
      ctx.font = '800 11px "Trebuchet MS", sans-serif';
      const spacing = (leftW - 20) / log.length;
      for (let i = 0; i < log.length; i++) {
        const g = log[i], gx = leftX + 10 + spacing * (i + 0.5);
        ctx.fillStyle = g.team === 'home' ? '#fbbf24' : '#38bdf8'; ctx.fillText(`${g.timeStamp} ${g.clubCode}`, gx, cy + 331);
        ctx.fillStyle = '#ffffff'; ctx.fillText(g.scorerName, gx, cy + 346);
      }
    }

    const motm = computeManOfTheMatch(state);
    roundRectPath(ctx, leftX, cy + 366, leftW, 38, 8);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.font = '900 11.5px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'left';
    ctx.fillText('★ MAN OF THE MATCH', leftX + 14, cy + 385.5);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`#${motm.number} ${motm.name} (${motm.clubCode})`, leftX + leftW * 0.57, cy + 385.5);
    roundRectPath(ctx, leftX + leftW - 56, cy + 373, 44, 24, 6);
    ctx.fillStyle = '#fbbf24'; ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.fillText(motm.rating, leftX + leftW - 34, cy + 385.5);

    const rightX = leftX + leftW + 24;
    drawMiniPitchAnalytics(state, rightX, cy + 114, cw - (rightX - cx) - 32, 290);

    const canAdvanceCup = state.modeIndex === 2 && won && state.cupRound < 2;
    const leftBtn = { x: cx + 150, y: cy + 422, w: 280, h: 44, action: canAdvanceCup ? 'next_cup' : 'restart' };
    const rightBtn = { x: cx + 452, y: cy + 422, w: 218, h: 44, action: 'menu' };
    drawButton(leftBtn, canAdvanceCup ? 'NEXT CUP ROUND (ENTER)' : 'PLAY AGAIN (ENTER)', { primary: true, hovered: pointInRect(pointer, leftBtn) });
    drawButton(rightBtn, 'MAIN MENU', { hovered: pointInRect(pointer, rightBtn) });
    ctx.restore();
  }

  function draw(state, screen, pointer = null, isMuted = false) {
    syncCanvasSize();
    interactiveButtons = [];
    ctx.fillStyle = '#070d1c'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.save();
    if (state.shake > 0.2) ctx.translate(Math.sin(state.time * 62) * state.shake, Math.cos(state.time * 54) * state.shake * 0.7);
    ctx.drawImage(staticBackdrop, 0, 0);
    drawAnimatedCrowd(ctx, seats, state);
    drawLedPerimeterBoards(ctx, state);
    drawGoalBackAndNet(ctx, 'left', state.nets.left);
    drawGoalBackAndNet(ctx, 'right', state.nets.right);
    drawTacticalOverlays(ctx, state, screen === SCREEN_TITLE);

    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    let ballDrawn = false;
    for (let i = 0; i < sorted.length; i++) {
      if (!ballDrawn && state.ball.z < 18 && state.ball.y < sorted[i].y) { drawBall(ctx, state.ball); ballDrawn = true; }
      drawSculptedPlayer(ctx, sorted[i], state, screen === SCREEN_TITLE);
    }
    if (!ballDrawn) drawBall(ctx, state.ball);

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
    if (screen === SCREEN_PLAY && state.phase === PHASE_GOAL) drawGoalCelebrationBanner(state);
    else if (screen === SCREEN_TITLE) drawTitleOverlay(state, pointer);
    else if (screen === SCREEN_PAUSED) drawPauseOverlay(pointer, isMuted);
    else if (screen === SCREEN_FULLTIME) drawFulltimeOverlay(state, pointer);
  }

  function hitTestButton(pt) {
    for (let i = 0; i < interactiveButtons.length; i++) {
      if (pointInRect(pt, interactiveButtons[i])) return interactiveButtons[i];
    }
    return null;
  }

  return { draw, hitTestButton };
}
