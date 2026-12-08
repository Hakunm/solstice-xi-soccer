// Procedural Web Audio stadium soundscape & stadium celebration particle system.
// Synthesizes kicks, strikes, crossbar clangs, whistles, diving saves, and roaring crowds.

import { PITCH, TEAMS } from './config.js';

export const SFX_NONE = 0, SFX_PASS = 1, SFX_SHOT = 2, SFX_POST = 4;
export const SFX_GOAL = 8, SFX_WHISTLE = 16, SFX_TACKLE = 32, SFX_SAVE = 64, SFX_BOUNCE = 128;

export function spawnParticles(s, x, y, count, o) {
  const { colors = ['#fff'], speedMin = 40, speedMax = 160, lifeMin = 0.35, lifeMax = 0.9, sizeMin = 2.5, sizeMax = 5.5, gravity = 160, z = 4, vzMin = 40, vzMax = 140, shape = 'circle' } = o;
  for (let i = 0; i < count; i++) {
    const a = s.rng.range(0, Math.PI * 2), sp = s.rng.range(speedMin, speedMax);
    s.particles.push({ x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: s.rng.range(vzMin, vzMax), life: s.rng.range(lifeMin, lifeMax), maxLife: lifeMax, size: s.rng.range(sizeMin, sizeMax), color: s.rng.pick(colors), gravity, shape, rot: s.rng.range(0, Math.PI * 2), vrot: s.rng.range(-9, 9) });
  }
  if (s.particles.length > 340) s.particles.splice(0, s.particles.length - 340);
}

export function spawnGoalCelebrationBursts(s, team) {
  const pal = team === 'home' ? TEAMS.home.crowdColors : s.awayClub.crowdColors;
  const gx = team === 'home' ? PITCH.right + 14 : PITCH.left - 14;
  spawnParticles(s, gx, s.ball.y, 28, { colors: ['#fff', '#fef08a', '#fbbf24', '#fb7185'], speedMin: 95, speedMax: 290, lifeMin: 0.45, lifeMax: 1.05, sizeMin: 3, sizeMax: 6.5, gravity: 190, z: Math.max(20, s.ball.z), vzMin: 90, vzMax: 240, shape: 'spark' });
  spawnParticles(s, gx, s.ball.y, 58, { colors: pal, speedMin: 80, speedMax: 265, lifeMin: 1.2, lifeMax: 2.4, sizeMin: 5.5, sizeMax: 9.5, gravity: 115, z: 36, vzMin: 135, vzMax: 295, shape: 'confetti' });
  for (let k = 0; k < 4; k++) spawnParticles(s, team === 'home' ? 76 : 1204, 155 + k * 140, 26, { colors: pal, speedMin: 95, speedMax: 245, lifeMin: 1.3, lifeMax: 2.5, sizeMin: 5.5, sizeMax: 9, gravity: 92, z: 40, vzMin: 120, vzMax: 245, shape: 'confetti' });
  for (let k = 0; k < 3; k++) spawnParticles(s, (team === 'home' ? 180 : 720) + k * 155, 76, 18, { colors: pal, speedMin: 60, speedMax: 185, lifeMin: 1.1, lifeMax: 2.2, sizeMin: 5, sizeMax: 8.5, gravity: 95, z: 34, vzMin: 100, vzMax: 220, shape: 'confetti' });
}

export function updateParticles(s, dt) {
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const pt = s.particles[i];
    if ((pt.life -= dt) <= 0) { s.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vz -= pt.gravity * dt; pt.z += pt.vz * dt;
    if (pt.z < 0) { pt.z = 0; pt.vz = -pt.vz * 0.35; pt.vx *= 0.68; pt.vy *= 0.68; }
    pt.rot += pt.vrot * dt;
  }
}

export function createAudio() {
  let ctx = null, buf = null, muted = false;
  const ensure = () => {
    if (muted) return null;
    try {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!buf && ctx) {
        const n = Math.floor(ctx.sampleRate * 1.5); buf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = buf.getChannelData(0); let s = 1337;
        for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
      }
      return ctx;
    } catch { return null; }
  };
  const kick = (f0, f1, pk, dur) => {
    const a = ensure(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(pk, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  const noise = (fr, q, pk, dur, atk = 0.01) => {
    const a = ensure(); if (!a || !buf) return;
    const t = a.currentTime, src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(fr, t); f.Q.setValueAtTime(q, t);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(pk, t + atk); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t); src.stop(t + dur + 0.04);
  };
  const whistle = () => {
    const a = ensure(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain();
    o.frequency.setValueAtTime(2860, t); l.frequency.setValueAtTime(34, t); lg.gain.setValueAtTime(95, t);
    l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.025);
    g.gain.setValueAtTime(0.1, t + 0.24); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g); g.connect(a.destination); o.start(t); l.start(t); o.stop(t + 0.36); l.stop(t + 0.36);
  };
  const post = () => {
    const a = ensure(); if (!a) return;
    const t = a.currentTime;
    for (const f of [640, 1020, 1590]) {
      const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.085, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.44);
    }
  };
  function playEvents(fl) {
    if (!fl || muted) return;
    if (fl & SFX_PASS) kick(215, 84, 0.15, 0.09);
    if (fl & SFX_SHOT) { kick(188, 52, 0.24, 0.14); noise(1280, 1.5, 0.08, 0.12); }
    if (fl & SFX_BOUNCE) kick(132, 62, 0.08, 0.07);
    if (fl & SFX_TACKLE) noise(620, 1.1, 0.11, 0.18);
    if (fl & SFX_SAVE) { kick(155, 72, 0.18, 0.11); noise(920, 1.2, 0.12, 0.35, 0.04); }
    if (fl & SFX_POST) post();
    if (fl & SFX_WHISTLE) whistle();
    if (fl & SFX_GOAL) { noise(760, 0.85, 0.24, 1.45, 0.07); noise(1680, 1.35, 0.13, 1.15, 0.05); kick(195, 50, 0.23, 0.16); }
  }
  return { unlock: ensure, playEvents, toggleMute: () => (muted = !muted), isMuted: () => muted };
}
