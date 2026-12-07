// Broadcast floodlit stadium renderer: cached mowed turf with goalmouth wear,
// touchline dugouts with substitutes, asymmetric reactive stands (erupting scarves/strobes
// vs slumped away end), Solstice LED boards, corner flags, spring-mesh 3D nets, and floodlights.

import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL } from './matchState.js';
import { createRandom } from './random.js';

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function buildCrowdSeats() {
  const rng = createRandom(9001);
  const seats = [];
  const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#f5cfa0'];
  const neutral = ['#334155', '#475569', '#64748b', '#94a3b8', '#f59e0b', '#e2e8f0'];

  const addSeat = (x, y, side, scarfProb) => {
    const pal = side === 'home' ? TEAMS.home.crowdColors : side === 'away' ? TEAMS.away.crowdColors : neutral;
    seats.push({
      x: x + rng.range(-2.6, 2.6),
      y: y + rng.range(-1.5, 1.5),
      side,
      shirt: side === 'neutral' || rng.next() > 0.84 ? rng.pick(neutral) : rng.pick(pal),
      scarf: side === 'home' ? (rng.next() < 0.5 ? '#fbbf24' : '#f43f5e') : '#38bdf8',
      skin: rng.pick(skins),
      phase: rng.range(0, Math.PI * 2),
      hasScarf: rng.next() < scarfProb,
      flashSeed: rng.next(),
    });
  };

  for (let r = 0; r < 4; r++) {
    for (let x = 92; x <= 1188; x += 14.5) addSeat(x, 16 + r * 17, x < 610 ? 'home' : x > 670 ? 'away' : 'neutral', 0.48);
  }
  for (let r = 0; r < 3; r++) {
    for (let x = 94; x <= 1186; x += 15.5) addSeat(x, 640 + r * 17.5, x < 610 ? 'home' : x > 670 ? 'away' : 'neutral', 0.44);
  }
  for (let c = 0; c < 4; c++) {
    for (let y = 112; y <= 618; y += 15.5) {
      addSeat(13 + c * 15.5, y, 'home', 0.72);
      addSeat(1220 + c * 15.5, y, 'away', 0.72);
    }
  }
  return seats;
}

