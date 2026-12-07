// 3D soccer ball physics: altitude (z), gravity, turf bounce, Magnus spin curl,
// goalpost & crossbar deflections, goal-line detection, and spring-mesh rippling nets.

import { GOAL, PHYSICS, PITCH } from './config.js';

export const BALL_EVENT_NONE = 0;
export const BALL_EVENT_BOUNCE = 1;
export const BALL_EVENT_POST = 2;
export const BALL_EVENT_GOAL_HOME = 4;
export const BALL_EVENT_GOAL_AWAY = 8;
export const BALL_EVENT_OUT = 16;

const NET_ROWS = 10, NET_COLS = 6;

export function createNetMesh(side) {
  const nodes = [];
  for (let r = 0; r < NET_ROWS; r++) for (let c = 0; c < NET_COLS; c++) nodes.push({ row: r, col: c, dx: 0, dy: 0, vx: 0, vy: 0 });
  return { side, rows: NET_ROWS, cols: NET_COLS, nodes, energy: 0, impactY: PITCH.cy, impactZ: 28 };
}

export function impulseNet(net, impactY, impactZ, strength) {
  const targetRow = Math.max(0, Math.min(1, (impactY - GOAL.top) / GOAL.width)) * (net.rows - 1);
  const targetCol = 1.4 + (1 - Math.max(0, Math.min(1, impactZ / GOAL.crossbarZ))) * (net.cols - 2.4);
  const pushDir = net.side === 'right' ? 1 : -1;
  net.energy = Math.min(2.0, net.energy + 1.25);
  net.impactY = impactY; net.impactZ = impactZ;

  for (const node of net.nodes) {
    if (node.col === 0) continue;
    const dr = node.row - targetRow, dc = node.col - targetCol;
    const w = Math.exp(-(dr * dr * 0.42 + dc * dc * 0.62) * 0.28);
    node.vx += pushDir * strength * w;
    node.vy += dr * strength * 0.16 * w;
  }
}

export function stepNetMesh(net, dt) {
  net.energy = Math.max(0, net.energy - dt * 0.52);
  for (const node of net.nodes) {
    if (node.col === 0) continue;
    node.vx += (-node.dx * 36 - node.vx * 4.2) * dt;
    node.vy += (-node.dy * 36 - node.vy * 4.2) * dt;
    node.dx = Math.max(-36, Math.min(36, node.dx + node.vx * dt));
    node.dy = Math.max(-20, Math.min(20, node.dy + node.vy * dt));
  }
}

export function createBall() {
  return {
    x: PITCH.cx, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, rollAngle: 0,
    ownerId: null, lastTouchTeam: null, lastTouchPlayerId: null, lastKickKind: 'idle',
    lastShotSpeedKmh: 0, lastShotXG: 0, inGoal: null, trail: [],
  };
}

export function resetBall(ball, x = PITCH.cx, y = PITCH.cy) {
  Object.assign(ball, { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, ownerId: null, lastKickKind: 'idle', inGoal: null });
  ball.trail.length = 0;
}

export function launchBall(ball, { vx, vy, vz = 0, spin = 0, kind = 'pass', team = null, playerId = null, xg = 0 }) {
  Object.assign(ball, { ownerId: null, vx, vy, vz, spin, lastKickKind: kind });
  if (team) ball.lastTouchTeam = team;
  if (playerId !== null) ball.lastTouchPlayerId = playerId;
  ball.lastShotSpeedKmh = Math.round(Math.hypot(vx, vy, vz) * 0.152);
  if (xg > 0) ball.lastShotXG = xg;
}

function collidePost(ball, px, py) {
  const dx = ball.x - px, dy = ball.y - py, minD = PHYSICS.ballRadius + GOAL.postRadius, d = Math.hypot(dx, dy);
  if (d > 0.001 && d < minD && ball.z <= GOAL.crossbarZ + 6) {
    const nx = dx / d, ny = dy / d;
    ball.x = px + nx * minD; ball.y = py + ny * minD;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx = (ball.vx - 1.82 * dot * nx) * 0.78;
      ball.vy = (ball.vy - 1.82 * dot * ny) * 0.78;
      ball.vz += 55;
      return true;
    }
  }
  return false;
}

