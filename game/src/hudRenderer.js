// Broadcast HUD renderer: Championship Scoreboard (90:00 clock), Live Commentary Bar,
// Tactical Bottom HUD with Bench Sub badge, Instant Replay bug, Penalty Shootout strip,
// GOAL Lower-Third, and Full-Time Broadcast Desk with Shot-Map & Passing-Network.

import { DIFFICULTIES, FORMATIONS, MENTALITIES, MODES, PITCH, TEAMS, VIEW } from './config.js';
import { formatMatchClock } from './commentary.js';
import { computeManOfTheMatch, PHASE_FULLTIME, PHASE_GOAL, PHASE_HALFTIME, PHASE_PENALTIES } from './matchState.js';
import { STAMINA } from './stamina.js';
import { isSubRecommended } from './substitutions.js';
import {
  buildCrowdSeats, createStaticStadiumCanvas, drawAnimatedCrowd, drawCornerFlags, drawFloodlightBeams,
  drawGoalBackAndNet, drawGoalFrontFrame, drawLedPerimeterBoards, drawTouchlineDugouts, roundRectPath,
} from './pitchRenderer.js';
import { drawBall, drawParticles, drawSculptedPlayer, drawTacticalOverlays } from './playerRenderer.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const staticBackdrop = createStaticStadiumCanvas(), seats = buildCrowdSeats();
  let buttons = [];
  const inRect = (pt, r) => Boolean(pt && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h);
  const box = (x, y, w, h, r, f, s, lw = 1.2) => { roundRectPath(ctx, x, y, w, h, r); if (f) { ctx.fillStyle = f; ctx.fill(); } if (s) { ctx.strokeStyle = s; ctx.lineWidth = lw; ctx.stroke(); } };
  const txt = (s, x, y, c, al = 'center', wt = 800, sz = 12) => { ctx.font = `${wt} ${sz}px "Trebuchet MS",sans-serif`; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };

  function syncCanvasSize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(VIEW.width * dpr), h = Math.round(VIEW.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawCrest(x, y, r, p, s, ih) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.88, -r * 0.55); ctx.lineTo(r * 0.72, r * 0.48); ctx.lineTo(0, r); ctx.lineTo(-r * 0.72, r * 0.48); ctx.lineTo(-r * 0.88, -r * 0.55); ctx.closePath();
    ctx.fillStyle = p; ctx.fill(); ctx.strokeStyle = s; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = s;
    if (ih) { ctx.beginPath(); ctx.arc(0, -1, r * 0.34, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(0, -r * 0.48); ctx.lineTo(r * 0.4, 0); ctx.lineTo(0, r * 0.48); ctx.lineTo(-r * 0.4, 0); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }

  function drawBroadcastScoreboard(state) {
    const bw = 508, bh = 42, bx = (VIEW.width - bw) * 0.5, by = 16, mid = VIEW.width * 0.5;
    ctx.save();
    const cup = state.phase === PHASE_PENALTIES ? 'SOLSTICE CUP · PENALTY SHOOTOUT' : state.modeIndex === 2 ? (state.cupRound >= 2 ? 'SOLSTICE CUP · FINAL' : `SOLSTICE CUP · ROUND ${state.cupRound + 1}`) : state.modeIndex === 1 ? 'SOLSTICE XI · GOLDEN GOAL' : 'SOLSTICE CUP · FINAL';
    box(mid - 116, 2, 232, 16, 5, 'rgba(12,20,38,0.96)', 'rgba(251,191,36,0.72)', 1.1); txt(cup, mid, 10.5, '#fbbf24', 'center', 900, 9.5);
    box(bx, by, bw, bh, 10, 'rgba(9,15,30,0.96)', 'rgba(248,250,252,0.28)', 1.4);
    box(bx + 2, by + 2, 136, bh - 4, 8, 'rgba(220,20,60,0.36)'); box(bx + 224, by + 2, 136, bh - 4, 8, 'rgba(29,78,216,0.38)');
    drawCrest(bx + 25, by + 21, 13, TEAMS.home.primary, TEAMS.home.secondary, true); drawCrest(bx + 336, by + 21, 13, state.awayClub.secondary, state.awayClub.primary, false);
    txt(TEAMS.home.code, bx + 48, by + 22, '#fff', 'left', 900, 17); txt(state.awayClub.code, bx + 312, by + 22, '#fff', 'right', 900, 17);
    box(bx + 132, by + 4, 96, bh - 8, 7, '#0f172a', 'rgba(251,191,36,0.84)', 1.6);
    txt(`${state.phase === PHASE_PENALTIES ? state.penalties.homeGoals : state.scoreHome} - ${state.phase === PHASE_PENALTIES ? state.penalties.awayGoals : state.scoreAway}`, bx + 180, by + 22.5, '#fef08a', 'center', 900, 22.5);
    box(bx + 366, by + 5, 134, bh - 10, 7, '#1e293b');
    const clk = state.phase === PHASE_PENALTIES ? `RD ${state.penalties.round}` : formatMatchClock(state.clock);
    const tag = state.phase === PHASE_FULLTIME ? 'FT' : state.phase === PHASE_PENALTIES ? 'PEN' : state.phase === PHASE_HALFTIME ? 'HT' : state.modeIndex === 1 ? 'GG' : state.half === 1 ? '1ST' : '2ND';
    txt(clk, bx + 378, by + 22, '#fff', 'left', 900, 16.5); txt(tag, bx + 490, by + 22, '#fbbf24', 'right', 900, 11);
    const tp = state.stats.homePossessionTime + state.stats.awayPossessionTime, sh = tp > 0.2 ? state.stats.homePossessionTime / tp : 0.5;
    ctx.fillStyle = TEAMS.home.primary; ctx.fillRect(bx + 18, by + bh + 1, (bw - 36) * sh, 3);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(bx + 18 + (bw - 36) * sh, by + bh + 1, (bw - 36) * (1 - sh), 3);
    const sn = state.noticeTimer > 0 && state.noticeText && state.phase !== PHASE_GOAL, line = sn ? state.noticeText : (state.commentary?.text ?? '');
    if (line) {
      const tone = sn ? 'notice' : (state.commentary?.tone ?? 'live'), dc = tone === 'goal' ? '#fbbf24' : tone === 'sub' ? '#4ade80' : tone === 'replay' ? '#f43f5e' : tone === 'drama' ? '#fb923c' : '#38bdf8';
      const cw = 676, cx = mid - cw * 0.5;
      box(cx, 63, cw, 19, 6, 'rgba(8,14,28,0.94)', tone === 'goal' || sn ? 'rgba(251,191,36,0.72)' : 'rgba(148,163,184,0.34)', 1.1);
      ctx.fillStyle = dc; ctx.beginPath(); ctx.arc(cx + 14, 72.5, 3.6, 0, Math.PI * 2); ctx.fill();
      txt(tone === 'replay' ? 'REPLAY' : sn ? 'CALL' : 'LIVE', cx + 23, 73, dc, 'left', 900, 9.5); txt(line, cx + 66, 73, '#f8fafc', 'left', 700, 11.2);
    }
    if (state.phase === PHASE_PENALTIES && state.penalties) {
      const pen = state.penalties, pw = 340, px = mid - 170, py = 106;
      box(px, py, pw, 24, 7, 'rgba(9,15,30,0.9)', 'rgba(251,191,36,0.55)');
      const dots = (k, ox) => { for (let i = 0; i < 5; i++) { ctx.fillStyle = i >= k.length ? '#334155' : k[i] ? '#4ade80' : '#ef4444'; ctx.beginPath(); ctx.arc(ox + i * 18, py + 12, 5, 0, Math.PI * 2); ctx.fill(); } };
      txt('SOL', px + 14, py + 12.5, '#fda4af', 'left', 900, 10); dots(pen.homeKicks, px + 54);
      txt(state.awayClub.code, px + pw - 14, py + 12.5, '#93c5fd', 'right', 900, 10); dots(pen.awayKicks, px + pw - 134);
      if (pen.resultText) txt(pen.resultText, mid, py + 12.5, '#fef08a', 'center', 900, 11.5);
    }
    ctx.restore();
  }

  function drawBottomTacticalBar(state) {
    const c = state.players[state.controlledId] ?? state.players[6], f = FORMATIONS[state.formationIndex % FORMATIONS.length] ?? FORMATIONS[0];
    const y = 674, subsLeft = state.bench ? state.bench.available.length : 0, subReady = isSubRecommended(state);
    ctx.save();
    box(76, y, 1128, 36, 9, 'rgba(9,15,30,0.95)', 'rgba(148,163,184,0.3)');
    txt(`#${c.number} ${c.name}`, 90, y + 18.5, '#fbbf24', 'left', 900, 12.5);
    txt('STA', 174, y + 18.5, '#94a3b8', 'left', 800, 9.5);
    box(200, y + 13, 76, 10, 5, '#1e293b');
    const rt = Math.max(0, Math.min(1, c.stamina / STAMINA.max));
    if (rt > 0.02) box(200, y + 13, 76 * rt, 10, 5, c.exhausted || rt < 0.25 ? '#ef4444' : rt < 0.55 ? '#f59e0b' : '#4ade80');

    box(286, y + 6, 66, 24, 6, 'rgba(30,41,59,0.96)', 'rgba(56,189,248,0.65)', 1.1);
    txt(`[T] ${f.label}`, 319, y + 18.5, '#7dd3fc', 'center', 900, 10);

    let mx = 358;
    for (let i = 0; i < MENTALITIES.length; i++) {
      const act = i === state.mentalityIndex;
      box(mx, y + 6, 82, 24, 6, act ? '#fbbf24' : 'rgba(30,41,59,0.9)');
      txt(`[${i + 1}] ${MENTALITIES[i].label}`, mx + 41, y + 18.5, act ? '#0f172a' : '#cbd5e1', 'center', 800, 9.4);
      mx += 86;
    }

    // Bench Sub Pill cleanly separated from the right controls legend (44px clear gap!).
    box(mx + 2, y + 6, 104, 24, 6, subReady ? 'rgba(22,163,74,0.94)' : 'rgba(30,41,59,0.9)', subReady ? '#86efac' : 'rgba(148,163,184,0.34)');
    txt(subsLeft > 0 ? `[B] SUB READY (${subsLeft})` : 'SUBS USED', mx + 54, y + 18.5, subReady ? '#fff' : '#94a3b8', 'center', 900, 9.6);

    txt('WASD Move · SPACE Shoot/Tackle · E Pass · R Through · F Press · Q Switch · SHIFT Sprint', 1192, y + 18.5, '#cbd5e1', 'right', 700, 9.8);
    ctx.restore();
  }

  function drawGoalCelebrationBanner(state) {
    const g = state.goalBanner;
    if (!g) return;
    const ih = g.team === 'home', club = ih ? TEAMS.home : state.awayClub, bw = 740, bx = (VIEW.width - bw) * 0.5, by = 540;
    ctx.save();
    box(bx, by, bw, 70, 12, 'rgba(9,15,28,0.95)', ih ? '#fbbf24' : '#38bdf8', 2.8);
    box(bx + 5, by + 5, 146, 60, 8, ih ? '#dc143c' : '#1d4ed8');
    txt('GOAL!', bx + 78, by + 36, '#fef08a', 'center', 900, 32);
    txt(`${club.name}  ·  ${g.scorerNumber} ${g.scorerName}`, bx + 168, by + 24, '#fff', 'left', 900, 20.5);
    txt(`${g.timeStamp}   ·   ${g.speedKmh} KM/H ${g.placement}   ·   xG ${(g.xg ?? 0.42).toFixed(2)}`, bx + 168, by + 49, '#fbbf24', 'left', 800, 12.5);
    box(bx + bw - 122, by + 16, 108, 38, 8, 'rgba(251,191,36,0.16)', '#fbbf24', 1.6);
    txt('[R] REPLAY', bx + bw - 68, by + 35.5, '#fef08a', 'center', 900, 12);
    ctx.restore();
  }

  function drawButton(r, label, opts = {}) {
    const { active = false, primary = false, accent = false, hovered = false } = opts;
    buttons.push(r);
    ctx.save();
    if (primary) box(r.x, r.y, r.w, r.h, 9, hovered ? '#fcd34d' : '#fbbf24');
    else if (accent) box(r.x, r.y, r.w, r.h, 9, hovered ? '#2563eb' : '#1d4ed8', '#38bdf8', 1.6);
    else if (active) box(r.x, r.y, r.w, r.h, 9, 'rgba(220,20,60,0.92)', '#fbbf24', 2);
    else box(r.x, r.y, r.w, r.h, 9, hovered ? 'rgba(51,65,85,0.96)' : 'rgba(15,23,42,0.9)', 'rgba(148,163,184,0.4)', 1.4);
    txt(label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 1, primary ? '#0f172a' : (active || accent ? '#fff' : '#e2e8f0'), 'center', primary ? 900 : 800, primary ? 15.5 : 12);
    ctx.restore();
  }

  function drawMiniPitchAnalytics(state, x, y, w, h) {
    ctx.save(); box(x, y, w, h, 10, '#123821', 'rgba(148,163,184,0.36)', 1.3);
    const px = x + 12, py = y + 24, pw = w - 24, ph = h - 48;
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 === 0 ? '#1b5e31' : '#216f3b'; ctx.fillRect(px + (pw / 6) * i, py, pw / 6 + 0.5, ph); }
    ctx.strokeStyle = 'rgba(248,250,252,0.64)'; ctx.lineWidth = 1.2; ctx.strokeRect(px, py, pw, ph);
    ctx.beginPath(); ctx.moveTo(px + pw * 0.5, py); ctx.lineTo(px + pw * 0.5, py + ph); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + pw * 0.5, py + ph * 0.5, ph * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(px, py + ph * 0.22, pw * 0.16, ph * 0.56); ctx.strokeRect(px + pw * 0.84, py + ph * 0.22, pw * 0.16, ph * 0.56);
    const mx = (wx) => px + Math.max(0, Math.min(1, (wx - PITCH.left) / PITCH.width)) * pw, my = (wy) => py + Math.max(0, Math.min(1, (wy - PITCH.top) / PITCH.height)) * ph, nodes = new Map();
    for (const l of state.stats.passLinks) { const ax = mx(l.ax), ay = my(l.ay), bx = mx(l.bx), by = my(l.by); ctx.strokeStyle = 'rgba(125,211,252,0.55)'; ctx.lineWidth = Math.min(4.2, 1.3 + l.count * 0.65); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); nodes.set(l.aNum, [ax, ay]); nodes.set(l.bNum, [bx, by]); }
    for (const [n, [nx, ny]] of nodes) { ctx.fillStyle = '#9f1239'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(nx, ny, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); txt(String(n), nx, ny + 0.5, '#fff', 'center', 900, 8); }
    for (const s of state.stats.shotsLog) {
      const sx = mx(s.x), sy = my(s.y), gx = s.team === 'home' ? px + pw : px, gy = my(s.targetY);
      ctx.strokeStyle = s.goal ? 'rgba(251,191,36,0.88)' : s.team === 'home' ? 'rgba(244,63,94,0.5)' : 'rgba(56,189,248,0.5)'; ctx.lineWidth = s.goal ? 2.2 : 1.2; ctx.setLineDash(s.goal ? [] : [3, 3]);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = s.goal ? '#fbbf24' : s.team === 'home' ? '#f43f5e' : '#38bdf8'; ctx.beginPath(); ctx.arc(sx, sy, s.goal ? 5.8 : 3.6 + s.xg * 3, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = s.goal ? 1.5 : 0.9; ctx.stroke();
    }
    txt('SHOT MAP & PASSING NETWORK', x + w * 0.5, y + 12.5, '#e2e8f0', 'center', 900, 10);
    for (const [ox, col, lbl] of [[24, '#fbbf24', 'GOAL'], [84, '#f43f5e', 'SOL SHOT'], [166, '#38bdf8', 'AZR / PASSES']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + ox, y + h - 12, 3.8, 0, Math.PI * 2); ctx.fill(); txt(lbl, x + ox + 8, y + h - 11.5, '#cbd5e1', 'left', 800, 9.5); }
    ctx.restore();
  }

  function drawTitleOverlay(state, pt) {
    const cw = 640, ch = 474, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5 + 4, mid = VIEW.width * 0.5;
    ctx.save(); ctx.fillStyle = 'rgba(6,12,24,0.54)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    box(cx, cy, cw, ch, 16, 'rgba(10,17,32,0.95)', 'rgba(251,191,36,0.76)', 2);
    txt('7V7 TACTICAL CUP SOCCER', mid, cy + 28, '#fbbf24', 'center', 800, 12); txt('SOLSTICE XI', mid, cy + 68, '#fff', 'center', 900, 44);
    drawCrest(mid - 128, cy + 112, 15, TEAMS.home.primary, TEAMS.home.secondary, true); drawCrest(mid + 128, cy + 112, 15, state.awayClub.secondary, state.awayClub.primary, false);
    txt('SOLARIS FC', mid - 58, cy + 112, '#fda4af', 'center', 900, 15); txt('VS', mid, cy + 112, '#94a3b8', 'center', 900, 15); txt('AZURIA SC', mid + 58, cy + 112, '#93c5fd', 'center', 900, 15);
    txt('MATCH MODE', mid, cy + 146, '#94a3b8', 'center', 800, 10.5);
    const mw = (cw - 88) / MODES.length;
    MODES.forEach((m, i) => { const r = { x: cx + 32 + i * (mw + 8), y: cy + 158, w: mw, h: 35, action: 'mode', value: i }; drawButton(r, m.label, { active: state.modeIndex === i, hovered: inRect(pt, r) }); });
    txt('FORMATION  &  DIFFICULTY', mid, cy + 211, '#94a3b8', 'center', 800, 10.5);
    FORMATIONS.forEach((f, i) => { const r = { x: cx + 32 + i * 196, y: cy + 223, w: 184, h: 32, action: 'formation', value: i }; drawButton(r, `${f.label} · ${f.desc}`, { active: state.formationIndex === i, hovered: inRect(pt, r) }); });
    DIFFICULTIES.forEach((d, i) => { const r = { x: cx + 32 + i * 196, y: cy + 263, w: 184, h: 32, action: 'difficulty', value: i }; drawButton(r, d.label, { active: state.difficultyIndex === i, hovered: inRect(pt, r) }); });
    const pr = { x: cx + 140, y: cy + 314, w: cw - 280, h: 48, action: 'start' }; drawButton(pr, 'KICK OFF  (ENTER / SPACE)', { primary: true, hovered: inRect(pt, pr) });
    txt('WASD/Arrows Move · SPACE/Click Shoot·Tackle · SHIFT Sprint · B Sub', mid, cy + 388, '#cbd5e1', 'center', 700, 11.2);
    txt('E Pass · R Through/Replay · F Press · Q Switch · 1-3 Tactics · T Form', mid, cy + 410, '#94a3b8', 'center', 700, 11.2);
    ctx.restore();
  }

  function drawPauseOverlay(pt, muted) {
    const cw = 360, ch = 264, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5;
    ctx.save(); ctx.fillStyle = 'rgba(6,12,24,0.58)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    box(cx, cy, cw, ch, 14, 'rgba(10,17,32,0.95)', 'rgba(251,191,36,0.65)', 2);
    txt('MATCH PAUSED', VIEW.width * 0.5, cy + 40, '#fff', 'center', 900, 28);
    [['resume', 'RESUME MATCH', true], ['restart', 'RESTART MATCH', false], ['mute', muted ? 'SOUND: OFF (M)' : 'SOUND: ON (M)', false], ['menu', 'MAIN MENU', false]].forEach(([a, l, pr], i) => {
      const r = { x: cx + 44, y: cy + 72 + i * 44, w: cw - 88, h: 36, action: a }; drawButton(r, l, { primary: pr, hovered: inRect(pt, r) });
    });
    ctx.restore();
  }

  function drawFulltimeOverlay(state, pt) {
    const cw = 840, ch = 500, cx = (VIEW.width - cw) * 0.5, cy = (VIEW.height - ch) * 0.5 + 10, mid = VIEW.width * 0.5;
    ctx.save(); ctx.fillStyle = 'rgba(5,11,22,0.58)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    box(cx, cy, cw, ch, 16, 'rgba(9,15,30,0.96)', 'rgba(251,191,36,0.8)', 2.4);
    const won = state.scoreHome > state.scoreAway, draw = state.scoreHome === state.scoreAway;
    const hl = state.penaltyWin ? (state.penaltyWin === 'home' ? '★ PENALTY SHOOTOUT · SOLARIS FC CHAMPIONS ★' : `PENALTY SHOOTOUT · ${state.awayClub.name} WIN`)
      : won ? (state.modeIndex === 2 && state.cupRound >= 2 ? '★ FULL TIME · SOLSTICE CUP CHAMPIONS ★' : '★ FULL TIME · SOLARIS FC VICTORY ★')
      : draw ? 'FULL TIME · MATCH DRAWN' : `FULL TIME · ${state.awayClub.name} WIN`;
    txt(hl, mid, cy + 24, '#fbbf24', 'center', 900, 13.5);
    drawCrest(cx + 186, cy + 64, 21, TEAMS.home.primary, TEAMS.home.secondary, true); drawCrest(cx + cw - 186, cy + 64, 21, state.awayClub.secondary, state.awayClub.primary, false);
    txt(TEAMS.home.name, cx + 220, cy + 64, '#fff', 'left', 900, 20); txt(state.awayClub.name, cx + cw - 220, cy + 64, '#fff', 'right', 900, 20);
    txt(`${state.scoreHome}  -  ${state.scoreAway}`, mid, cy + 64, '#fef08a', 'center', 900, 42);
    const lx = cx + 30, lw = 442, st = state.stats, tp = st.homePossessionTime + st.awayPossessionTime;
    const hp = tp > 0.1 ? Math.round((st.homePossessionTime / tp) * 100) : 50;
    const ha = st.homePassAttempts ? Math.round((st.homePasses / st.homePassAttempts) * 100) : 0, aa = st.awayPassAttempts ? Math.round((st.awayPasses / st.awayPassAttempts) * 100) : 0;
    const subH = state.bench ? `${state.bench.subGoals}G · ${state.bench.subRecoveries} REC` : '0G · 0 REC', subV = state.bench ? state.bench.subGoals * 3 + state.bench.subRecoveries + state.bench.used : 1;
    let ry = cy + 112;
    for (const [l, ht, at, hv, av] of [['POSSESSION', `${hp}%`, `${100 - hp}%`, hp, 100 - hp], ['SHOTS (ON TARGET)', `${st.homeShots} (${st.homeOnTarget})`, `${st.awayShots} (${st.awayOnTarget})`, st.homeShots, st.awayShots], ['PASS ACCURACY', `${ha}%`, `${aa}%`, ha, aa], ['PRESS RECOVERIES', `${st.homePressRecoveries}`, `${st.awayPressRecoveries}`, st.homePressRecoveries, st.awayPressRecoveries], ['EXPECTED GOALS (xG)', st.homeXG.toFixed(1), st.awayXG.toFixed(1), st.homeXG, st.awayXG], ['BENCH SUB IMPACT', subH, '0G · 1 REC', subV, 1]]) {
      txt(ht, lx, ry, '#fda4af', 'left', 900, 12); txt(l, lx + lw * 0.5, ry, '#cbd5e1', 'center', 800, 10); txt(at, lx + lw, ry, '#93c5fd', 'right', 900, 12);
      const s = hv + av > 0.001 ? hv / (hv + av) : 0.5;
      box(lx, ry + 9, lw, 5.5, 3, '#1e293b'); box(lx, ry + 9, Math.max(4, lw * s), 5.5, 3, TEAMS.home.primary); box(lx + lw * s + 2, ry + 9, Math.max(4, lw * (1 - s) - 2), 5.5, 3, '#38bdf8'); ry += 32;
    }
    box(lx, cy + 310, lw, 54, 8, 'rgba(15,23,42,0.9)', 'rgba(148,163,184,0.26)', 1); txt('MATCH SCORERS', lx + lw * 0.5, cy + 322, '#94a3b8', 'center', 800, 9.5);
    const log = st.goalLog.slice(-4);
    if (!log.length) txt('No goals scored — settle it in Penalty Shootout!', lx + lw * 0.5, cy + 344, '#cbd5e1', 'center', 700, 12);
    else log.forEach((g, i) => { const gx = lx + 10 + ((lw - 20) / log.length) * (i + 0.5); txt(`${g.minuteLabel ?? g.timeStamp} ${g.clubCode}`, gx, cy + 337, g.team === 'home' ? '#fbbf24' : '#38bdf8', 'center', 800, 11); txt(g.scorerName, gx, cy + 352, '#fff', 'center', 800, 11); });
    const motm = computeManOfTheMatch(state);
    box(lx, cy + 372, lw, 38, 8, 'rgba(251,191,36,0.14)', 'rgba(251,191,36,0.68)', 1.3);
    txt('★ MAN OF THE MATCH', lx + 14, cy + 391.5, '#fbbf24', 'left', 900, 11.5); txt(`#${motm.number} ${motm.name} (${motm.clubCode})`, lx + lw * 0.57, cy + 391.5, '#fff', 'center', 900, 13);
    box(lx + lw - 56, cy + 379, 44, 24, 6, '#fbbf24'); txt(motm.rating, lx + lw - 34, cy + 391.5, '#0f172a', 'center', 900, 13);
    drawMiniPitchAnalytics(state, lx + lw + 24, cy + 106, cw - (lx + lw + 24 - cx) - 30, 304);
    const adv = state.modeIndex === 2 && won && state.cupRound < 2;
    const b1 = { x: cx + 64, y: cy + 432, w: 238, h: 44, action: adv ? 'next_cup' : 'restart' }, b2 = { x: cx + 318, y: cy + 432, w: 222, h: 44, action: 'penalties' }, b3 = { x: cx + 556, y: cy + 432, w: 220, h: 44, action: 'menu' };
    drawButton(b1, adv ? 'NEXT CUP ROUND (ENTER)' : 'PLAY AGAIN (ENTER)', { primary: true, hovered: inRect(pt, b1) });
    drawButton(b2, 'PENALTY SHOOTOUT', { accent: true, hovered: inRect(pt, b2) });
    drawButton(b3, 'MAIN MENU', { hovered: inRect(pt, b3) }); ctx.restore();
  }

  function draw(state, screen, pointer = null, isMuted = false) {
    syncCanvasSize(); buttons = []; ctx.fillStyle = '#060c1a'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const rv = state.replayView, rb = rv ? rv.frame.ball : state.ball, rpl = rv ? state.players.map((p, i) => ({ ...p, ...rv.frame.players[i] })) : state.players;
    ctx.save();
    if (!rv && state.shake > 0.2) ctx.translate(Math.sin(state.time * 62) * state.shake, Math.cos(state.time * 54) * state.shake * 0.7);
    ctx.drawImage(staticBackdrop, 0, 0); drawTouchlineDugouts(ctx, state); drawAnimatedCrowd(ctx, seats, state); drawLedPerimeterBoards(ctx, state);
    drawGoalBackAndNet(ctx, 'left', state.nets.left); drawGoalBackAndNet(ctx, 'right', state.nets.right);
    if (!rv) drawTacticalOverlays(ctx, state, screen === SCREEN_TITLE);
    let bd = false;
    for (const pl of [...rpl].sort((a, b) => a.y - b.y)) { if (!bd && rb.z < 18 && rb.y < pl.y) { drawBall(ctx, rb); bd = true; } drawSculptedPlayer(ctx, pl, state, screen === SCREEN_TITLE); }
    if (!bd) drawBall(ctx, rb);
    drawGoalFrontFrame(ctx, 'left'); drawGoalFrontFrame(ctx, 'right'); drawCornerFlags(ctx, state.time); drawParticles(ctx, state.particles); drawFloodlightBeams(ctx, state); ctx.restore();
    if (screen !== SCREEN_TITLE) { drawBroadcastScoreboard(state); drawBottomTacticalBar(state); }
    if (rv) { ctx.save(); box(94, 118, 178, 28, 7, 'rgba(15,23,42,0.92)', '#f43f5e', 1.6); ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(110, 132, 4.5, 0, Math.PI * 2); ctx.fill(); txt('INSTANT REPLAY · 0.5x', 121, 132.5, '#fff', 'left', 900, 11.5); ctx.fillStyle = 'rgba(244,63,94,0.85)'; ctx.fillRect(98, 142, 170 * Math.max(0, Math.min(1, rv.progress)), 2.5); ctx.restore(); }
    else if (screen === SCREEN_PLAY && state.phase === PHASE_GOAL) drawGoalCelebrationBanner(state);
    else if (screen === SCREEN_TITLE) drawTitleOverlay(state, pointer);
    else if (screen === SCREEN_PAUSED) drawPauseOverlay(pointer, isMuted);
    else if (screen === SCREEN_FULLTIME) drawFulltimeOverlay(state, pointer);
  }

  return { draw, hitTestButton: (pt) => buttons.find((b) => inRect(pt, b)) ?? null };
}
