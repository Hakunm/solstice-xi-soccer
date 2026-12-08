// Broadcast 2.5D stadium renderer: curved corner bowls, 4-corner volumetric floodlights,
// woven mowed turf, supporter banners & flags, asymmetric crowd, dugouts & 3D goals.

import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL } from './matchState.js';
import { createRandom } from './random.js';

const ln = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); };

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath(); ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}

export function buildCrowdSeats() {
  const rng = createRandom(9001), seats = [];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#f5cfa0'], neut = ['#334155', '#475569', '#64748b', '#94a3b8', '#f59e0b', '#e2e8f0'];
  const add = (x, y, side, sp) => {
    const pal = side === 'home' ? TEAMS.home.crowdColors : side === 'away' ? TEAMS.away.crowdColors : neut;
    seats.push({ x: x + rng.range(-2.2, 2.2), y: y + rng.range(-1.4, 1.4), side, shirt: side === 'neutral' || rng.next() > 0.86 ? rng.pick(neut) : rng.pick(pal), scarf: side === 'home' ? (rng.next() < 0.5 ? '#fbbf24' : '#f43f5e') : '#38bdf8', skin: rng.pick(skins), phase: rng.range(0, Math.PI * 2), hasScarf: rng.next() < sp, flashSeed: rng.next() });
  };
  for (let r = 0; r < 4; r++) for (let x = 92; x <= 1188; x += 14.5) add(x, 15 + r * 16.5, x < 610 ? 'home' : x > 670 ? 'away' : 'neutral', 0.5);
  for (let r = 0; r < 3; r++) for (let x = 94; x <= 1186; x += 15.5) add(x, 642 + r * 16.5, x < 610 ? 'home' : x > 670 ? 'away' : 'neutral', 0.45);
  for (let c = 0; c < 4; c++) for (let y = 108; y <= 618; y += 15) { add(12 + c * 15.2, y, 'home', 0.74); add(1222 + c * 15.2, y, 'away', 0.74); }
  for (const [cx, cy, a0, a1, side] of [[88, 96, Math.PI, Math.PI * 1.5, 'home'], [1192, 96, Math.PI * 1.5, Math.PI * 2, 'away'], [88, 626, Math.PI * 0.5, Math.PI, 'home'], [1192, 626, 0, Math.PI * 0.5, 'away']]) {
    for (let rg = 0; rg < 2; rg++) for (let k = 1; k <= 4; k++) { const a = a0 + ((a1 - a0) * k) / 5, rd = 36 + rg * 18; add(cx + Math.cos(a) * rd, cy + Math.sin(a) * rd, side, 0.65); }
  }
  return seats;
}