function containInNet(ball, net, isRight) {
  const backWall = isRight ? PITCH.right + GOAL.depth - 7 : PITCH.left - GOAL.depth + 7;
  const hitBack = isRight ? ball.x > backWall : ball.x < backWall;
  if (hitBack) {
    impulseNet(net, ball.y, ball.z, Math.min(460, Math.abs(ball.vx) * 0.8 + 140));
    ball.x = backWall;
    ball.vx = (isRight ? -1 : 1) * Math.abs(ball.vx) * 0.18;
    ball.vy *= 0.42; ball.vz *= 0.32;
  }
  if (ball.y < GOAL.top + 8) { ball.y = GOAL.top + 8; ball.vy = Math.abs(ball.vy) * 0.3; impulseNet(net, GOAL.top + 8, ball.z, 175); }
  else if (ball.y > GOAL.bottom - 8) { ball.y = GOAL.bottom - 8; ball.vy = -Math.abs(ball.vy) * 0.3; impulseNet(net, GOAL.bottom - 8, ball.z, 175); }
}

export function stepBallPhysics(ball, nets, dt, allowGoalScoring) {
  let events = BALL_EVENT_NONE;
  const prevX = ball.x, prevY = ball.y;

  const hSpd = Math.hypot(ball.vx, ball.vy);
  if (hSpd > 30 && Math.abs(ball.spin) > 0.02) {
    const accel = ball.spin * hSpd * PHYSICS.magnusFactor * (ball.z > 2 ? 1.2 : 0.45);
    ball.vx += (-ball.vy / hSpd) * accel * dt;
    ball.vy += (ball.vx / hSpd) * accel * dt;
    ball.spin *= Math.exp(-0.85 * dt);
  }

  const damp = Math.exp(-(ball.z > 1 ? PHYSICS.airDrag : PHYSICS.groundDrag) * dt);
  ball.vx *= damp; ball.vy *= damp;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.vz -= PHYSICS.gravity * dt; ball.z += ball.vz * dt;

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -75) { ball.vz = -ball.vz * PHYSICS.bounceRestitution; events |= BALL_EVENT_BOUNCE; }
    else ball.vz = 0;
  }

  const speedNow = Math.hypot(ball.vx, ball.vy);
  ball.rollAngle += (speedNow / PHYSICS.ballRadius) * dt * 0.78;
  if (speedNow > 115 || ball.z > 6) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, kind: ball.lastKickKind, speed: speedNow, spin: ball.spin });
    if (ball.trail.length > 26) ball.trail.shift();
  } else if (ball.trail.length > 0) ball.trail.shift();

  if (
    collidePost(ball, PITCH.left, GOAL.top) || collidePost(ball, PITCH.left, GOAL.bottom) ||
    collidePost(ball, PITCH.right, GOAL.top) || collidePost(ball, PITCH.right, GOAL.bottom)
  ) events |= BALL_EVENT_POST;

  const inMouth = ball.y > GOAL.top + 3 && ball.y < GOAL.bottom - 3;
  const crossedR = prevX <= PITCH.right && ball.x > PITCH.right;
  const crossedL = prevX >= PITCH.left && ball.x < PITCH.left;
  if (inMouth && (crossedR || crossedL)) {
    if (Math.abs(ball.z - GOAL.crossbarZ) < 8.5) {
      ball.vx = -ball.vx * 0.64; ball.vz = Math.abs(ball.vz) * 0.52 + 88;
      ball.x = crossedR ? PITCH.right - 2 : PITCH.left + 2;
      events |= BALL_EVENT_POST;
    } else if (ball.z < GOAL.crossbarZ && allowGoalScoring && ball.inGoal === null) {
      ball.inGoal = crossedR ? 'right' : 'left';
      events |= crossedR ? BALL_EVENT_GOAL_HOME : BALL_EVENT_GOAL_AWAY;
    }
  }

  if (ball.inGoal) {
    containInNet(ball, ball.inGoal === 'right' ? nets.right : nets.left, ball.inGoal === 'right');
    return { events, outKind: null, outX: prevX, outY: prevY };
  }
  if (ball.y < PITCH.top - PHYSICS.ballRadius) return { events: events | BALL_EVENT_OUT, outKind: 'throw_top', outX: ball.x, outY: PITCH.top + 6 };
  if (ball.y > PITCH.bottom + PHYSICS.ballRadius) return { events: events | BALL_EVENT_OUT, outKind: 'throw_bottom', outX: ball.x, outY: PITCH.bottom - 6 };
  if (ball.x < PITCH.left - PHYSICS.ballRadius) return { events: events | BALL_EVENT_OUT, outKind: 'end_left', outX: PITCH.left + 8, outY: ball.y };
  if (ball.x > PITCH.right + PHYSICS.ballRadius) return { events: events | BALL_EVENT_OUT, outKind: 'end_right', outX: PITCH.right - 8, outY: ball.y };
  return { events, outKind: null, outX: ball.x, outY: ball.y };
}
