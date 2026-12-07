// Solstice XI entry point & fixed-timestep 60 Hz game loop.
// Wires input, match simulation, procedural stadium audio, renderer, and ?shot= capture mode.

import { DIFFICULTIES, MODES, STEP, TEAMS } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, PHASE_FULLTIME, resetMatch, stepMatch } from './match.js';
import { createRandom } from './random.js';
import {
  createRenderer,
  SCREEN_FULLTIME,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME_SECONDS = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const parsedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(parsedSeed) ? parsedSeed : 42;

const canvas = document.getElementById('pitch');
const announcer = document.getElementById('announcer');

const rng = createRandom(seed);
const matchState = createMatch(rng);
const renderer = createRenderer(canvas);
const audio = createAudio();

function announce(message) {
  if (announcer) announcer.textContent = message;
}

function runScreenshotMode(name) {
  const staged = stageShot(name, matchState);
  let frames = 0;
  function paint() {
    renderer.draw(matchState, staged.screen, null, true);
    frames += 1;
    if (frames < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runInteractiveGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let lastTimestamp = performance.now();

  // Start background attract demo immediately on Title Screen.
  resetMatch(matchState, { modeIndex: 0, difficultyIndex: 1 });

  function kickOff(opts = {}) {
    audio.unlock();
    resetMatch(matchState, {
      modeIndex: opts.modeIndex ?? matchState.modeIndex,
      difficultyIndex: opts.difficultyIndex ?? matchState.difficultyIndex,
      cupRound: opts.cupRound ?? 0,
    });
    accumulator = 0;
    screen = SCREEN_PLAY;
    input.clearStepEdges();
    announce(
      `Kickoff: ${TEAMS.home.name} versus ${matchState.awayClub.name}, ${MODES[matchState.modeIndex].label}, ${DIFFICULTIES[matchState.difficultyIndex].label}.`
    );
  }

  function handleMenuButton(hit) {
    if (!hit) return;
    audio.unlock();
    if (hit.action === 'mode') {
      matchState.modeIndex = hit.value;
    } else if (hit.action === 'difficulty') {
      matchState.difficultyIndex = hit.value;
    } else if (hit.action === 'start') {
      kickOff({ cupRound: 0 });
    } else if (hit.action === 'resume') {
      screen = SCREEN_PLAY;
      input.clearStepEdges();
      announce('Match resumed.');
    } else if (hit.action === 'restart') {
      kickOff({ cupRound: matchState.cupRound });
    } else if (hit.action === 'next_cup') {
      kickOff({ cupRound: matchState.cupRound + 1 });
    } else if (hit.action === 'mute') {
      const muted = audio.toggleMute();
      announce(muted ? 'Audio muted.' : 'Audio enabled.');
    } else if (hit.action === 'menu') {
      screen = SCREEN_TITLE;
      resetMatch(matchState, { modeIndex: matchState.modeIndex, difficultyIndex: matchState.difficultyIndex });
      input.clearStepEdges();
      announce('Main menu.');
    }
  }

  function handleMetaInputs() {
    const meta = input.consumeMetaActions();
    if (meta.mute) {
      const muted = audio.toggleMute();
      announce(muted ? 'Audio muted.' : 'Audio enabled.');
    }

    if (screen === SCREEN_TITLE) {
      if (meta.click) {
        const hit = renderer.hitTestButton(meta.click);
        if (hit) {
          handleMenuButton(hit);
          return;
        }
      }
      if (meta.confirm) {
        kickOff({ cupRound: 0 });
      }
      return;
    }

    if (screen === SCREEN_PAUSED) {
      if (meta.click) {
        const hit = renderer.hitTestButton(meta.click);
        if (hit) {
          handleMenuButton(hit);
          return;
        }
      }
      if (meta.pause || meta.confirm) {
        screen = SCREEN_PLAY;
        input.clearStepEdges();
        announce('Match resumed.');
      }
      return;
    }

    if (screen === SCREEN_FULLTIME) {
      if (meta.click) {
        const hit = renderer.hitTestButton(meta.click);
        if (hit) {
          handleMenuButton(hit);
          return;
        }
      }
      if (meta.confirm) {
        const won = matchState.scoreHome > matchState.scoreAway;
        const canAdvanceCup = matchState.modeIndex === 2 && won && matchState.cupRound < 2;
        kickOff({ cupRound: canAdvanceCup ? matchState.cupRound + 1 : 0 });
      }
      return;
    }

    if (screen === SCREEN_PLAY && meta.pause) {
      screen = SCREEN_PAUSED;
      input.clearStepEdges();
      announce('Match paused.');
    }
  }

  function tickSimulation() {
    if (screen === SCREEN_TITLE) {
      stepMatch(matchState, null, STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;

    const controlled = matchState.players[matchState.controlledId];
    const controls = input.sampleMatchControls(controlled);
    const sfx = stepMatch(matchState, controls, STEP, false);
    if (sfx) audio.playEvents(sfx);

    if (matchState.phase === PHASE_FULLTIME) {
      screen = SCREEN_FULLTIME;
      announce(
        `Full time. ${TEAMS.home.name} ${matchState.scoreHome}, ${matchState.awayClub.name} ${matchState.scoreAway}.`
      );
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - lastTimestamp) / 1000, MAX_FRAME_SECONDS);
    lastTimestamp = now;

    handleMetaInputs();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        tickSimulation();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(matchState, screen, input.getPointer(), audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Match paused.');
    }
  });

  announce('Solstice XI ready. Press Enter or click Kick Off to start.');
  requestAnimationFrame(frame);
}

if (shotName) runScreenshotMode(shotName);
else runInteractiveGame();