export function createStaticStadiumCanvas() {
  const off = document.createElement('canvas');
  off.width = VIEW.width;
  off.height = VIEW.height;
  const ctx = off.getContext('2d');
  const rng = createRandom(2026);

  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#070d1c');
  bg.addColorStop(0.5, '#0f1a2f');
  bg.addColorStop(1, '#080e1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Grandstand concrete terraces & step lines.
  ctx.fillStyle = '#131f36';
  ctx.fillRect(74, 4, 1132, 80);
  ctx.fillRect(74, 628, 1132, 88);
  ctx.fillRect(2, 94, 72, 538);
  ctx.fillRect(1206, 94, 72, 538);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 5; r++) { ctx.beginPath(); ctx.moveTo(74, 12 + r * 17); ctx.lineTo(1206, 12 + r * 17); ctx.stroke(); }
  for (let r = 0; r < 4; r++) { ctx.beginPath(); ctx.moveTo(74, 634 + r * 17.5); ctx.lineTo(1206, 634 + r * 17.5); ctx.stroke(); }

  // Outer pitch apron.
  ctx.fillStyle = '#143f24';
  roundRectPath(ctx, 78, 90, 1124, 546, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Mowed emerald stripes + subtle cross-cut sheen.
  const stripeW = PITCH.width / 14;
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f7037' : '#298643';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.6, PITCH.height);
  }
  for (let j = 1; j < 6; j += 2) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fillRect(PITCH.left, PITCH.top + j * (PITCH.height / 6), PITCH.width, PITCH.height / 6);
  }

  // Goalmouth turf wear.
  for (const gx of [PITCH.left + 28, PITCH.right - 28]) {
    const wear = ctx.createRadialGradient(gx, PITCH.cy, 6, gx, PITCH.cy, 58);
    wear.addColorStop(0, 'rgba(133, 108, 52, 0.22)');
    wear.addColorStop(0.55, 'rgba(98, 92, 46, 0.09)');
    wear.addColorStop(1, 'rgba(98, 92, 46, 0)');
    ctx.fillStyle = wear;
    ctx.fillRect(gx - 62, PITCH.cy - 66, 124, 132);
  }

  // Organic grass grain.
  for (let k = 0; k < 2600; k++) {
    ctx.fillStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.048)' : 'rgba(5,32,15,0.068)';
    ctx.fillRect(rng.range(PITCH.left + 2, PITCH.right - 2), rng.range(PITCH.top + 2, PITCH.bottom - 2), 2, 1.5);
  }

  // Stadium center-pitch light pool + subtle edge vignette.
  const glow = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 70, PITCH.cx, PITCH.cy, 635);
  glow.addColorStop(0, 'rgba(254, 249, 195, 0.13)');
  glow.addColorStop(0.66, 'rgba(254, 249, 195, 0.03)');
  glow.addColorStop(1, 'rgba(3, 14, 10, 0.28)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.left - 34, PITCH.top - 22, PITCH.width + 68, PITCH.height + 44);

  // Touchline team dugouts & technical boxes with seated substitutes.
  for (const dg of [
    { x: 266, w: 174, color: TEAMS.home.primary, sub: '#f43f5e' },
    { x: 840, w: 174, color: TEAMS.away.secondary, sub: '#60a5fa' },
  ]) {
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(dg.x + 12, 619, dg.w - 24, 11);
    ctx.setLineDash([]);
    roundRectPath(ctx, dg.x, 622, dg.w, 12, 3);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.fillStyle = dg.color;
    ctx.fillRect(dg.x + 2, 622, dg.w - 4, 2.8);
    for (let s = 0; s < 6; s++) {
      const sx = dg.x + 20 + s * 26;
      ctx.fillStyle = s === 0 ? '#e2e8f0' : dg.sub;
      ctx.fillRect(sx - 4, 626, 8, 5);
      ctx.fillStyle = '#e0ac69';
      ctx.beginPath();
      ctx.arc(sx, 625.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp chalk pitch markings.
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 253, 248, 0.94)';
  ctx.fillStyle = 'rgba(250, 253, 248, 0.96)';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4.6, 0, Math.PI * 2);
  ctx.fill();

  const lSpot = PITCH.left + PITCH.penaltySpotOffset;
  const rSpot = PITCH.right - PITCH.penaltySpotOffset;
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyDepth, PITCH.penaltyHalfHeight * 2);
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.goalBoxHalfHeight, PITCH.goalBoxDepth, PITCH.goalBoxHalfHeight * 2);
  ctx.strokeRect(PITCH.right - PITCH.penaltyDepth, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyDepth, PITCH.penaltyHalfHeight * 2);
  ctx.strokeRect(PITCH.right - PITCH.goalBoxDepth, PITCH.cy - PITCH.goalBoxHalfHeight, PITCH.goalBoxDepth, PITCH.goalBoxHalfHeight * 2);
  for (const [sx, a0, a1] of [[lSpot, -0.73, 0.73], [rSpot, Math.PI - 0.73, Math.PI + 0.73]]) {
    ctx.beginPath(); ctx.arc(sx, PITCH.cy, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, PITCH.cy, 62, a0, a1); ctx.stroke();
  }
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI * 0.5],
    [PITCH.right, PITCH.top, Math.PI * 0.5, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath(); ctx.arc(cx, cy, PITCH.cornerRadius, a0, a1); ctx.stroke();
  }
  ctx.restore();

  // Supporter terrace club wall banners + 4 corner stadium floodlight housings.
  ctx.fillStyle = '#9f1239'; ctx.fillRect(70, 160, 8, 412);
  ctx.fillStyle = '#fbbf24'; ctx.fillRect(70, 286, 8, 160);
  ctx.fillStyle = '#1e40af'; ctx.fillRect(1202, 160, 8, 412);
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(1202, 286, 8, 160);
  for (const [px, py] of [[18, 18], [VIEW.width - 18, 18], [18, VIEW.height - 18], [VIEW.width - 18, VIEW.height - 18]]) {
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill();
  }
  return off;
}

