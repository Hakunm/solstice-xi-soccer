// Solstice XI entry point & fixed-timestep 60 Hz match loop.
// Wires modular simulation, input, procedural Web Audio, broadcast renderer, and ?shot= capture mode.

import { DIFFICULTIES, FORMATIONS, MODES, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './crowdAndAudio.js';
import { createInput } from './input.js';
import { createMatch, PHASE_FULLTIME, resetMatch, stepMatch } from './matchState.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './hudRenderer.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const parsedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(parsedSeed) ? parsedSeed : 42;

const canvas = document.getElementById('pitch');
const announcer = document.getElementById('announcer');
const matchState = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const announce = (msg) => { if (announcer) announcer.textContent = msg; };

function runScreenshotMode(name) {
  const staged = stageShot(name, matchState);
  let frames = 0;
  function paint() {
    renderer.draw(matchState, staged.screen, null, true);
    if (++frames < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runInteractiveGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE, acc = 0, lastTs = performance.now();
  resetMatch(matchState, { modeIndex: 0, difficultyIndex: 1, formationIndex: 0 });

  function kickOff(opts = {}) {
    audio.unlock();
    resetMatch(matchState, {
      modeIndex: opts.modeIndex ?? matchState.modeIndex,
      difficultyIndex: opts.difficultyIndex ?? matchState.difficultyIndex,
      formationIndex: opts.formationIndex ?? matchState.formationIndex,
      cupRound: opts.cupRound ?? 0,
    });
    acc = 0; screen = SCREEN_PLAY; input.clearStepEdges();
    announce(`Kickoff: ${TEAMS.home.name} vs ${matchState.awayClub.name}, ${MODES[matchState.modeIndex].label}, ${FORMATIONS[matchState.formationIndex].label}, ${DIFFICULTIES[matchState.difficultyIndex].label}.`);
  }

  function handleMenuButton(hit) {
    if (!hit) return;
    audio.unlock();
    if (hit.action === 'mode') matchState.modeIndex = hit.value;
    else if (hit.action === 'formation') matchState.formationIndex = hit.value;
    else if (hit.action === 'difficulty') matchState.difficultyIndex = hit.value;
    else if (hit.action === 'start') kickOff({ cupRound: 0 });
    else if (hit.action === 'resume') { screen = SCREEN_PLAY; input.clearStepEdges(); announce('Match resumed.'); }
    else if (hit.action === 'restart') kickOff({ cupRound: matchState.cupRound });
    else if (hit.action === 'next_cup') kickOff({ cupRound: matchState.cupRound + 1 });
    else if (hit.action === 'mute') announce(audio.toggleMute() ? 'Audio muted.' : 'Audio enabled.');
    else if (hit.action === 'menu') {
      screen = SCREEN_TITLE;
      resetMatch(matchState, { modeIndex: matchState.modeIndex, difficultyIndex: matchState.difficultyIndex, formationIndex: matchState.formationIndex });
      input.clearStepEdges(); announce('Main menu.');
    }
  }

  function handleMetaInputs() {
    const meta = input.consumeMetaActions();
    if (meta.mute) announce(audio.toggleMute() ? 'Audio muted.' : 'Audio enabled.');
    if (screen === SCREEN_TITLE || screen === SCREEN_PAUSED || screen === SCREEN_FULLTIME) {
      if (meta.click) { const hit = renderer.hitTestButton(meta.click); if (hit) { handleMenuButton(hit); return; } }
      if (screen === SCREEN_TITLE && meta.confirm) kickOff({ cupRound: 0 });
      else if (screen === SCREEN_PAUSED && (meta.pause || meta.confirm)) { screen = SCREEN_PLAY; input.clearStepEdges(); announce('Match resumed.'); }
      else if (screen === SCREEN_FULLTIME && meta.confirm) {
        const advance = matchState.modeIndex === 2 && matchState.scoreHome > matchState.scoreAway && matchState.cupRound < 2;
        kickOff({ cupRound: advance ? matchState.cupRound + 1 : 0 });
      }
      return;
    }
    if (screen === SCREEN_PLAY && meta.pause) { screen = SCREEN_PAUSED; input.clearStepEdges(); announce('Match paused.'); }
  }

  function tickSimulation() {
    if (screen === SCREEN_TITLE) { stepMatch(matchState, null, STEP, true); return; }
    if (screen !== SCREEN_PLAY) return;
    const sfx = stepMatch(matchState, input.sampleMatchControls(matchState.players[matchState.controlledId]), STEP, false);
    if (sfx) audio.playEvents(sfx);
    if (matchState.phase === PHASE_FULLTIME) {
      screen = SCREEN_FULLTIME;
      announce(`Full time. ${TEAMS.home.name} ${matchState.scoreHome}, ${matchState.awayClub.name} ${matchState.scoreAway}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min((now - lastTs) / 1000, 0.25); lastTs = now;
    handleMetaInputs();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (acc >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) { tickSimulation(); acc -= STEP; }
    } else acc = 0;
    renderer.draw(matchState, screen, input.getPointer(), audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Match paused.'); }
  });
  announce('Solstice XI ready. Press Enter or click Kick Off to start.');
  requestAnimationFrame(frame);
}

if (shotName) runScreenshotMode(shotName);
else runInteractiveGame();
