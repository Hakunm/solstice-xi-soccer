// 3D soccer ball physics: altitude (z), gravity, turf bounce, Magnus spin curve,
// goalpost/crossbar collisions, goal-line detection, and spring-mesh net ripple physics.

import { GOAL, PHYSICS, PITCH } from './config.js';

export const BALL_EVENT_NONE = 0;
export const BALL_EVENT_BOUNCE = 1;
export const BALL_EVENT_POST = 2;
export const BALL_EVENT_GOAL_HOME = 4;
export const BALL_EVENT_GOAL_AWAY = 8;
export const BALL_EVENT_OUT = 16;

const NET_ROWS = 9;
const NET_COLS = 5;

export function createNetMesh(side) {
  const nodes = [];
  for (let r = 0; r < NET_ROWS; r++) {
    for (let c = 0; c < NET_COLS; c++) {
      nodes.push({
        row: r,
        col: c,
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
      });
    }
  }
  return { side, rows: NET_ROWS, cols: NET_COLS, nodes, energy: 0 };
}

export function impulseNet(net, impactY, impactZ, strength) {
  const vNorm = Math.max(0, Math.min(1, (impactY - GOAL.top) / GOAL.width));
  const zNorm = Math.max(0, Math.min(1, impactZ / GOAL.crossbarZ));
  const targetRow = vNorm * (net.rows - 1);
  const targetCol = 1 + (1 - zNorm) * (net.cols - 2);
  const pushDir = net.side === 'right' ? 1 : -1;
  net.energy = Math.min(1.6, net.energy + 0.95);

  for (let i = 0; i < net.nodes.length; i++) {
    const node = net.nodes[i];
    if (node.col === 0) continue; // pinned to goalposts
    const dr = node.row - targetRow;
    const dc = node.col - targetCol;
    const distSq = dr * dr * 0.55 + dc * dc * 0.85;
    const weight = Math.exp(-distSq * 0.35);
    node.vx += pushDir * strength * weight;
    node.vy += dr * strength * 0.14 * weight;
  }
}

export function stepNetMesh(net, dt) {
  const stiffness = 46;
  const damping = 5.4;
  net.energy = Math.max(0, net.energy - dt * 0.6);

  for (let i = 0; i < net.nodes.length; i++) {
    const node = net.nodes[i];
    if (node.col === 0) continue;
    const ax = -node.dx * stiffness - node.vx * damping;
    const ay = -node.dy * stiffness - node.vy * damping;
    node.vx += ax * dt;
    node.vy += ay * dt;
    node.dx = Math.max(-28, Math.min(28, node.dx + node.vx * dt));
    node.dy = Math.max(-16, Math.min(16, node.dy + node.vy * dt));
  }
}

export function createBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rollAngle: 0,
    ownerId: null,
    lastTouchTeam: null,
    lastTouchPlayerId: null,
    lastKickKind: 'idle', // 'idle' | 'pass' | 'through' | 'shot' | 'clear'
    lastShotSpeedKmh: 0,
    inGoal: null, // null | 'left' | 'right'
    trail: [],
  };
}

export function resetBall(ball, x = PITCH.cx, y = PITCH.cy) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.ownerId = null;
  ball.lastKickKind = 'idle';
  ball.inGoal = null;
  ball.trail.length = 0;
}

export function launchBall(ball, opts) {
  const {
    vx,
    vy,
    vz = 0,
    spin = 0,
    kind = 'pass',
    team = null,
    playerId = null,
  } = opts;
  ball.ownerId = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spin = spin;
  ball.lastKickKind = kind;
  if (team) ball.lastTouchTeam = team;
  if (playerId !== null) ball.lastTouchPlayerId = playerId;
  const speed3d = Math.hypot(vx, vy, vz);
  ball.lastShotSpeedKmh = Math.round(speed3d * 0.145);
}