export function drawAnimatedCrowd(ctx, seats, state) {
  const t = state.time;
  const excite = state.crowdExcitement;
  const isGoal = state.phase === PHASE_GOAL;
  const goalTeam = state.goalBanner ? state.goalBanner.team : null;

  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    const cheering = isGoal && (s.side === goalTeam || s.side === 'neutral');
    const slumping = isGoal && goalTeam && s.side !== goalTeam && s.side !== 'neutral';
    const jumpWave = Math.max(0, Math.sin(t * (cheering ? 13.5 : 4.2) + s.phase - Math.abs(s.x - state.crowdWaveOriginX) * 0.0085));
    const hop = slumping ? -2.2 : jumpWave * (cheering ? 10.5 : 2.3) * (cheering ? 1 : excite);
    const sx = s.x;
    const sy = s.y - hop;

    ctx.globalAlpha = slumping ? 0.54 : 1;
    ctx.fillStyle = s.shirt;
    ctx.fillRect(sx - 4.4, sy, 8.8, slumping ? 6.4 : 7.8);

    if (cheering || (!slumping && s.hasScarf && excite > 0.34 && jumpWave > 0.42)) {
      const wave = Math.sin(t * 15 + s.phase) * 4.5;
      ctx.strokeStyle = s.hasScarf ? s.scarf : s.skin;
      ctx.lineWidth = s.hasScarf ? 3.0 : 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 4.2, sy + 1.5); ctx.lineTo(sx - 7 + wave * 0.5, sy - 8);
      ctx.moveTo(sx + 4.2, sy + 1.5); ctx.lineTo(sx + 7 + wave * 0.5, sy - 8);
      ctx.stroke();
      if (cheering && s.hasScarf) {
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 7 + wave * 0.5, sy - 8);
        ctx.quadraticCurveTo(sx + wave * 0.35, sy - 11.5, sx + 7 + wave * 0.5, sy - 8);
        ctx.stroke();
      }
    }

    ctx.fillStyle = s.skin;
    ctx.beginPath();
    ctx.arc(sx, sy + (slumping ? -0.8 : -2.5), 2.8, 0, Math.PI * 2);
    ctx.fill();

    if (!slumping && Math.sin(t * 7.8 + s.flashSeed * 197) > (cheering ? 0.962 : 0.996)) {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sx + 1.5, sy - 5, cheering ? 4.8 : 2.3, 0, Math.PI * 2); ctx.fill();
      if (cheering) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.42)';
        ctx.beginPath(); ctx.arc(sx + 1.5, sy - 5, 10.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawLedPerimeterBoards(ctx, state) {
  const y = 84;
  const h = 19;
  ctx.save();
  ctx.fillStyle = '#0a1222';
  ctx.fillRect(100, y, 1080, h);

  if (state.ledMode === 'goal_home' || state.ledMode === 'goal_away') {
    const isHome = state.ledMode === 'goal_home';
    const grad = ctx.createLinearGradient(100, y, 1180, y);
    grad.addColorStop(0, isHome ? '#be123c' : '#1d4ed8');
    grad.addColorStop(0.5, isHome ? '#fbbf24' : '#38bdf8');
    grad.addColorStop(1, isHome ? '#be123c' : '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(state.time * 18));
    ctx.fillRect(102, y + 1.5, 1076, h - 3);
    ctx.globalAlpha = 1;
    ctx.font = '900 12.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = isHome ? TEAMS.home.name : state.awayClub.name;
    ctx.fillText(`★  GOAL!  ${label}  ★   ★  GOAL!  ${label}  ★   ★  GOAL!  ${label}  ★`, VIEW.width * 0.5, y + h * 0.5 + 0.5);
  } else {
    const panels = [
      { x: 104, w: 210, bg: '#1e293b', accent: '#fbbf24', text: 'SOLSTICE CUP' },
      { x: 318, w: 208, bg: '#881337', accent: '#fda4af', text: 'SOLARIS ARENA' },
      { x: 530, w: 220, bg: '#0f172a', accent: '#fbbf24', text: 'SOLSTICE XI · 7V7' },
      { x: 754, w: 208, bg: '#1e3a8a', accent: '#93c5fd', text: state.awayClub.name },
      { x: 966, w: 210, bg: '#1e293b', accent: '#4ade80', text: 'SHAPE THE MOVE' },
    ];
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of panels) {
      ctx.fillStyle = p.bg; ctx.fillRect(p.x, y + 2, p.w, h - 4);
      ctx.fillStyle = p.accent; ctx.fillRect(p.x, y + 2, p.w, 2.2);
      ctx.fillStyle = '#f8fafc'; ctx.fillText(p.text, p.x + p.w * 0.5, y + h * 0.5 + 1);
    }
  }
  ctx.restore();
}

export function drawCornerFlags(ctx, time) {
  const corners = [
    [PITCH.left, PITCH.top, 1],
    [PITCH.right, PITCH.top, -1],
    [PITCH.left, PITCH.bottom, 1],
    [PITCH.right, PITCH.bottom, -1],
  ];
  for (let i = 0; i < corners.length; i++) {
    const [x, y, flip] = corners[i];
    const wave = Math.sin(time * 5.6 + i * 1.4) * 3.2;
    ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + flip * 8, y + 4); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 18); ctx.stroke();
    ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f43f5e';
    ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + flip * 12, y - 14.5 + wave * 0.5); ctx.lineTo(x, y - 10); ctx.closePath(); ctx.fill();
  }
}

