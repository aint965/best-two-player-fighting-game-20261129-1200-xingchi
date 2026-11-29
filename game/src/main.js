// main.js — boot and the one loop. Title -> select -> fight -> end, with fixed 1/60s
// steps, hitstop-aware pacing, and the ?shot= staging scenes for screenshots.
// Exposes window.__TIDEFANG__ for automated play-testing (state, input, match).
import { STEP, FIGHTERS, AI_LEVELS } from './config.js';
import { createRandom } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, SCREEN_TITLE, SCREEN_SELECT, SCREEN_FIGHT, SCREEN_END } from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = createAudio();
const match = createMatch(random, audio);
const renderer = createRenderer(canvas);
const input = createInput();
match.select = { p1: 'kai', p2: 'moro', p1Ready: false, p2Ready: false };

function announce(message) { status.textContent = message; }

function runShot(name) {
  const scene = stageShot(name, match, input, audio);
  let painted = 0;
  function paint() {
    renderer.draw(match, 1 / 60);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  const MAX_FRAME = 0.25;

  function toSelect() {
    match.state.screen = SCREEN_SELECT;
    match.select = { p1: 'kai', p2: 'moro', p1Ready: false, p2Ready: false };
    input.clearBuffers();
    announce('Choose your fighter. Player 1: A D to choose, F to confirm. Player 2: arrows to choose, comma to confirm.');
  }
  function confirmSelect(who) {
    const sel = match.select;
    if (who === 'p1' && !sel.p1Ready) { sel.p1Ready = true; audio.select(); }
    if (who === 'p2' && !sel.p2Ready) { sel.p2Ready = true; audio.select(); }
    if (sel.p1Ready && sel.p2Ready) {
      match.state.p1Def = sel.p1;
      match.state.p2Def = sel.p2;
      match.startMatch(match.select.mode || '2p', match.select.aiLevel || 1);
      announce('Fight! Round 1.');
    }
  }
  function cycleSelect(who, dir) {
    const sel = match.select;
    const ids = Object.keys(FIGHTERS);
    const cur = who === 'p1' ? sel.p1 : sel.p2;
    const next = ids[(ids.indexOf(cur) + dir + ids.length) % ids.length];
    if (who === 'p1') sel.p1 = next; else sel.p2 = next;
    audio.select();
  }

  function handleUi() {
    const keys = input.takeUi();
    const screen = match.state.screen;
    for (const k of keys) {
      if (screen === SCREEN_TITLE) {
        if (k === 'confirm') { match.select.mode = '2p'; toSelect(); }
        else if (k === 'ai1' || k === 'ai2' || k === 'ai3') {
          match.select.mode = 'ai';
          match.select.aiLevel = Number(k.slice(2)) - 1;
          toSelect();
        }
      } else if (screen === SCREEN_SELECT) {
        if (k === 'confirm') confirmSelect('p1');
      } else if (screen === SCREEN_END) {
        if (k === 'rematch') { match.state.p1Def = match.select.p1; match.state.p2Def = match.select.p2; match.startMatch(match.select.mode || '2p', match.select.aiLevel || 1); }
        else if (k === 'confirm') { match.state.screen = SCREEN_TITLE; }
      }
    }
    // Select-screen steering comes from the buffered named actions.
    if (screen === SCREEN_SELECT) {
      if (input.consume('p1', 'left')) cycleSelect('p1', -1);
      if (input.consume('p1', 'right')) cycleSelect('p1', 1);
      if (input.consume('p1', 'jab')) confirmSelect('p1');
      if (input.consume('p2', 'left')) cycleSelect('p2', -1);
      if (input.consume('p2', 'right')) cycleSelect('p2', 1);
      if (input.consume('p2', 'jab')) confirmSelect('p2');
    }
    if (screen === SCREEN_FIGHT && match.state.phase === 'fight') {
      // Mute toggle is a nicety; keep it out of the fight keys.
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleUi();
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      match.step(STEP, input);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    renderer.draw(match, Math.min(0.05, (now - last) / 1000 + STEP));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) input.clearBuffers();
  });
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    audio.startDrone();
    const screen = match.state.screen;
    if (screen === SCREEN_TITLE) { match.select.mode = '2p'; toSelect(); }
    else if (screen === SCREEN_END) match.state.screen = SCREEN_TITLE;
  });

  // Play-test hook: the audit driver reads state and injects named actions through this.
  window.__TIDEFANG__ = {
    match, input, audio,
    screen: () => match.state.screen,
    phase: () => match.state.phase,
    hp: () => [match.state.p1 ? match.state.p1.f.hp : -1, match.state.p2 ? match.state.p2.f.hp : -1],
    positions: () => [match.state.p1 ? match.state.p1.f.x : -1, match.state.p2 ? match.state.p2.f.x : -1],
    startMatch: (mode, aiLevel) => { match.state.p1Def = 'kai'; match.state.p2Def = 'moro'; match.startMatch(mode, aiLevel); },
    selectAndStart: (mode, aiLevel) => { match.select.mode = mode; match.select.aiLevel = aiLevel; match.state.p1Def = 'kai'; match.state.p2Def = 'moro'; match.startMatch(mode, aiLevel); },
  };

  announce('Tide Fang: Reef Duel. Press Enter for two players, or 1, 2, 3 to fight the CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