function collidePost(ball, px, py) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const minDist = PHYSICS.ballRadius + GOAL.postRadius;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.001 && dist < minDist && ball.z <= GOAL.crossbarZ + 6) {
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = px + nx * minDist;
    ball.y = py + ny * minDist;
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

export function stepBallPhysics(ball, nets, dt, allowGoalScoring) {
  let events = BALL_EVENT_NONE;
  const prevX = ball.x;
  const prevY = ball.y;

  // Apply Magnus curve force perpendicular to horizontal motion.
  const horizSpeed = Math.hypot(ball.vx, ball.vy);
  if (horizSpeed > 30 && Math.abs(ball.spin) > 0.02) {
    const perpX = -ball.vy / horizSpeed;
    const perpY = ball.vx / horizSpeed;
    const liftScale = ball.z > 2 ? 1.15 : 0.42;
    const magnusAccel = ball.spin * horizSpeed * PHYSICS.magnusFactor * liftScale;
    ball.vx += perpX * magnusAccel * dt;
    ball.vy += perpY * magnusAccel * dt;
    ball.spin *= Math.exp(-0.9 * dt);
  }

  // Drag (turf vs air).
  const drag = ball.z > 1 ? PHYSICS.airDrag : PHYSICS.groundDrag;
  const damp = Math.exp(-drag * dt);
  ball.vx *= damp;
  ball.vy *= damp;

  // Integrate 3D position.
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vz -= PHYSICS.gravity * dt;
  ball.z += ball.vz * dt;

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -75) {
      ball.vz = -ball.vz * PHYSICS.bounceRestitution;
      events |= BALL_EVENT_BOUNCE;
    } else {
      ball.vz = 0;
    }
  }

  const speedNow = Math.hypot(ball.vx, ball.vy);
  ball.rollAngle += (speedNow / PHYSICS.ballRadius) * dt * 0.75;

  // Record crisp trail point for visual readability at speed.
  if (speedNow > 125 || ball.z > 8) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      kind: ball.lastKickKind,
      speed: speedNow,
    });
    if (ball.trail.length > 22) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  // Goalpost collisions (all 4 vertical posts).
  if (
    collidePost(ball, PITCH.left, GOAL.top) ||
    collidePost(ball, PITCH.left, GOAL.bottom) ||
    collidePost(ball, PITCH.right, GOAL.top) ||
    collidePost(ball, PITCH.right, GOAL.bottom)
  ) {
    events |= BALL_EVENT_POST;
  }

  // Crossbar deflection when ball crosses goal line near crossbar height.
  const withinGoalMouth = ball.y > GOAL.top + 3 && ball.y < GOAL.bottom - 3;
  const crossedRightLine = prevX <= PITCH.right && ball.x > PITCH.right;
  const crossedLeftLine = prevX >= PITCH.left && ball.x < PITCH.left;

  if (withinGoalMouth && (crossedRightLine || crossedLeftLine)) {
    if (Math.abs(ball.z - GOAL.crossbarZ) < 9.5) {
      ball.vx = -ball.vx * 0.65;
      ball.vz = Math.abs(ball.vz) * 0.55 + 90;
      ball.x = crossedRightLine ? PITCH.right - 2 : PITCH.left + 2;
      events |= BALL_EVENT_POST;
    } else if (ball.z < GOAL.crossbarZ && allowGoalScoring && ball.inGoal === null) {
      if (crossedRightLine) {
        ball.inGoal = 'right';
        events |= BALL_EVENT_GOAL_HOME;
      } else {
        ball.inGoal = 'left';
        events |= BALL_EVENT_GOAL_AWAY;
      }
    }
  }

  // Keep ball contained inside the goal net once inside, rippling the spring mesh.
  if (ball.inGoal === 'right') {
    const backWall = PITCH.right + GOAL.depth - 7;
    if (ball.x > backWall) {
      const impact = Math.min(360, Math.abs(ball.vx) * 0.65 + 90);
      impulseNet(nets.right, ball.y, ball.z, impact);
      ball.x = backWall;
      ball.vx = -Math.abs(ball.vx) * 0.22;
      ball.vy *= 0.45;
      ball.vz *= 0.35;
    }
    if (ball.y < GOAL.top + 8) {
      ball.y = GOAL.top + 8;
      ball.vy = Math.abs(ball.vy) * 0.3;
      impulseNet(nets.right, GOAL.top + 8, ball.z, 130);
    } else if (ball.y > GOAL.bottom - 8) {
      ball.y = GOAL.bottom - 8;
      ball.vy = -Math.abs(ball.vy) * 0.3;
      impulseNet(nets.right, GOAL.bottom - 8, ball.z, 130);
    }
    return { events, outKind: null, outX: prevX, outY: prevY };
  }

  if (ball.inGoal === 'left') {
    const backWall = PITCH.left - GOAL.depth + 7;
    if (ball.x < backWall) {
      const impact = Math.min(360, Math.abs(ball.vx) * 0.65 + 90);
      impulseNet(nets.left, ball.y, ball.z, impact);
      ball.x = backWall;
      ball.vx = Math.abs(ball.vx) * 0.22;
      ball.vy *= 0.45;
      ball.vz *= 0.35;
    }
    if (ball.y < GOAL.top + 8) {
      ball.y = GOAL.top + 8;
      ball.vy = Math.abs(ball.vy) * 0.3;
      impulseNet(nets.left, GOAL.top + 8, ball.z, 130);
    } else if (ball.y > GOAL.bottom - 8) {
      ball.y = GOAL.bottom - 8;
      ball.vy = -Math.abs(ball.vy) * 0.3;
      impulseNet(nets.left, GOAL.bottom - 8, ball.z, 130);
    }
    return { events, outKind: null, outX: prevX, outY: prevY };
  }

  // Out-of-bounds checks (sidelines & goal lines outside the goal mouth or over the bar).
  if (ball.y < PITCH.top - PHYSICS.ballRadius) {
    return { events: events | BALL_EVENT_OUT, outKind: 'throw_top', outX: ball.x, outY: PITCH.top + 6 };
  }
  if (ball.y > PITCH.bottom + PHYSICS.ballRadius) {
    return { events: events | BALL_EVENT_OUT, outKind: 'throw_bottom', outX: ball.x, outY: PITCH.bottom - 6 };
  }
  if (ball.x < PITCH.left - PHYSICS.ballRadius) {
    return { events: events | BALL_EVENT_OUT, outKind: 'end_left', outX: PITCH.left + 8, outY: ball.y };
  }
  if (ball.x > PITCH.right + PHYSICS.ballRadius) {
    return { events: events | BALL_EVENT_OUT, outKind: 'end_right', outX: PITCH.right - 8, outY: ball.y };
  }

  return { events, outKind: null, outX: ball.x, outY: ball.y };
}