export function drawGoalBackAndNet(ctx, side, net) {
  const isRight = side === 'right';
  const lineX = isRight ? PITCH.right : PITCH.left;
  const dir = isRight ? 1 : -1;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 22, 13, 0.38)';
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.top + 6);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.bottom - 6);
  ctx.lineTo(lineX, GOAL.bottom);
  ctx.closePath();
  ctx.fill();

  const nodePt = (r, c) => {
    const node = net.nodes[r * net.cols + c];
    const u = c / (net.cols - 1);
    const v = r / (net.rows - 1);
    const inset = u * 5;
    return {
      x: lineX + dir * (u * GOAL.depth) + node.dx,
      y: GOAL.top + inset + v * (GOAL.width - inset * 2) - (1 - u) * 4.25 + node.dy,
    };
  };

  const ripple = Math.min(1, net.energy * 0.72);
  if (ripple > 0.16) {
    const gx = lineX + dir * (GOAL.depth * 0.78);
    const gy = Math.max(GOAL.top + 12, Math.min(GOAL.bottom - 12, net.impactY));
    const ig = ctx.createRadialGradient(gx, gy, 4, gx, gy, 46);
    ig.addColorStop(0, `rgba(254, 240, 138, ${ripple * 0.56})`);
    ig.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(gx, gy, 46, 0, Math.PI * 2); ctx.fill();
  }

  ctx.strokeStyle = ripple > 0.15 ? `rgba(255, 253, 226, ${0.68 + ripple * 0.3})` : 'rgba(235, 244, 255, 0.58)';
  ctx.lineWidth = ripple > 0.16 ? 1.85 : 1.15;
  for (let r = 0; r < net.rows; r++) {
    ctx.beginPath();
    for (let c = 0; c < net.cols; c++) { const p = nodePt(r, c); if (c === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    ctx.stroke();
  }
  for (let c = 0; c < net.cols; c++) {
    ctx.beginPath();
    for (let r = 0; r < net.rows; r++) { const p = nodePt(r, c); if (r === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    ctx.stroke();
  }

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.top + 5);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.bottom - 5);
  ctx.lineTo(lineX, GOAL.bottom);
  ctx.stroke();
  ctx.restore();
}

export function drawGoalFrontFrame(ctx, side) {
  const isRight = side === 'right';
  const lineX = isRight ? PITCH.right : PITCH.left;
  const dir = isRight ? 1 : -1;
  const lift = 19;

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top); ctx.lineTo(lineX + dir * 13, GOAL.top + 4);
  ctx.moveTo(lineX, GOAL.bottom); ctx.lineTo(lineX + dir * 13, GOAL.bottom + 4);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top); ctx.lineTo(lineX - dir * 2, GOAL.top - lift);
  ctx.lineTo(lineX - dir * 2, GOAL.bottom - lift); ctx.lineTo(lineX, GOAL.bottom);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.86)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lineX - dir * 2, GOAL.top - lift); ctx.lineTo(lineX + dir * GOAL.depth, GOAL.top + 5);
  ctx.moveTo(lineX - dir * 2, GOAL.bottom - lift); ctx.lineTo(lineX + dir * GOAL.depth, GOAL.bottom - 5);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  for (const py of [GOAL.top, GOAL.bottom]) {
    ctx.beginPath(); ctx.arc(lineX, py, GOAL.postRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** Soft feathered 4-corner atmospheric stadium floodlight glow (zero hard polygon edges). */
export function drawFloodlightBeams(ctx, state) {
  const boost = state.phase === PHASE_GOAL ? 0.16 + 0.04 * Math.sin(state.time * 16) : 0.11;
  const towers = [
    [18, 18, 300, 220],
    [VIEW.width - 18, 18, VIEW.width - 300, 220],
    [18, VIEW.height - 18, 300, VIEW.height - 220],
    [VIEW.width - 18, VIEW.height - 18, VIEW.width - 300, VIEW.height - 220],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [sx, sy, tx, ty] of towers) {
    const halo = ctx.createRadialGradient(sx, sy, 4, tx, ty, 380);
    halo.addColorStop(0, `rgba(255, 251, 226, ${boost * 1.9})`);
    halo.addColorStop(0.28, `rgba(254, 243, 199, ${boost * 0.72})`);
    halo.addColorStop(0.68, `rgba(254, 243, 199, ${boost * 0.18})`);
    halo.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, 480, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
