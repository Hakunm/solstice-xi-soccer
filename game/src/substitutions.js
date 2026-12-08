// Tactical bench substitutions ([B]): swaps fatigued starters for fresh-legs impact subs.

import { PITCH } from './config.js';
import { commentOnEvent } from './commentary.js';
import { SFX_WHISTLE, spawnParticles } from './crowdAndAudio.js';
import { STAMINA } from './stamina.js';

export const BENCH_ROSTER = [
  { number: 12, name: 'KAIRA', role: 'RW', hair: '#1e1b4b', skin: '#e8b896' },
  { number: 15, name: 'NIKO', role: 'CM', hair: '#3f2a1d', skin: '#c68642' },
  { number: 18, name: 'ZARI', role: 'ST', hair: '#111827', skin: '#8d5524' },
];

export const createBenchState = () => ({ available: BENCH_ROSTER.map((s) => ({ ...s })), used: 0, maxSubs: BENCH_ROSTER.length, subGoals: 0, subRecoveries: 0, lastSub: null });

export function recommendTiredStarter(s) {
  let worst = null, low = Infinity;
  for (const p of s.players) if (p.team === 'home' && p.role !== 'GK' && !p.isSub && p.stamina < low) { low = p.stamina; worst = p; }
  return worst;
}

export const isSubRecommended = (s) => Boolean(s.bench?.available.length && (recommendTiredStarter(s)?.stamina ?? 100) < 76);
export const applyFreshLegsBonus = (p) => (p.freshLegsTimer > 0 ? 1.11 : 1.0);

export function performSubstitution(s, targetId = null) {
  if (!s.bench?.available.length) return 0;
  let out = targetId !== null ? s.players[targetId] : null;
  if (!out || out.team !== 'home' || out.role === 'GK') out = recommendTiredStarter(s);
  if (!out) return 0;
  let idx = s.bench.available.findIndex((b) => b.role === out.role); if (idx < 0) idx = 0;
  const inc = s.bench.available.splice(idx, 1)[0], outN = out.number, outNm = out.name;
  Object.assign(out, { number: inc.number, name: inc.name, hair: inc.hair, skin: inc.skin, stamina: STAMINA.max, exhausted: false, breathTimer: 0, isSub: true, freshLegsTimer: 20 });
  s.bench.used += 1; s.bench.lastSub = { inNumber: inc.number, inName: inc.name, outNumber: outN, outName: outNm };
  s.noticeText = `SUB: #${inc.number} ${inc.name} ON FOR #${outN} ${outNm}`; s.noticeTimer = 2;
  commentOnEvent(s, 'sub', s.bench.lastSub);
  spawnParticles(s, out.x, Math.min(PITCH.bottom - 8, out.y), 14, { colors: ['#4ade80', '#fbbf24', '#fff'], speedMin: 45, speedMax: 135, lifeMin: 0.3, lifeMax: 0.65, sizeMin: 2.5, sizeMax: 5, gravity: 150, z: 4, vzMin: 40, vzMax: 115, shape: 'spark' });
  return SFX_WHISTLE;
}
