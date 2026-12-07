// Procedural Web Audio stadium soundscape & stadium celebration particle system.
// Synthesizes ball kicks, rising strikes, crossbar clangs, whistles, diving saves,
// and roaring crowds, plus turf-spray, net-spark, and supporter confetti bursts.

import { PITCH, TEAMS } from './config.js';

export const SFX_NONE = 0, SFX_PASS = 1, SFX_SHOT = 2, SFX_POST = 4;
export const SFX_GOAL = 8, SFX_WHISTLE = 16, SFX_TACKLE = 32, SFX_SAVE = 64, SFX_BOUNCE = 128;

export function spawnParticles(state, x, y, count, opts) {
  const {
    colors = ['#ffffff'], speedMin = 40, speedMax = 160, lifeMin = 0.35, lifeMax = 0.9,
    sizeMin = 2.5, sizeMax = 5.5, gravity = 160, z = 4, vzMin = 40, vzMax = 140, shape = 'circle',
  } = opts;
  for (let i = 0; i < count; i++) {
    const a = state.rng.range(0, Math.PI * 2), spd = state.rng.range(speedMin, speedMax);
    state.particles.push({
      x, y, z, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: state.rng.range(vzMin, vzMax),
      life: state.rng.range(lifeMin, lifeMax), maxLife: lifeMax, size: state.rng.range(sizeMin, sizeMax),
      color: state.rng.pick(colors), gravity, shape, rot: state.rng.range(0, Math.PI * 2), vrot: state.rng.range(-9, 9),
    });
  }
  if (state.particles.length > 340) state.particles.splice(0, state.particles.length - 340);
}

export function spawnGoalCelebrationBursts(state, scoringTeam) {
  const palette = scoringTeam === 'home' ? TEAMS.home.crowdColors : state.awayClub.crowdColors;
  const gx = scoringTeam === 'home' ? PITCH.right + 14 : PITCH.left - 14;
  spawnParticles(state, gx, state.ball.y, 28, { colors: ['#ffffff', '#fef08a', '#fbbf24', '#fb7185'], speedMin: 95, speedMax: 290, lifeMin: 0.45, lifeMax: 1.05, sizeMin: 3, sizeMax: 6.5, gravity: 190, z: Math.max(20, state.ball.z), vzMin: 90, vzMax: 240, shape: 'spark' });
  spawnParticles(state, gx, state.ball.y, 58, { colors: palette, speedMin: 80, speedMax: 265, lifeMin: 1.2, lifeMax: 2.4, sizeMin: 5.5, sizeMax: 9.5, gravity: 115, z: 36, vzMin: 135, vzMax: 295, shape: 'confetti' });
  const standX = scoringTeam === 'home' ? 76 : 1204;
  for (let k = 0; k < 4; k++) {
    spawnParticles(state, standX, 155 + k * 140, 26, { colors: palette, speedMin: 95, speedMax: 245, lifeMin: 1.3, lifeMax: 2.5, sizeMin: 5.5, sizeMax: 9, gravity: 92, z: 40, vzMin: 120, vzMax: 245, shape: 'confetti' });
  }
  const halfStart = scoringTeam === 'home' ? 180 : 720;
  for (let k = 0; k < 3; k++) {
    spawnParticles(state, halfStart + k * 155, 76, 18, { colors: palette, speedMin: 60, speedMax: 185, lifeMin: 1.1, lifeMax: 2.2, sizeMin: 5, sizeMax: 8.5, gravity: 95, z: 34, vzMin: 100, vzMax: 220, shape: 'confetti' });
  }
}

export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    if ((pt.life -= dt) <= 0) { state.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vz -= pt.gravity * dt; pt.z += pt.vz * dt;
    if (pt.z < 0) { pt.z = 0; pt.vz = -pt.vz * 0.35; pt.vx *= 0.68; pt.vy *= 0.68; }
    pt.rot += pt.vrot * dt;
  }
}

export function createAudio() {
  let ctx = null, noiseBuffer = null, muted = false;

  function ensureContext() {
    if (muted) return null;
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!noiseBuffer && ctx) {
        const len = Math.floor(ctx.sampleRate * 1.5);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let s = 1337;
        for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; data[i] = s / 1073741823.5 - 1; }
      }
      return ctx;
    } catch { return null; }
  }

  function playKick(f0, f1, peak, dur) {
    const a = ensureContext();
    if (!a) return;
    const t = a.currentTime, osc = a.createOscillator(), g = a.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(a.destination); osc.start(t); osc.stop(t + dur + 0.02);
  }

  function playNoise(freq, q, peak, dur, atk = 0.01) {
    const a = ensureContext();
    if (!a || !noiseBuffer) return;
    const t = a.currentTime, src = a.createBufferSource(), flt = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuffer; flt.type = 'bandpass'; flt.frequency.setValueAtTime(freq, t); flt.Q.setValueAtTime(q, t);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(a.destination); src.start(t); src.stop(t + dur + 0.04);
  }

  function playWhistle() {
    const a = ensureContext();
    if (!a) return;
    const t = a.currentTime, osc = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain(), g = a.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(2860, t);
    lfo.frequency.setValueAtTime(34, t); lg.gain.setValueAtTime(95, t);
    lfo.connect(lg); lg.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.025);
    g.gain.setValueAtTime(0.1, t + 0.24); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(g); g.connect(a.destination); osc.start(t); lfo.start(t); osc.stop(t + 0.36); lfo.stop(t + 0.36);
  }

  function playPostClang() {
    const a = ensureContext();
    if (!a) return;
    const t = a.currentTime;
    for (const f of [640, 1020, 1590]) {
      const osc = a.createOscillator(), g = a.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.085, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      osc.connect(g); g.connect(a.destination); osc.start(t); osc.stop(t + 0.44);
    }
  }

  function playEvents(flags) {
    if (!flags || muted) return;
    if (flags & SFX_PASS) playKick(215, 84, 0.15, 0.09);
    if (flags & SFX_SHOT) { playKick(188, 52, 0.24, 0.14); playNoise(1280, 1.5, 0.08, 0.12); }
    if (flags & SFX_BOUNCE) playKick(132, 62, 0.08, 0.07);
    if (flags & SFX_TACKLE) playNoise(620, 1.1, 0.11, 0.18);
    if (flags & SFX_SAVE) { playKick(155, 72, 0.18, 0.11); playNoise(920, 1.2, 0.12, 0.35, 0.04); }
    if (flags & SFX_POST) playPostClang();
    if (flags & SFX_WHISTLE) playWhistle();
    if (flags & SFX_GOAL) { playNoise(760, 0.85, 0.24, 1.45, 0.07); playNoise(1680, 1.35, 0.13, 1.15, 0.05); playKick(195, 50, 0.23, 0.16); }
  }

  return { unlock: () => ensureContext(), playEvents, toggleMute: () => (muted = !muted), isMuted: () => muted };
}
