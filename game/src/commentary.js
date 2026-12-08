// Live broadcast commentary engine & 90-minute match-clock formatter.

import { MATCH_RULES, TEAMS } from './config.js';

export function formatMatchClock(sec, full = MATCH_RULES.fullDuration) {
  const sc = Math.max(0, Math.min(5400, (sec / full) * 5400));
  return `${String(Math.floor(sc / 60)).padStart(2, '0')}:${String(Math.floor(sc % 60)).padStart(2, '0')}`;
}

export const formatMatchMinute = (sec, full = MATCH_RULES.fullDuration) => `${Math.max(1, Math.min(90, Math.round((sec / full) * 90)))}'`;

export const createCommentaryState = () => ({ text: 'SOLSTICE CUP FINAL underway under the floodlights at Solaris Arena!', tone: 'live', timer: 4.5, priority: 1 });

export function pushCommentary(s, text, tone = 'live', duration = 3.8, priority = 2) {
  if (!s.commentary) s.commentary = createCommentaryState();
  if (s.commentary.timer > 0.4 && priority < s.commentary.priority) return;
  Object.assign(s.commentary, { text, tone, timer: duration, priority });
}

export function updateLiveCommentary(s, dt) {
  if (s.commentary && s.commentary.timer > 0 && (s.commentary.timer = Math.max(0, s.commentary.timer - dt)) === 0) s.commentary.priority = 0;
}

export function commentOnEvent(s, kind, i = {}) {
  const club = i.team === 'away' ? s.awayClub.name : TEAMS.home.name, pn = i.playerName ?? 'SORA';
  const map = {
    kickoff: [`${TEAMS.home.name} vs ${s.awayClub.name} — floodlit 7v7 action is underway!`, 'live', 3.4, 2],
    through: [`${pn} threads a curved through-ball behind the line for ${i.targetName ?? 'the runner'}!`, 'tactic', 2.8, 2],
    press: [`High-press trap sprung by ${pn} — ${club} win possession high up the pitch!`, 'tactic', 2.9, 2],
    shot: [`${pn} unleashes a ${i.power > 0.78 ? 'blistering rising curler' : i.chip ? 'delicate lofted chip' : 'driven strike'} toward the far corner!`, 'drama', 2.6, 3],
    save: [`WHAT A SAVE! ${pn} stretches full length to tip it away!`, 'drama', 3.0, 4],
    post: [`OFF THE WOODWORK! The crossbar rattles from a thunderous effort!`, 'drama', 2.9, 4],
    goal: [`GOAL! ${pn} bends an unstoppable ${i.speedKmh ?? 104} km/h finish into the top corner!`, 'goal', 4.6, 5],
    sub: [`FRESH LEGS: #${i.inNumber} ${i.inName} replaces #${i.outNumber} ${i.outName} — instant energy boost!`, 'sub', 3.6, 4],
    setpiece: [`${i.label} for ${club} — runners attack the six-yard box!`, 'tactic', 2.8, 3],
    replay: [`INSTANT REPLAY · 0.5x — watch that rising arc bend past the diving keeper!`, 'replay', 3.5, 5],
    penalty_start: [`PENALTY SHOOTOUT! Aim corner + charge strike, then dive to deny ${s.awayClub.code}!`, 'drama', 4.5, 5],
    penalty_goal: [`CLINICAL PENALTY! ${pn} rifles it into the side netting!`, 'goal', 2.8, 4],
    penalty_save: [`DENIED! Huge diving penalty stop swings the shootout!`, 'drama', 2.8, 4],
  };
  if (map[kind]) pushCommentary(s, ...map[kind]);
}
