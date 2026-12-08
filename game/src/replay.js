// Circular 30 Hz broadcast Instant Replay ring buffer and 0.5x slow-motion playback.

import { commentOnEvent } from './commentary.js';

const MAX_FRAMES = 96;
export const createReplayBuffer = () => ({ frames: [], acc: 0, active: false, playIndex: 0, speed: 0.48, available: false });

export function captureReplayFrame(s, dt) {
  const rep = s.replay;
  if (!rep || rep.active || (rep.acc += dt) < 1 / 30) return;
  rep.acc = 0;
  rep.frames.push({
    ball: { x: s.ball.x, y: s.ball.y, z: s.ball.z, vx: s.ball.vx, vy: s.ball.vy, rollAngle: s.ball.rollAngle, lastKickKind: s.ball.lastKickKind, trail: s.ball.trail.slice(-14).map((t) => ({ ...t })) },
    players: s.players.map((p) => ({ id: p.id, x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, stride: p.stride, kickTimer: p.kickTimer, kickKind: p.kickKind, diveTimer: p.diveTimer, diveDirY: p.diveDirY, tackleTimer: p.tackleTimer, tackleDirX: p.tackleDirX, tackleDirY: p.tackleDirY, celebratePhase: p.celebratePhase })),
  });
  if (rep.frames.length > MAX_FRAMES) rep.frames.shift();
}

export function startGoalReplay(s) {
  const rep = s.replay;
  if (!rep || rep.frames.length < 10) return false;
  rep.active = true; rep.playIndex = Math.max(0, rep.frames.length - 58); commentOnEvent(s, 'replay'); return true;
}

export const stopGoalReplay = (s) => { if (s.replay) s.replay.active = false; };

export function stepReplayPlayback(s, dt) {
  const rep = s.replay;
  if (!rep?.active || !rep.frames.length) return null;
  rep.playIndex += dt * 30 * rep.speed;
  if (rep.playIndex >= rep.frames.length - 1) { rep.active = false; return null; }
  const idx = Math.min(rep.frames.length - 1, Math.floor(rep.playIndex)), base = Math.max(0, rep.frames.length - 58);
  return { frame: rep.frames[idx], progress: (idx - base) / Math.max(1, Math.min(58, rep.frames.length)) };
}
