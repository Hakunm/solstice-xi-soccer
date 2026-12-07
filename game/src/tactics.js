// 5v5 soccer tactics, off-ball runs, passing target selection, team pressing,
// goalkeeper positioning & diving saves, and AI possession decision-making.

import { GOAL, MENTALITIES, PHYSICS, PITCH } from './config.js';

export function attackDirection(teamId) {
  return teamId === 'home' ? 1 : -1;
}

export function targetGoalX(teamId) {
  return teamId === 'home' ? PITCH.right : PITCH.left;
}

export function ownGoalX(teamId) {
  return teamId === 'home' ? PITCH.left : PITCH.right;
}

export function clampToPitch(x, y, margin = 16) {
  return {
    x: Math.max(PITCH.left + margin, Math.min(PITCH.right - margin, x)),
    y: Math.max(PITCH.top + margin, Math.min(PITCH.bottom - margin, y)),
  };
}

/**
 * Evaluate the best open teammate for a ground pass or lofted through-ball.
 * Rewards teammates positioned along the player's aim vector, in open lanes,
 * and making forward runs toward the opponent's goal.
 */
export function findBestPassTarget(passer, players, aimX, aimY, throughMode = false) {
  const aimLen = Math.hypot(aimX, aimY);
  const dirX = aimLen > 0.15 ? aimX / aimLen : Math.cos(passer.facing);
  const dirY = aimLen > 0.15 ? aimY / aimLen : Math.sin(passer.facing);
  const atkDir = attackDirection(passer.team);

  let best = null;
  let bestScore = -Infinity;

  for (let i = 0; i < players.length; i++) {
    const mate = players[i];
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 620) continue;

    const nx = dx / dist;
    const ny = dy / dist;
    const alignment = nx * dirX + ny * dirY;
    if (alignment < -0.18) continue;

    // Penalize congested passing lanes (opponents near the line segment).
    let laneBlock = 0;
    for (let j = 0; j < players.length; j++) {
      const opp = players[j];
      if (opp.team === passer.team) continue;
      const t = Math.max(0.08, Math.min(0.92, ((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist)));
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      const d = Math.hypot(opp.x - px, opp.y - py);
      if (d < 46) laneBlock += (46 - d) * 0.045;
    }

    const forwardGain = (dx * atkDir) / 260;
    const idealDist = throughMode ? 245 : 175;
    const distScore = 1 - Math.abs(dist - idealDist) / 480;
    const gkPenalty = mate.role === 'GK' ? (throughMode ? -2.2 : -0.65) : 0;
    const roleBonus = throughMode && (mate.role === 'ST' || mate.role === 'CM') ? 0.55 : 0;

    const score =
      alignment * 2.3 +
      distScore * 0.9 +
      forwardGain * (throughMode ? 1.35 : 0.65) -
      laneBlock * (throughMode ? 0.45 : 1.0) +
      gkPenalty +
      roleBonus;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }

  return best;
}

/** Compute where to lead a pass ahead of a moving receiver. */
export function computeLeadPoint(passer, receiver, throughMode = false) {
  const dist = Math.hypot(receiver.x - passer.x, receiver.y - passer.y);
  const speed = throughMode ? PHYSICS.throughSpeed : PHYSICS.passSpeed;
  const travel = Math.min(0.85, dist / speed);
  const atkDir = attackDirection(passer.team);
  const extraSpace = throughMode ? atkDir * 54 : atkDir * 14;
  return clampToPitch(
    receiver.x + receiver.vx * travel * 0.62 + extraSpace,
    receiver.y + receiver.vy * travel * 0.55,
    24
  );
}

/** Pick the best defending teammate to apply active team press (`F` key) or AI press. */
export function selectPresser(teamId, players, ball, excludeId = -1) {
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== teamId || p.role === 'GK' || p.id === excludeId) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Pick the smartest home outfield player to switch control to (`Q` key). */
export function selectSwitchCandidate(players, ball, currentId) {
  let best = null;
  let bestScore = Infinity;
  const predX = ball.x + ball.vx * 0.22;
  const predY = ball.y + ball.vy * 0.22;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== 'home' || p.role === 'GK' || p.id === currentId) continue;
    const dist = Math.hypot(p.x - predX, p.y - predY);
    const goalSidePenalty = p.x > ball.x + 90 ? 55 : 0;
    const score = dist + goalSidePenalty;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/**
 * Compute desired tactical anchor for an outfield player:
 * dynamically shapes attacking widths, overlapping runs into channels,
 * and compact defensive blocks depending on possession and mentality.
 */