export function createStaticStadiumCanvas() {
  const off = document.createElement('canvas'); off.width = VIEW.width; off.height = VIEW.height;
  const ctx = off.getContext('2d'), rng = createRandom(2026);
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#060c1a'); bg.addColorStop(0.5, '#0e192e'); bg.addColorStop(1, '#070d1b');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = '#121f38'; roundRectPath(ctx, 4, 4, VIEW.width - 8, VIEW.height - 8, 52); ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(148,163,184,0.14)'; ctx.lineWidth = 1;
  for (let r = 0; r < 5; r++) ln(ctx, 74, 11 + r * 16.5, 1206, 11 + r * 16.5);
  for (let r = 0; r < 4; r++) ln(ctx, 74, 636 + r * 16.5, 1206, 636 + r * 16.5);
  for (const [cx, cy, a0, a1] of [[88, 96, Math.PI, Math.PI * 1.5], [1192, 96, Math.PI * 1.5, Math.PI * 2], [88, 626, Math.PI * 0.5, Math.PI], [1192, 626, 0, Math.PI * 0.5]]) {
    for (const rd of [28, 46, 64]) { ctx.beginPath(); ctx.arc(cx, cy, rd, a0, a1); ctx.stroke(); }
  }

  ctx.fillStyle = '#123c22'; roundRectPath(ctx, 76, 88, 1128, 548, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,32,0.85)'; ctx.lineWidth = 3.5; ctx.stroke();
  const sw = PITCH.width / 14;
  for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 === 0 ? '#1d6e36' : '#288844'; ctx.fillRect(PITCH.left + i * sw, PITCH.top, sw + 0.6, PITCH.height); }
  ctx.fillStyle = 'rgba(255,255,255,0.032)';
  for (let j = 1; j < 6; j += 2) ctx.fillRect(PITCH.left, PITCH.top + j * (PITCH.height / 6), PITCH.width, PITCH.height / 6);

  for (const [gx, gy, rx, op] of [[PITCH.left + 26, PITCH.cy, 62, 0.26], [PITCH.right - 26, PITCH.cy, 62, 0.26], [PITCH.left + 114, PITCH.cy, 34, 0.14], [PITCH.right - 114, PITCH.cy, 34, 0.14], [PITCH.cx, PITCH.cy, 44, 0.09]]) {
    const w = ctx.createRadialGradient(gx, gy, 4, gx, gy, rx);
    w.addColorStop(0, `rgba(138,112,54,${op})`); w.addColorStop(0.55, `rgba(98,92,46,${op * 0.36})`); w.addColorStop(1, 'rgba(98,92,46,0)');
    ctx.fillStyle = w; ctx.fillRect(gx - rx, gy - rx, rx * 2, rx * 2);
  }
  for (let k = 0; k < 3400; k++) { ctx.fillStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.052)' : 'rgba(4,28,12,0.072)'; ctx.fillRect(rng.range(PITCH.left + 2, PITCH.right - 2), rng.range(PITCH.top + 2, PITCH.bottom - 2), 2.2, 1.4); }
  const gl = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 85, PITCH.cx, PITCH.cy, 650);
  gl.addColorStop(0, 'rgba(254,249,195,0.15)'); gl.addColorStop(0.65, 'rgba(254,249,195,0.035)'); gl.addColorStop(1, 'rgba(2,14,9,0.32)');
  ctx.fillStyle = gl; ctx.fillRect(PITCH.left - 36, PITCH.top - 22, PITCH.width + 72, PITCH.height + 44);

  const lines = () => {
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height); ln(ctx, PITCH.cx, PITCH.top, PITCH.cx, PITCH.bottom);
    dot(ctx, PITCH.cx, PITCH.cy, PITCH.centerRadius); ctx.stroke();
    ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyDepth, PITCH.penaltyHalfHeight * 2);
    ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.goalBoxHalfHeight, PITCH.goalBoxDepth, PITCH.goalBoxHalfHeight * 2);
    ctx.strokeRect(PITCH.right - PITCH.penaltyDepth, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyDepth, PITCH.penaltyHalfHeight * 2);
    ctx.strokeRect(PITCH.right - PITCH.goalBoxDepth, PITCH.cy - PITCH.goalBoxHalfHeight, PITCH.goalBoxDepth, PITCH.goalBoxHalfHeight * 2);
    for (const [sx, a0, a1] of [[PITCH.left + PITCH.penaltySpotOffset, -0.73, 0.73], [PITCH.right - PITCH.penaltySpotOffset, Math.PI - 0.73, Math.PI + 0.73]]) { ctx.beginPath(); ctx.arc(sx, PITCH.cy, 62, a0, a1); ctx.stroke(); }
    for (const [cx, cy, a0, a1] of [[PITCH.left, PITCH.top, 0, Math.PI * 0.5], [PITCH.right, PITCH.top, Math.PI * 0.5, Math.PI], [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5], [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2]]) { ctx.beginPath(); ctx.arc(cx, cy, PITCH.cornerRadius, a0, a1); ctx.stroke(); }
  };
  ctx.save(); ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 6.2; lines();
  ctx.strokeStyle = 'rgba(251,254,249,0.96)'; ctx.lineWidth = 2.7; lines();
  ctx.fillStyle = '#fff';
  for (const [sx, sr] of [[PITCH.cx, 4.8], [PITCH.left + PITCH.penaltySpotOffset, 4], [PITCH.right - PITCH.penaltySpotOffset, 4]]) { dot(ctx, sx, PITCH.cy, sr); ctx.fill(); }
  ctx.restore();

  for (const [x, c1, c2, lbl, rot] of [[68, '#9f1239', '#fbbf24', '★ SOLARIS FC · SOLSTICE CUP ★', -Math.PI * 0.5], [1202, '#1e3a8a', '#e2e8f0', '★ AZURIA SC · FINALIST ★', Math.PI * 0.5]]) {
    ctx.save(); ctx.fillStyle = c1; ctx.fillRect(x, 134, 10, 456); ctx.fillStyle = c2; ctx.fillRect(x, 262, 10, 200);
    ctx.translate(x + 5, 362); ctx.rotate(rot); ctx.font = '900 8px "Trebuchet MS",sans-serif'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, 0, 0.5); ctx.restore();
  }
  for (const [px, py, dx, dy] of [[22, 22, 1, 1], [VIEW.width - 22, 22, -1, 1], [22, VIEW.height - 22, 1, -1], [VIEW.width - 22, VIEW.height - 22, -1, -1]]) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.6; roundRectPath(ctx, -15, -13, 28, 26, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef9c3'; for (let r = -1; r <= 1; r++) for (let c = 0; c < 2; c++) { dot(ctx, -6 + c * 9, r * 7, 2.7); ctx.fill(); }
    ctx.restore();
  }
  return off;
}

