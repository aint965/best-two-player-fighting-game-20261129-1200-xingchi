// shots.js — the four dossier screenshot scenes behind ?shot=start|select|special|end.
// Each stages the real game (no mock pixels): title, character select, a mid-fight frame
// with BOTH specials in flight plus a combo callout, and a KO with the loser down and the
// winner banner. Deterministic for a fixed seed.
import { STEP, FIGHTERS } from './config.js';
import { SCREEN_TITLE, SCREEN_SELECT, SCREEN_FIGHT, SCREEN_END } from './game.js';

function fightFrames(match, input, n) {
  for (let i = 0; i < n; i += 1) match.step(STEP, input);
}

export function stageShot(name, match, input, audio) {
  const s = match.state;
  if (name === 'select') {
    s.screen = SCREEN_SELECT;
    match.select = { p1: 'kai', p2: 'moro', p1Ready: true, p2Ready: false };
    return { screen: SCREEN_SELECT };
  }
  if (name === 'start') {
    s.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    // Real fight: walk in, trade blows, then both fire specials at once.
    match.startMatch('2p', 1);
    s.phase = 'fight'; s.phaseT = 0; s.banner = '';
    // Walk toward each other.
    input.injectHeld('p1', 'right', true);
    input.injectHeld('p2', 'left', true);
    fightFrames(match, input, 45);
    input.injectHeld('p1', 'right', false);
    input.injectHeld('p2', 'left', false);
    // Trade jabs/kicks so a combo + callout + damage numbers exist.
    input.inject('p1', 'jab'); fightFrames(match, input, 12);
    input.inject('p1', 'kick'); fightFrames(match, input, 18);
    input.inject('p2', 'jab'); fightFrames(match, input, 12);
    input.inject('p1', 'jab'); fightFrames(match, input, 14);
    // Both specials: separate the fighters first so both projectiles read
    // mid-flight instead of detonating at point-blank, then capture early.
    // 480px apart, captured after 8 frames: the wave (~112px wide) and the
    // boulder (~104px) keep clear water between them, and the boulder has
    // travelled clear of MORO's extended fist. Old trade callouts are cleared
    // first — the faded FIRST HIT! / COUNTER! stack used to print over each
    // other — and two fresh callouts name the clash.
    s.p1.f.meter = 100; s.p2.f.meter = 100;
    s.p1.f.x = 400; s.p2.f.x = 880;
    s.p1.f.facing = 1; s.p2.f.facing = -1;
    match.fx.callouts.length = 0;
    input.inject('p1', 'special');
    input.inject('p2', 'special');
    fightFrames(match, input, 8);
    match.fx.callout('TIDE SURGE!', '#37e6ff');
    match.fx.callout('CORAL QUAKE!', '#ff9a3d');
    return { screen: SCREEN_FIGHT };
  }
  // end: real fight driven to a KO — step P1 back into range before every kick,
  // or the pushback carries P2 out of reach and every later kick whiffs.
  match.startMatch('2p', 1);
  s.phase = 'fight'; s.phaseT = 0; s.banner = '';
  input.injectHeld('p1', 'right', true);
  fightFrames(match, input, 40);
  input.injectHeld('p1', 'right', false);
  s.p2.f.hp = 14;
  for (let round = 0; round < 12 && s.phase !== 'roundEnd'; round += 1) {
    s.p1.f.x = s.p2.f.x - 100;
    s.p1.f.facing = 1;
    input.inject('p1', 'kick');
    fightFrames(match, input, 26);
    if (s.phase === 'roundEnd') break;
    s.p1.f.x = s.p2.f.x - 100;
    input.inject('p1', 'jab');
    fightFrames(match, input, 12);
  }
  // Let the round-end banner settle into view — and let the final damage
  // numbers fade first (0.9s life): at 30 frames two stray "9"s still floated
  // beside the winner's head. 50 frames clears them while the banner is still
  // at full alpha (its fade only starts at phaseT 1.6s).
  fightFrames(match, input, 50);
  if (s.phase === 'matchEnd' || s.phase === 'roundEnd') return { screen: SCREEN_FIGHT };
  return { screen: SCREEN_FIGHT };
}
