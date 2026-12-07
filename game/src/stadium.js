// Floodlit stadium environment renderer: cached mowed turf & chalk pitch markings,
// animated cheering spectator stands, dynamic LED boards, corner flags, floodlights,
// and 3D-perspective goals with live spring-mesh rippling nets.

import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL } from './match.js';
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
  const neutralShirts = ['#334155', '#475569', '#64748b', '#94a3b8', '#f59e0b', '#e2e8f0'];

  for (let row = 0; row < 4; row++) {
    const y = 16 + row * 17;
    for (let x = 94; x <= 1186; x += 15) {
      const side = x < 600 ? 'home' : x > 680 ? 'away' : 'neutral';
      const palette =
        side === 'home'
          ? TEAMS.home.crowdColors
          : side === 'away'
            ? TEAMS.away.crowdColors
            : neutralShirts;
      seats.push({
        x: x + rng.range(-3, 3),
        y: y + rng.range(-1.5, 1.5),
        side,
        shirt: rng.next() < 0.8 ? rng.pick(palette) : rng.pick(neutralShirts),
        skin: rng.pick(skins),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.38,
        flashSeed: rng.next(),
      });
    }
  }

  for (let row = 0; row < 3; row++) {
    const y = 640 + row * 18;
    for (let x = 96; x <= 1184; x += 16) {
      const side = x < 600 ? 'home' : x > 680 ? 'away' : 'neutral';
      const palette =
        side === 'home'
          ? TEAMS.home.crowdColors
          : side === 'away'
            ? TEAMS.away.crowdColors
            : neutralShirts;
      seats.push({
        x: x + rng.range(-3, 3),
        y: y + rng.range(-1.5, 1.5),
        side,
        shirt: rng.next() < 0.78 ? rng.pick(palette) : rng.pick(neutralShirts),
        skin: rng.pick(skins),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.34,
        flashSeed: rng.next(),
      });
    }
  }

  for (let col = 0; col < 4; col++) {
    const x = 14 + col * 16;
    for (let y = 114; y <= 618; y += 16) {
      seats.push({
        x: x + rng.range(-2, 2),
        y: y + rng.range(-2, 2),
        side: 'home',
        shirt: rng.pick(TEAMS.home.crowdColors),
        skin: rng.pick(skins),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.62,
        flashSeed: rng.next(),
      });
    }
  }

  for (let col = 0; col < 4; col++) {
    const x = 1218 + col * 16;
    for (let y = 114; y <= 618; y += 16) {
      seats.push({
        x: x + rng.range(-2, 2),
        y: y + rng.range(-2, 2),
        side: 'away',
        shirt: rng.pick(TEAMS.away.crowdColors),
        skin: rng.pick(skins),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.62,
        flashSeed: rng.next(),
      });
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

  const bgGrad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bgGrad.addColorStop(0, '#0a1020');
  bgGrad.addColorStop(0.5, '#121c2e');
  bgGrad.addColorStop(1, '#0b1220');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Grandstand concrete terraces.
  ctx.fillStyle = '#152036';
  ctx.fillRect(76, 6, 1128, 78);
  ctx.fillRect(76, 628, 1128, 86);
  ctx.fillRect(4, 96, 72, 536);
  ctx.fillRect(1204, 96, 72, 536);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 5; r++) {
    ctx.beginPath();
    ctx.moveTo(76, 12 + r * 17);
    ctx.lineTo(1204, 12 + r * 17);
    ctx.stroke();
  }
  for (let r = 0; r < 4; r++) {
    ctx.beginPath();
    ctx.moveTo(76, 634 + r * 18);
    ctx.lineTo(1204, 634 + r * 18);
    ctx.stroke();
  }

  // Outer pitch apron.
  ctx.fillStyle = '#194d2b';
  roundRectPath(ctx, 80, 92, 1120, 542, 12);
  ctx.fill();

  // Alternating mowed emerald grass stripes.
  const stripeCount = 12;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#23783b' : '#2d8d48';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.6, PITCH.height);
  }

  // Subtle cross-cut mow sheen.
  for (let j = 0; j < 6; j++) {
    if (j % 2 === 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.fillRect(PITCH.left, PITCH.top + j * (PITCH.height / 6), PITCH.width, PITCH.height / 6);
    }
  }

  // Subtle turf grass grain.
  for (let k = 0; k < 2200; k++) {
    const gx = rng.range(PITCH.left + 2, PITCH.right - 2);
    const gy = rng.range(PITCH.top + 2, PITCH.bottom - 2);
    ctx.fillStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(6,38,18,0.065)';
    ctx.fillRect(gx, gy, 2, 1.5);
  }

  // Warm center-pitch floodlight pool.
  const pitchGlow = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 80, PITCH.cx, PITCH.cy, 620);
  pitchGlow.addColorStop(0, 'rgba(254, 249, 195, 0.11)');
  pitchGlow.addColorStop(0.68, 'rgba(254, 249, 195, 0.025)');
  pitchGlow.addColorStop(1, 'rgba(3, 18, 12, 0.25)');
  ctx.fillStyle = pitchGlow;
  ctx.fillRect(PITCH.left - 30, PITCH.top - 20, PITCH.width + 60, PITCH.height + 40);

  // Team technical dugouts.
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(310, 621, 140, 9);
  ctx.fillRect(830, 621, 140, 9);
  ctx.fillStyle = TEAMS.home.primary;
  ctx.fillRect(310, 621, 140, 2.5);
  ctx.fillStyle = TEAMS.away.secondary;
  ctx.fillRect(830, 621, 140, 2.5);

  // Crisp chalk pitch markings.
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 252, 246, 0.93)';
  ctx.fillStyle = 'rgba(248, 252, 246, 0.95)';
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
  ctx.arc(PITCH.cx, PITCH.cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty areas + 6-yard goal boxes + spots + D-arcs.
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.penaltyHalfHeight, PITCH.penaltyDepth, PITCH.penaltyHalfHeight * 2);
  ctx.strokeRect(PITCH.left, PITCH.cy - PITCH.goalBoxHalfHeight, PITCH.goalBoxDepth, PITCH.goalBoxHalfHeight * 2);
  const leftSpotX = PITCH.left + PITCH.penaltySpotOffset;
  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(leftSpotX, PITCH.cy, 62, -0.73, 0.73);
  ctx.stroke();

  ctx.strokeRect(
    PITCH.right - PITCH.penaltyDepth,
    PITCH.cy - PITCH.penaltyHalfHeight,
    PITCH.penaltyDepth,
    PITCH.penaltyHalfHeight * 2
  );
  ctx.strokeRect(
    PITCH.right - PITCH.goalBoxDepth,
    PITCH.cy - PITCH.goalBoxHalfHeight,
    PITCH.goalBoxDepth,
    PITCH.goalBoxHalfHeight * 2
  );
  const rightSpotX = PITCH.right - PITCH.penaltySpotOffset;
  ctx.beginPath();
  ctx.arc(rightSpotX, PITCH.cy, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rightSpotX, PITCH.cy, 62, Math.PI - 0.73, Math.PI + 0.73);
  ctx.stroke();

  // Corner arcs.
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.top, PITCH.cornerRadius, 0, Math.PI * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.top, PITCH.cornerRadius, Math.PI * 0.5, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.right, PITCH.bottom, PITCH.cornerRadius, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.left, PITCH.bottom, PITCH.cornerRadius, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Supporter terrace club wall banners.
  ctx.fillStyle = '#9f1239';
  ctx.fillRect(72, 168, 8, 396);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(72, 290, 8, 152);
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(1200, 168, 8, 396);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(1200, 290, 8, 152);

  return off;
}