export function drawTouchlineDugouts(ctx, state) {
  const sl = state.bench ? state.bench.available.length : 3;
  for (const d of [{ x: 248, c: TEAMS.home.primary, s: '#f43f5e', n: Math.max(2, sl + 2), l: `SOL BENCH (${sl})` }, { x: 846, c: state.awayClub.secondary, s: '#60a5fa', n: 5, l: `${state.awayClub.code} BENCH` }]) {
    ctx.save(); ctx.strokeStyle = 'rgba(248,250,252,0.44)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.strokeRect(d.x + 12, 619, 162, 11); ctx.setLineDash([]);
    roundRectPath(ctx, d.x, 622, 186, 13, 3); ctx.fillStyle = 'rgba(11,19,36,0.92)'; ctx.fill(); ctx.fillStyle = d.c; ctx.fillRect(d.x + 2, 622, 182, 2.8);
    for (let s = 0; s < d.n; s++) { const sx = d.x + 18 + s * 22; ctx.fillStyle = s === 0 ? '#e2e8f0' : d.s; ctx.fillRect(sx - 4, 626.5, 8, 5); ctx.fillStyle = '#e0ac69'; dot(ctx, sx, 626, 2.2); ctx.fill(); }
    ctx.font = '800 8px "Trebuchet MS",sans-serif'; ctx.fillStyle = '#cbd5e1'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(d.l, d.x + 180, 629.5); ctx.restore();
  }
}