export function computeFormationTarget(player, state) {
  const { ball, players, mentalityIndex, time } = state;
  const atkDir = attackDirection(player.team);
  const mentality = player.team === 'home' ? MENTALITIES[mentalityIndex] : MENTALITIES[1];
  const teamHasBall =
    ball.ownerId !== null && players[ball.ownerId] && players[ball.ownerId].team === player.team;
  const oppHasBall =
    ball.ownerId !== null && players[ball.ownerId] && players[ball.ownerId].team !== player.team;

  const ballNormX = (ball.x - PITCH.left) / PITCH.width;
  const ballNormY = (ball.y - PITCH.top) / PITCH.height;

  let tx = PITCH.left + player.homeX * PITCH.width;
  let ty = PITCH.top + player.homeY * PITCH.height;

  // Shift whole formation horizontally with ball progression + mentality.
  const ballShiftX = (ballNormX - 0.5) * 290;
  tx += ballShiftX + mentality.shiftX * atkDir;

  // Compress vertically slightly toward the ball's flank to stay compact.
  ty += (ballNormY - 0.5) * 105;

  if (teamHasBall) {
    if (player.role === 'ST') {
      // Striker pushes onto the opponent's last defender shoulder & darts into open channels.
      tx = Math.max(
        PITCH.left + 120,
        Math.min(PITCH.right - 120, ball.x + atkDir * (175 + 45 * mentality.runAggression))
      );
      const laneWave = Math.sin(time * 1.45 + player.id) * 65;
      ty = PITCH.cy + (ball.y < PITCH.cy ? 88 : -88) + laneWave * 0.45;
    } else if (player.role === 'CM') {
      // Midfielder creates a crisp passing triangle ahead/wide of the ball carrier.
      tx = ball.x + atkDir * 110;
      ty = ball.y < PITCH.cy ? Math.min(PITCH.bottom - 75, ball.y + 125) : Math.max(PITCH.top + 75, ball.y - 125);
    } else if (player.role === 'LD' || player.role === 'RD') {
      // Weak-side defender overlaps slightly into midfield while strong-side holds balance.
      const isTop = player.role === 'LD';
      const weakSide = (isTop && ball.y > PITCH.cy) || (!isTop && ball.y < PITCH.cy);
      tx += atkDir * (weakSide ? 72 : 18);
      ty = isTop ? PITCH.top + 96 : PITCH.bottom - 96;
    }
  } else if (oppHasBall) {
    // Drop into compact defensive shape goal-side of the ball.
    tx -= atkDir * 52;
    if (player.role === 'LD' || player.role === 'RD') {
      const ownX = ownGoalX(player.team);
      tx = ownX + atkDir * Math.max(125, Math.min(350, Math.abs(ball.x - ownX) * 0.52));
      const laneOffset = player.role === 'LD' ? -78 : 78;
      ty = PITCH.cy + (ball.y - PITCH.cy) * 0.42 + laneOffset;
    }
  }

  return clampToPitch(tx, ty, 30);
}

/**
 * Goalkeeper positioning and reactive diving saves.
 * Returns { moveX, moveY, shouldDive, diveDirY } for the keeper.
 */
export function computeGoalkeeperPlan(gk, ball, diff) {
  const goalX = ownGoalX(gk.team);
  const atkDir = attackDirection(gk.team);
  const distToGoal = Math.abs(ball.x - goalX);

  // Track angle on a tight arc in front of the goal line.
  const arcDepth = Math.max(24, Math.min(68, distToGoal * 0.16));
  const targetX = goalX + atkDir * arcDepth;
  const clampedBallY = Math.max(GOAL.top + 14, Math.min(GOAL.bottom - 14, ball.y));
  const targetY = PITCH.cy + (clampedBallY - PITCH.cy) * 0.78;

  // Detect fast incoming shot headed into our goal mouth.
  const approaching = (ball.vx * -atkDir) > 175 && distToGoal < 370;
  let shouldDive = false;
  let diveDirY = 0;

  if (approaching && gk.diveTimer <= 0 && gk.diveCooldown <= 0) {
    const timeToLine = Math.abs((targetX - ball.x) / (ball.vx || 1));
    if (timeToLine > 0.04 && timeToLine < 0.62) {
      const predY = ball.y + ball.vy * timeToLine;
      if (predY > GOAL.top - 16 && predY < GOAL.bottom + 16) {
        const deltaY = predY - gk.y;
        if (Math.abs(deltaY) > 16 && Math.abs(deltaY) < 72 * diff.gkReflex + 18) {
          shouldDive = true;
          diveDirY = Math.sign(deltaY);
        }
      }
    }
  }

  return { targetX, targetY, shouldDive, diveDirY };
}

