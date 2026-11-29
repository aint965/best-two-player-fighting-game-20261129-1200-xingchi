// input.js — named actions, never raw key reads in gameplay. Held keys drive movement
// and block; discrete actions (jump, jab, kick, special, dash, confirm) are edge-triggered
// and buffered ~0.15s (10 frames) in game time so a press slightly early still fires,
// consumed once. Buffers clear on screen change / round end.
import { CONTROLS } from './config.js';

export const ACTIONS = ['left', 'right', 'jump', 'block', 'jab', 'kick', 'special'];
const BUFFER_FRAMES = 10;

export function createInput() {
  const held = { p1: new Set(), p2: new Set() };
  const buffers = { p1: {}, p2: {} };
  for (const who of ['p1', 'p2']) for (const a of ACTIONS) buffers[who][a] = 0;
  const codeToAction = new Map();
  for (const who of ['p1', 'p2']) {
    for (const [action, code] of Object.entries(CONTROLS[who])) codeToAction.set(code, { who, action });
  }
  const uiQueue = []; // confirm / difficulty / select keys, consumed by the game loop
  let anyKey = false;
  // Double-tap dash is edge-based: a short key press can fall between two sampled
  // frames, so the tap itself (not the held state) is recorded on keydown.
  const tap = { p1: { dir: 0, time: 0 }, p2: { dir: 0, time: 0 } };
  const pendingDash = { p1: 0, p2: 0 };

  function press(who, action) {
    held[who].add(action);
    if (action !== 'left' && action !== 'right' && action !== 'block') buffers[who][action] = BUFFER_FRAMES;
  }
  function release(who, action) { held[who].delete(action); }

  window.addEventListener('keydown', (event) => {
    anyKey = true;
    const mapped = codeToAction.get(event.code);
    if (mapped) {
      if (!event.repeat) {
        press(mapped.who, mapped.action);
        // Double-tap dash: same direction twice within 300ms queues a dash.
        if (mapped.action === 'left' || mapped.action === 'right') {
          const dir = mapped.action === 'right' ? 1 : -1;
          const nowT = performance.now();
          const prev = tap[mapped.who];
          if (prev.dir === dir && nowT - prev.time < 300) { pendingDash[mapped.who] = dir; prev.time = 0; }
          else { prev.dir = dir; prev.time = nowT; }
        }
      }
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') { if (!event.repeat) uiQueue.push('confirm'); event.preventDefault(); }
    else if (event.code === 'Digit1') uiQueue.push('ai1');
    else if (event.code === 'Digit2') uiQueue.push('ai2');
    else if (event.code === 'Digit3') uiQueue.push('ai3');
    else if (event.code === 'Escape' || event.code === 'KeyP') uiQueue.push('pause');
    else if (event.code === 'KeyR') uiQueue.push('rematch');
  });
  window.addEventListener('keyup', (event) => {
    const mapped = codeToAction.get(event.code);
    if (mapped) release(mapped.who, mapped.action);
  });
  window.addEventListener('blur', () => { held.p1.clear(); held.p2.clear(); });

  return {
    // Held movement: -1 left, 0 still, 1 right (toward/away resolved by the fighter).
    move(who) { return (held[who].has('right') ? 1 : 0) - (held[who].has('left') ? 1 : 0); },
    blocking(who) { return held[who].has('block'); },
    // Consume a buffered discrete action if one is waiting.
    consume(who, action) {
      if (buffers[who][action] > 0) { buffers[who][action] = 0; return true; }
      return false;
    },
    peek(who, action) { return buffers[who][action] > 0; },
    // Consume a queued double-tap dash: 1, -1, or 0 when none is waiting.
    takeDash(who) { const d = pendingDash[who]; pendingDash[who] = 0; return d; },
    tickBuffers() {
      for (const who of ['p1', 'p2']) for (const a of ACTIONS) if (buffers[who][a] > 0) buffers[who][a] -= 1;
    },
    clearBuffers() {
      for (const who of ['p1', 'p2']) for (const a of ACTIONS) buffers[who][a] = 0;
    },
    takeUi() { return uiQueue.splice(0, uiQueue.length); },
    // Test/driver hook: inject a named action without a physical keyboard.
    inject(who, action) { press(who, action); if (action === 'left' || action === 'right' || action === 'block') setTimeout(() => release(who, action), 120); },
    injectHeld(who, action, on) { if (on) held[who].add(action); else held[who].delete(action); },
    anyKeyPressed() { const v = anyKey; anyKey = false; return v; },
  };
}