export function drawAnimatedCrowd(ctx, seats, state) {
  const t = state.time, ex = state.crowdExcitement, ig = state.phase === PHASE_GOAL, gt = state.goalBanner?.team ?? null;
  for (const s of seats) {
    const ch = ig && (s.side === gt || s.side === 'neutral'), sl = ig && gt && s.side !== gt && s.side !== 'neutral';
    const wv = Math.max(0, Math.sin(t * (ch ? 14 : 4.2) + s.phase - Math.abs(s.x - state.crowdWaveOriginX) * 0.0085));
    const sx = s.x, sy = s.y - (sl ? -2.4 : wv * (ch ? 11 : 2.5) * (ch ? 1 : ex));
    ctx.globalAlpha = sl ? 0.48 : 1; ctx.fillStyle = s.shirt; ctx.fillRect(sx - 4.4, sy, 8.8, sl ? 6.2 : 8);
    if (ch || (!sl && s.hasScarf && ex > 0.34 && wv > 0.42)) {
      const sw = Math.sin(t * 15 + s.phase) * 4.5;
      ctx.strokeStyle = s.hasScarf ? s.scarf : s.skin; ctx.lineWidth = s.hasScarf ? 3 : 1.9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx - 4.2, sy + 1.5); ctx.lineTo(sx - 7 + sw * 0.5, sy - 8.2); ctx.moveTo(sx + 4.2, sy + 1.5); ctx.lineTo(sx + 7 + sw * 0.5, sy - 8.2); ctx.stroke();
      if (ch && s.hasScarf) { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(sx - 7 + sw * 0.5, sy - 8.2); ctx.quadraticCurveTo(sx + sw * 0.35, sy - 12, sx + 7 + sw * 0.5, sy - 8.2); ctx.stroke(); }
    }
    ctx.fillStyle = s.skin; dot(ctx, sx, sy + (sl ? -0.7 : -2.6), 2.8); ctx.fill();
    if (!sl && Math.sin(t * 7.8 + s.flashSeed * 197) > (ch ? 0.958 : 0.996)) {
      ctx.globalAlpha = 0.96; ctx.fillStyle = '#fff'; dot(ctx, sx + 1.5, sy - 5, ch ? 5 : 2.3); ctx.fill();
      if (ch) { ctx.fillStyle = 'rgba(254,240,138,0.44)'; dot(ctx, sx + 1.5, sy - 5, 11.5); ctx.fill(); }
    }
  }
  ctx.globalAlpha = 1;
  const flag = (fx, fy, c1, c2, d, act) => {
    const sw = Math.sin(t * (act ? 11 : 4.5) + fy * 0.05) * (act ? 9 : 4);
    ctx.save(); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ln(ctx, fx, fy + 16, fx + d * 4, fy - 14);
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(fx + d * 4, fy - 14); ctx.lineTo(fx + d * 24, fy - 10 + sw * 0.4); ctx.lineTo(fx + d * 22, fy + 2 + sw * 0.5); ctx.lineTo(fx + d * 3, fy - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(fx + d * 4, fy - 8); ctx.lineTo(fx + d * 23, fy - 4 + sw * 0.45); ctx.lineTo(fx + d * 22.5, fy - 1 + sw * 0.45); ctx.lineTo(fx + d * 3.5, fy - 4.5); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  for (const fy of [190, 525]) { if (!(ig && gt === 'away')) flag(40, fy, '#dc143c', '#fbbf24', 1, ig && gt === 'home'); if (!(ig && gt === 'home')) flag(1240, fy, '#1d4ed8', '#f8fafc', -1, ig && gt === 'away'); }
}

export function drawLedPerimeterBoards(ctx, state) {
  const y = 85, h = 18;
  ctx.save(); ctx.fillStyle = '#091120'; ctx.fillRect(100, y, 1080, h);
  if (state.ledMode === 'goal_home' || state.ledMode === 'goal_away') {
    const ih = state.ledMode === 'goal_home', g = ctx.createLinearGradient(100, y, 1180, y);
    g.addColorStop(0, ih ? '#be123c' : '#1d4ed8'); g.addColorStop(0.5, ih ? '#fbbf24' : '#38bdf8'); g.addColorStop(1, ih ? '#be123c' : '#1d4ed8');
    ctx.fillStyle = g; ctx.globalAlpha = 0.88 + 0.12 * (0.5 + 0.5 * Math.sin(state.time * 18)); ctx.fillRect(102, y + 1.5, 1076, h - 3); ctx.globalAlpha = 1;
    ctx.font = '900 12px "Trebuchet MS",sans-serif'; ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const l = ih ? TEAMS.home.name : state.awayClub.name;
    ctx.fillText(`★  GOAL!  ${l}  ★   ★  GOAL!  ${l}  ★   ★  GOAL!  ${l}  ★`, VIEW.width * 0.5, y + 9.5);
  } else {
    ctx.font = '800 10px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [px, pw, bg, acc, t] of [[104, 210, '#1e293b', '#fbbf24', 'SOLSTICE CUP · FINAL'], [318, 208, '#881337', '#fda4af', 'SOLARIS ARENA'], [530, 220, '#0f172a', '#fbbf24', 'SOLSTICE XI · 7V7'], [754, 208, '#1e3a8a', '#93c5fd', state.awayClub.name], [966, 210, '#1e293b', '#4ade80', 'SHAPE THE MOVE']]) {
      ctx.fillStyle = bg; ctx.fillRect(px, y + 2, pw, h - 4); ctx.fillStyle = acc; ctx.fillRect(px, y + 2, pw, 2.2); ctx.fillStyle = '#f8fafc'; ctx.fillText(t, px + pw * 0.5, y + 10);
    }
  }
  ctx.restore();
}

export function drawCornerFlags(ctx, time) {
  [[PITCH.left, PITCH.top, 1], [PITCH.right, PITCH.top, -1], [PITCH.left, PITCH.bottom, 1], [PITCH.right, PITCH.bottom, -1]].forEach(([x, y, f], i) => {
    const wv = Math.sin(time * 5.6 + i * 1.4) * 3.2;
    ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = 2; ln(ctx, x, y, x + f * 9, y + 4);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2; ln(ctx, x, y, x, y - 19);
    ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f43f5e';
    ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x + f * 13, y - 15 + wv * 0.5); ctx.lineTo(x, y - 10.5); ctx.closePath(); ctx.fill();
  });
}