/**
 * AI ball-carrier decision: shoot when an opening appears, pass to an open runner,
 * loft a through-ball behind the defense, or dribble into open space.
 */
export function decideAIBallAction(carrier, state, diff) {
  const { players, rng } = state;
  const atkDir = attackDirection(carrier.team);
  const goalX = targetGoalX(carrier.team);
  const distToGoal = Math.hypot(goalX - carrier.x, PITCH.cy - carrier.y);

  // Check nearest opponent pressure.
  let nearestOppDist = Infinity;
  let nearestOpp = null;
  for (let i = 0; i < players.length; i++) {
    const opp = players[i];
    if (opp.team === carrier.team) continue;
    const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
    if (d < nearestOppDist) {
      nearestOppDist = d;
      nearestOpp = opp;
    }
  }

  // Goalkeeper always distributes cleanly quickly after a save.
  if (carrier.role === 'GK') {
    if (carrier.holdTime > 0.42) {
      const mate = findBestPassTarget(carrier, players, atkDir, 0, false);
      if (mate) return { type: 'pass', target: mate };
      return { type: 'clear', dirX: atkDir, dirY: (rng.next() - 0.5) * 0.5 };
    }
    return { type: 'dribble', moveX: atkDir * 0.4, moveY: 0, sprint: false };
  }

  // Shoot when within striking distance and angle is decent.
  const shotWindow = distToGoal < 305 && Math.abs(carrier.y - PITCH.cy) < 185;
  if (shotWindow && carrier.holdTime > 0.22) {
    const shootChance = (distToGoal < 215 ? 0.095 : 0.042) * diff.aiReaction;
    if (rng.next() < shootChance || nearestOppDist < 54) {
      const cornerOffset = (carrier.y > PITCH.cy ? -1 : 1) * rng.range(24, 52);
      const power = Math.min(1, Math.max(0.45, (distToGoal / 280) * 0.85 + rng.range(0.05, 0.22)));
      return {
        type: 'shoot',
        aimX: goalX - carrier.x,
        aimY: PITCH.cy + cornerOffset - carrier.y,
        power,
      };
    }
  }

  // Pass or loft a through-ball if pressured or a teammate is well ahead.
  if (carrier.holdTime > 0.34) {
    const wantThrough = rng.next() < 0.34;
    const mate = findBestPassTarget(carrier, players, atkDir, (PITCH.cy - carrier.y) * 0.003, wantThrough);
    if (mate) {
      const ahead = (mate.x - carrier.x) * atkDir > 75;
      const underPressure = nearestOppDist < 72;
      const passProb = (underPressure ? 0.12 : ahead ? 0.048 : 0.018) * diff.aiReaction;
      if (rng.next() < passProb) {
        return { type: wantThrough && ahead ? 'through' : 'pass', target: mate };
      }
    }
  }

  // Dribble into open channel toward opponent's goal, weaving away from nearest defender.
  let moveX = atkDir;
  let moveY = (PITCH.cy - carrier.y) * 0.0024;
  if (nearestOpp && nearestOppDist < 110) {
    const awayX = carrier.x - nearestOpp.x;
    const awayY = carrier.y - nearestOpp.y;
    const awayLen = Math.hypot(awayX, awayY) || 1;
    moveX += (awayX / awayLen) * 0.55;
    moveY += (awayY / awayLen) * 0.95;
  }
  const len = Math.hypot(moveX, moveY) || 1;
  const sprint = nearestOppDist < 120 && carrier.stamina > 35;
  return { type: 'dribble', moveX: moveX / len, moveY: moveY / len, sprint };
}
