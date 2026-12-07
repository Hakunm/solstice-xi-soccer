// Procedural Web Audio stadium soundscape: leather ball kicks, rising strikes,
// crossbar clangs, referee whistles, diving saves, and reactive stadium crowd roar.

import {
  SFX_BOUNCE,
  SFX_GOAL,
  SFX_PASS,
  SFX_POST,
  SFX_SAVE,
  SFX_SHOT,
  SFX_TACKLE,
  SFX_WHISTLE,
} from './match.js';

export function createAudio() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!noiseBuffer && ctx) {
        const length = Math.floor(ctx.sampleRate * 1.5);
        noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let seed = 1337;
        for (let i = 0; i < length; i++) {
          seed = (seed * 16807) % 2147483647;
          data[i] = (seed / 1073741823.5) - 1;
        }
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function playKick(freqStart, freqEnd, gainPeak, duration) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(filterFreq, q, gainPeak, duration, attack = 0.01) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
    src.stop(now + duration + 0.04);
  }

  function playWhistle() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    const gain = audio.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2860, now);
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    gain.gain.setValueAtTime(0.1, now + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.36);
    lfo.stop(now + 0.36);
  }

  function playPostClang() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    for (const freq of [640, 1020, 1590]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    }
  }

  function playGoalRoar() {
    playNoiseBurst(780, 0.9, 0.22, 1.4, 0.08);
    playNoiseBurst(1650, 1.4, 0.12, 1.1, 0.05);
    playKick(190, 52, 0.22, 0.16);
  }

  function playEvents(flags) {
    if (!flags || muted) return;
    if (flags & SFX_PASS) playKick(210, 82, 0.15, 0.09);
    if (flags & SFX_SHOT) {
      playKick(185, 54, 0.24, 0.14);
      playNoiseBurst(1200, 1.5, 0.07, 0.11);
    }
    if (flags & SFX_BOUNCE) playKick(130, 62, 0.08, 0.07);
    if (flags & SFX_TACKLE) playNoiseBurst(620, 1.1, 0.11, 0.18);
    if (flags & SFX_SAVE) {
      playKick(150, 72, 0.18, 0.11);
      playNoiseBurst(920, 1.2, 0.12, 0.35, 0.04);
    }
    if (flags & SFX_POST) playPostClang();
    if (flags & SFX_WHISTLE) playWhistle();
    if (flags & SFX_GOAL) playGoalRoar();
  }

  function unlock() {
    ensureContext();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return {
    unlock,
    playEvents,
    toggleMute,
    isMuted: () => muted,
  };
}
