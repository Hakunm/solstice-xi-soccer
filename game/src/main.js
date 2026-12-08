// Solstice XI entry point & fixed-timestep 60 Hz match loop.
// Wires modular simulation, input, procedural Web Audio, broadcast renderer, and ?shot= capture mode.

import { DIFFICULTIES, FORMATIONS, MODES, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './crowdAndAudio.js';
import { createInput } from './input.js';
import { createMatch, PHASE_FULLTIME, resetMatch, stepMatch } from './matchState.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './hudRenderer.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search), shotName = params.get('shot');
const ps = Number.parseInt(params.get('seed') ?? '', 10), seed = Number.isInteger(ps) ? ps : 42;
const canvas = document.getElementById('pitch'), announcer = document.getElementById('announcer');
const matchState = createMatch(createRandom(seed)), renderer = createRenderer(canvas), audio = createAudio();
const announce = (msg) => { if (announcer) announcer.textContent = msg; };

if (shotName) {
  const staged = stageShot(shotName, matchState);
  let f = 0;
  const paint = () => { renderer.draw(matchState, staged.screen, null, true); if (++f < 2) requestAnimationFrame(paint); else window.__shotReady = true; };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE, acc = 0, lastTs = performance.now();
  resetMatch(matchState, { modeIndex: 0, difficultyIndex: 1, formationIndex: 0 });

  const kickOff = (o = {}) => {
    audio.unlock();
    resetMatch(matchState, { modeIndex: o.modeIndex ?? matchState.modeIndex, difficultyIndex: o.difficultyIndex ?? matchState.difficultyIndex, formationIndex: o.formationIndex ?? matchState.formationIndex, cupRound: o.cupRound ?? 0 });
    acc = 0; screen = SCREEN_PLAY; input.clearStepEdges();
    announce(`Kickoff: ${TEAMS.home.name} vs ${matchState.awayClub.name}, ${MODES[matchState.modeIndex].label}, ${FORMATIONS[matchState.formationIndex].label}, ${DIFFICULTIES[matchState.difficultyIndex].label}.`);
  };

  const handleBtn = (h) => {
    if (!h) return;
    audio.unlock();
    if (h.action === 'mode') matchState.modeIndex = h.value;
    else if (h.action === 'formation') matchState.formationIndex = h.value;
    else if (h.action === 'difficulty') matchState.difficultyIndex = h.value;
    else if (h.action === 'start') kickOff({ cupRound: 0 });
    else if (h.action === 'resume') { screen = SCREEN_PLAY; input.clearStepEdges(); announce('Match resumed.'); }
    else if (h.action === 'restart') kickOff({ cupRound: matchState.cupRound });
    else if (h.action === 'next_cup') kickOff({ cupRound: matchState.cupRound + 1 });
    else if (h.action === 'penalties') kickOff({ modeIndex: 3, cupRound: matchState.cupRound });
    else if (h.action === 'mute') announce(audio.toggleMute() ? 'Audio muted.' : 'Audio enabled.');
    else if (h.action === 'menu') { screen = SCREEN_TITLE; resetMatch(matchState, { modeIndex: matchState.modeIndex, difficultyIndex: matchState.difficultyIndex, formationIndex: matchState.formationIndex }); input.clearStepEdges(); announce('Main menu.'); }
  };

  const handleMeta = () => {
    const m = input.consumeMetaActions();
    if (m.mute) announce(audio.toggleMute() ? 'Audio muted.' : 'Audio enabled.');
    if (screen === SCREEN_TITLE || screen === SCREEN_PAUSED || screen === SCREEN_FULLTIME) {
      if (m.click) { const h = renderer.hitTestButton(m.click); if (h) { handleBtn(h); return; } }
      if (screen === SCREEN_TITLE && m.confirm) kickOff({ cupRound: 0 });
      else if (screen === SCREEN_PAUSED && (m.pause || m.confirm)) { screen = SCREEN_PLAY; input.clearStepEdges(); announce('Match resumed.'); }
      else if (screen === SCREEN_FULLTIME && m.confirm) kickOff({ cupRound: matchState.modeIndex === 2 && matchState.scoreHome > matchState.scoreAway && matchState.cupRound < 2 ? matchState.cupRound + 1 : 0 });
    } else if (screen === SCREEN_PLAY && m.pause) { screen = SCREEN_PAUSED; input.clearStepEdges(); announce('Match paused.'); }
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    acc += Math.min((now - lastTs) / 1000, 0.25); lastTs = now;
    handleMeta();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (acc >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_TITLE) stepMatch(matchState, null, STEP, true);
        else {
          const sfx = stepMatch(matchState, input.sampleMatchControls(matchState.players[matchState.controlledId]), STEP, false);
          if (sfx) audio.playEvents(sfx);
          if (matchState.phase === PHASE_FULLTIME) { screen = SCREEN_FULLTIME; announce(`Full time. ${TEAMS.home.name} ${matchState.scoreHome}, ${matchState.awayClub.name} ${matchState.scoreAway}.`); }
        }
        acc -= STEP;
      }
    } else acc = 0;
    renderer.draw(matchState, screen, input.getPointer(), audio.isMuted());
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Match paused.'); } });
  announce('Solstice XI ready. Press Enter or click Kick Off to start.');
  requestAnimationFrame(frame);
}