export function drawAnimatedCrowd(ctx, seats, state) {
  const t = state.time;
  const excite = state.crowdExcitement;
  const isGoal = state.phase === PHASE_GOAL;
  const goalTeam = state.goalBanner ? state.goalBanner.team : null;

  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    const allegianceBoost =
      isGoal && (s.side === goalTeam || s.side === 'neutral') ? 1.0 : isGoal ? 0.42 : excite;
    const distWave = Math.abs(s.x - state.crowdWaveOriginX) * 0.009;
    const jumpWave = Math.max(0, Math.sin(t * (isGoal ? 13 : 4.2) + s.phase - distWave));
    const hop = jumpWave * (isGoal ? 9.5 : 2.2) * allegianceBoost;
    const sx = s.x;
    const sy = s.y - hop;

    ctx.fillStyle = s.shirt;
    ctx.fillRect(sx - 4.3, sy, 8.6, 7.6);

    if ((isGoal && allegianceBoost > 0.48) || (s.hasScarf && excite > 0.32 && jumpWave > 0.4)) {
      const wave = Math.sin(t * 14 + s.phase) * 4;
      ctx.strokeStyle = s.hasScarf ? s.shirt : s.skin;
      ctx.lineWidth = s.hasScarf ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 2);
      ctx.lineTo(sx - 6.5 + wave * 0.45, sy - 7);
      ctx.moveTo(sx + 4, sy + 2);
      ctx.lineTo(sx + 6.5 + wave * 0.45, sy - 7);
      ctx.stroke();
    }

    ctx.fillStyle = s.skin;
    ctx.beginPath();
    ctx.arc(sx, sy - 2.3, 2.8, 0, Math.PI * 2);
    ctx.fill();

    const flashGate = Math.sin(t * 7.3 + s.flashSeed * 190);
    if (flashGate > (isGoal ? 0.978 : 0.996)) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(sx + 2, sy - 4, isGoal ? 4 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawLedPerimeterBoards(ctx, state) {
  const y = 84;
  const h = 19;
  ctx.save();
  ctx.fillStyle = '#0c1324';
  ctx.fillRect(102, y, 1076, h);

  if (state.ledMode === 'goal_home' || state.ledMode === 'goal_away') {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 18);
    const isHome = state.ledMode === 'goal_home';
    const grad = ctx.createLinearGradient(102, y, 1178, y);
    grad.addColorStop(0, isHome ? '#be123c' : '#1d4ed8');
    grad.addColorStop(0.5, isHome ? '#fbbf24' : '#38bdf8');
    grad.addColorStop(1, isHome ? '#be123c' : '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.85 + 0.15 * pulse;
    ctx.fillRect(104, y + 1.5, 1072, h - 3);
    ctx.globalAlpha = 1;

    ctx.font = '900 12.5px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clubLabel = isHome ? TEAMS.home.name : state.awayClub.name;
    const msg = `★  GOAL!  ${clubLabel}  ★   ★  GOAL!  ${clubLabel}  ★   ★  GOAL!  ${clubLabel}  ★`;
    ctx.fillText(msg, VIEW.width * 0.5, y + h * 0.5 + 0.5);
  } else {
    const panels = [
      { x: 106, w: 210, bg: '#1e293b', accent: '#fbbf24', text: 'SOLSTICE CUP' },
      { x: 320, w: 206, bg: '#881337', accent: '#fda4af', text: 'SOLARIS ARENA' },
      { x: 530, w: 220, bg: '#0f172a', accent: '#38bdf8', text: 'FLOODLIGHT XI' },
      { x: 754, w: 206, bg: '#1e3a8a', accent: '#93c5fd', text: `${state.awayClub.name}` },
      { x: 964, w: 210, bg: '#1e293b', accent: '#4ade80', text: 'PLAY THE SPACE' },
    ];
    ctx.font = '800 10.5px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const panel of panels) {
      ctx.fillStyle = panel.bg;
      ctx.fillRect(panel.x, y + 2, panel.w, h - 4);
      ctx.fillStyle = panel.accent;
      ctx.fillRect(panel.x, y + 2, panel.w, 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(panel.text, panel.x + panel.w * 0.5, y + h * 0.5 + 1);
    }
  }
  ctx.restore();
}

export function drawCornerFlags(ctx, time) {
  const corners = [
    { x: PITCH.left, y: PITCH.top, flip: 1 },
    { x: PITCH.right, y: PITCH.top, flip: -1 },
    { x: PITCH.left, y: PITCH.bottom, flip: 1 },
    { x: PITCH.right, y: PITCH.bottom, flip: -1 },
  ];
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    const wave = Math.sin(time * 5.2 + i * 1.4) * 3;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - 16);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 16);
    ctx.lineTo(c.x + c.flip * 11, c.y - 13 + wave * 0.5);
    ctx.lineTo(c.x, c.y - 9);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawGoalBackAndNet(ctx, side, net) {
  const isRight = side === 'right';
  const lineX = isRight ? PITCH.right : PITCH.left;
  const dir = isRight ? 1 : -1;
  const roofLift = 16;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 24, 15, 0.34)';
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.top + 6);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.bottom - 6);
  ctx.lineTo(lineX, GOAL.bottom);
  ctx.closePath();
  ctx.fill();

  function nodePoint(r, c) {
    const node = net.nodes[r * net.cols + c];
    const u = c / (net.cols - 1);
    const v = r / (net.rows - 1);
    const baseX = lineX + dir * (u * GOAL.depth);
    const insetY = u * 5;
    const baseY = GOAL.top + insetY + v * (GOAL.width - insetY * 2) - (1 - u) * roofLift * 0.25;
    return { x: baseX + node.dx, y: baseY + node.dy };
  }

  const rippleHighlight = Math.min(1, net.energy * 0.78);
  ctx.strokeStyle =
    rippleHighlight > 0.14
      ? `rgba(255, 252, 224, ${0.64 + rippleHighlight * 0.32})`
      : 'rgba(235, 244, 255, 0.54)';
  ctx.lineWidth = rippleHighlight > 0.18 ? 1.75 : 1.15;

  for (let r = 0; r < net.rows; r++) {
    ctx.beginPath();
    for (let c = 0; c < net.cols; c++) {
      const pt = nodePoint(r, c);
      if (c === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }
  for (let c = 0; c < net.cols; c++) {
    ctx.beginPath();
    for (let r = 0; r < net.rows; r++) {
      const pt = nodePoint(r, c);
      if (r === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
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
  const lift = 18;

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top);
  ctx.lineTo(lineX + dir * 12, GOAL.top + 4);
  ctx.moveTo(lineX, GOAL.bottom);
  ctx.lineTo(lineX + dir * 12, GOAL.bottom + 4);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lineX, GOAL.top);
  ctx.lineTo(lineX - dir * 2, GOAL.top - lift);
  ctx.lineTo(lineX - dir * 2, GOAL.bottom - lift);
  ctx.lineTo(lineX, GOAL.bottom);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lineX - dir * 2, GOAL.top - lift);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.top + 5);
  ctx.moveTo(lineX - dir * 2, GOAL.bottom - lift);
  ctx.lineTo(lineX + dir * GOAL.depth, GOAL.bottom - 5);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  for (const py of [GOAL.top, GOAL.bottom]) {
    ctx.beginPath();
    ctx.arc(lineX, py, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFloodlightBeams(ctx, state) {
  const boost = state.phase === PHASE_GOAL ? 0.17 + 0.05 * Math.sin(state.time * 16) : 0.095;
  const towers = [
    { sx: 0, sy: 0, tx: 390, ty: 270 },
    { sx: VIEW.width, sy: 0, tx: 890, ty: 270 },
    { sx: 0, sy: VIEW.height, tx: 370, ty: 470 },
    { sx: VIEW.width, sy: VIEW.height, tx: 910, ty: 470 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const tw of towers) {
    const grad = ctx.createRadialGradient(tw.sx, tw.sy, 8, tw.tx, tw.ty, 420);
    grad.addColorStop(0, `rgba(255, 250, 220, ${boost * 1.75})`);
    grad.addColorStop(0.45, `rgba(254, 243, 199, ${boost * 0.55})`);
    grad.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tw.sx, tw.sy, 460, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