export function drawGoalBackAndNet(ctx, side, net) {
  const ir = side === 'right', lx = ir ? PITCH.right : PITCH.left, d = ir ? 1 : -1;
  ctx.save(); ctx.fillStyle = 'rgba(4,20,12,0.44)';
  ctx.beginPath(); ctx.moveTo(lx, GOAL.top); ctx.lineTo(lx + d * GOAL.depth, GOAL.top + 6); ctx.lineTo(lx + d * GOAL.depth, GOAL.bottom - 6); ctx.lineTo(lx, GOAL.bottom); ctx.closePath(); ctx.fill();
  const pt = (r, c) => { const n = net.nodes[r * net.cols + c], u = c / (net.cols - 1), v = r / (net.rows - 1), ins = u * 5.5; return { x: lx + d * u * GOAL.depth + n.dx, y: GOAL.top + ins + v * (GOAL.width - ins * 2) - (1 - u) * 4.5 + n.dy }; };
  const rip = Math.min(1, net.energy * 0.78);
  if (rip > 0.14) {
    const gx = lx + d * GOAL.depth * 0.78, gy = Math.max(GOAL.top + 12, Math.min(GOAL.bottom - 12, net.impactY));
    const ig = ctx.createRadialGradient(gx, gy, 4, gx, gy, 52); ig.addColorStop(0, `rgba(254,240,138,${rip * 0.66})`); ig.addColorStop(1, 'rgba(254,240,138,0)');
    ctx.fillStyle = ig; dot(ctx, gx, gy, 52); ctx.fill();
  }
  ctx.strokeStyle = rip > 0.15 ? `rgba(255,253,224,${0.72 + rip * 0.28})` : 'rgba(235,244,255,0.62)'; ctx.lineWidth = rip > 0.16 ? 1.9 : 1.2;
  for (let r = 0; r < net.rows; r++) { ctx.beginPath(); for (let c = 0; c < net.cols; c++) { const p = pt(r, c); c ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); }
  for (let c = 0; c < net.cols; c++) { ctx.beginPath(); for (let r = 0; r < net.rows; r++) { const p = pt(r, c); r ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); }
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx, GOAL.top); ctx.lineTo(lx + d * GOAL.depth, GOAL.top + 5); ctx.lineTo(lx + d * GOAL.depth, GOAL.bottom - 5); ctx.lineTo(lx, GOAL.bottom); ctx.stroke(); ctx.restore();
}

export function drawGoalFrontFrame(ctx, side) {
  const ir = side === 'right', lx = ir ? PITCH.right : PITCH.left, d = ir ? 1 : -1, lift = 21;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = 5.6; ln(ctx, lx, GOAL.top, lx + d * 15, GOAL.top + 5); ln(ctx, lx, GOAL.bottom, lx + d * 15, GOAL.bottom + 5);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lx, GOAL.top); ctx.lineTo(lx - d * 2, GOAL.top - lift); ctx.lineTo(lx - d * 2, GOAL.bottom - lift); ctx.lineTo(lx, GOAL.bottom); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(lx - d, GOAL.top - 1); ctx.lineTo(lx - d * 3, GOAL.top - lift); ctx.lineTo(lx - d * 3, GOAL.bottom - lift); ctx.lineTo(lx - d, GOAL.bottom - 1); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,232,240,0.88)'; ctx.lineWidth = 2.8; ln(ctx, lx - d * 2, GOAL.top - lift, lx + d * GOAL.depth, GOAL.top + 5); ln(ctx, lx - d * 2, GOAL.bottom - lift, lx + d * GOAL.depth, GOAL.bottom - 5);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.5;
  for (const py of [GOAL.top, GOAL.bottom]) { dot(ctx, lx, py, GOAL.postRadius + 0.5); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

export function drawFloodlightBeams(ctx, state) {
  const b = state.phase === PHASE_GOAL ? 0.18 + 0.04 * Math.sin(state.time * 16) : 0.125;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const [sx, sy, tx, ty] of [[22, 22, 340, 235], [VIEW.width - 22, 22, VIEW.width - 340, 235], [22, VIEW.height - 22, 340, VIEW.height - 235], [VIEW.width - 22, VIEW.height - 22, VIEW.width - 340, VIEW.height - 235]]) {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(ty - sy, tx - sx)); ctx.scale(2.15, 0.72);
    const p = ctx.createRadialGradient(0, 0, 6, 95, 0, 245);
    p.addColorStop(0, `rgba(255,252,230,${b * 1.95})`); p.addColorStop(0.32, `rgba(254,243,199,${b * 0.68})`); p.addColorStop(0.7, `rgba(254,243,199,${b * 0.16})`); p.addColorStop(1, 'rgba(254,243,199,0)');
    ctx.fillStyle = p; dot(ctx, 95, 0, 245); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}
