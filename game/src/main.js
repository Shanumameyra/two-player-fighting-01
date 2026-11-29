// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and paused; a match inside play
// moves through its rounds itself, and ends on a winner's panel with a rematch.
//
// ?seed=N fixes the match's pattern. ?shot=start|play|special|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_TIMER, PHASE_MATCH } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    return window.localStorage.getItem(RECORD_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(RECORD_KEY, value);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, random);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.resetMatch();
    input.clearPresses();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round 1. Kestrel versus Bramble. Fight.');
  }

  function handleSound(events) {
    if (events & EVENT_KO) audio.ko();
    else if (events & EVENT_HIT) audio.punch();
    else if (events & EVENT_BLOCKED) audio.blocked();
    if (events & EVENT_ROUND) audio.bell();
    if (events & EVENT_MATCH) audio.roundWin();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || world.state.phase === PHASE_MATCH)) {
      audio.unlock();
      startMatch();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const events = world.step(STEP, input.pads, screen === SCREEN_TITLE);
    if (events & EVENT_TIMER) announce('Time up.');
    if (events) handleSound(events);
    if (world.state.phase === PHASE_MATCH) {
      const wins = [world.state.fighters[0].roundsWon, world.state.fighters[1].roundsWon];
      const next = `P1 ${wins[0]} — ${wins[1]} P2`;
      if (next !== record) {
        record = next;
        saveRecord(record);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, record);
  }

  // Leaving the tab pauses a running match rather than letting a round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
