// fighter.js — one fighter: state machine, physics, attacks, block, meter, KO.
// States: idle, walk, dash, jump, block, jab, kick, special, hit, blockstun, ko, win.
// An attack runs startup -> active (one hit lands) -> recovery; frames are 1/60s steps.
import { CANVAS_W, FIGHTER_H, GROUND_Y, WALK_SPEED, DASH_SPEED, JUMP_VELOCITY, GRAVITY, SPECIAL_COST, clamp } from './config.js';

export const FIGHTER_W = 92;

export function createFighter(def, side, x) {
  const f = {
    def, side, x, y: GROUND_Y, vy: 0, facing: side === 1 ? 1 : -1,
    width: FIGHTER_W, height: FIGHTER_H,
    hp: def.health, maxHp: def.health, meter: 25,
    state: 'idle', stateT: 0, attack: null, attackHit: false,
    hitstun: 0, blockstun: 0, onGround: true,
    combo: 0, comboTimer: 0, wins: 0,
    squash: 0, stretch: 0, trail: [], // ghost-trail positions for motion blur on fast moves
    walkPhase: 0, idlePhase: Math.random() * 6,
    dashDir: 0, dashT: 0, lastTapDir: 0, lastTapT: -9,
    airborneAttack: null,
  };

  function setState(s) { f.state = s; f.stateT = 0; }

  function startAttack(kind) {
    const move = def[kind];
    if (kind === 'special' && f.meter < SPECIAL_COST) return false;
    if (kind === 'special') f.meter -= SPECIAL_COST;
    f.attack = { kind, move, frame: 0, fired: false };
    f.attackHit = false;
    setState(kind);
    return true;
  }

  function takeHit(move, attacker, blocked, exact = false) {
    // Chip damage through block: small, never 0, never full.
    // exact: a projectile deals exactly its move's documented damage, with no
    // power scaling (melee hits still scale by the attacker's power).
    const raw = exact ? move.damage : Math.round(move.damage * attacker.def.power);
    const dmg = blocked ? Math.max(1, Math.round(raw * 0.12)) : raw;
    f.hp = Math.max(0, f.hp - dmg);
    f.squash = 1; // hit squash, recovers with an ease
    if (blocked) {
      f.blockstun = Math.max(6, Math.round(move.hitstun * 0.5));
      setState('blockstun');
    } else {
      f.hitstun = move.hitstun;
      setState('hit');
      f.combo = 0;
    }
    f.x += attacker.facing * move.push * (blocked ? 0.35 : 0.55) * 0.16;
    f.x = clamp(f.x, 60, CANVAS_W - 60);
    return { damage: dmg, blocked, ko: f.hp <= 0 };
  }

  // Named-action update. `act` = { move:-1|0|1, jump, block, jab, kick, special, dash }.
  // Returns events for the match: { started:'jab'|'kick'|'special', projectile } etc.
  function update(dt, act, now) {
    const events = {};
    f.stateT += 1;
    f.idlePhase += dt * 2;
    if (f.squash > 0) f.squash = Math.max(0, f.squash - dt * 5);
    if (f.stretch > 0) f.stretch = Math.max(0, f.stretch - dt * 6);
    if (f.comboTimer > 0) { f.comboTimer -= dt; if (f.comboTimer <= 0) f.combo = 0; }
    // Ghost trail: keep the last positions while dashing / attacking for motion blur.
    if (f.state === 'dash' || f.state === 'jab' || f.state === 'kick' || f.state === 'special') {
      f.trail.push({ x: f.x, y: f.y, state: f.state, t: 0.18 });
      if (f.trail.length > 6) f.trail.shift();
    }
    for (const g of f.trail) g.t -= dt;
    f.trail = f.trail.filter((g) => g.t > 0);

    if (f.state === 'ko' || f.state === 'win') return events;

    // Hitstun / blockstun count down in frames, then release.
    if (f.state === 'hit' || f.state === 'blockstun') {
      const left = f.state === 'hit' ? f.hitstun : f.blockstun;
      if (f.stateT >= left) { setState('idle'); }
      return events;
    }

    // Attack timeline.
    if (f.attack) {
      const a = f.attack;
      a.frame += 1;
      const total = a.move.startup + a.move.active + a.move.recovery;
      if (a.frame === a.move.startup + 1 && a.kind === 'special' && !a.fired) {
        a.fired = true;
        events.projectile = { kind: a.kind, damage: a.move.damage, push: a.move.push, hitstun: a.move.hitstun, from: f };
      }
      if (a.frame >= total) { f.attack = null; setState(f.onGround ? 'idle' : 'jump'); }
      // Air attacks keep falling; ground attacks hold position.
      if (!f.onGround) applyGravity(dt);
      return events;
    }

    // Blocking: held, grounded, readable guard pose.
    if (act.block && f.onGround) {
      if (f.state !== 'block') setState('block');
      return events;
    }
    if (f.state === 'block' && !act.block) setState('idle');

    // Jump (edge-triggered by the buffer; consumed only when grounded, so a press
    // slightly before landing still fires instead of being eaten mid-air).
    if (f.onGround && pressed(act.jump)) {
      f.vy = JUMP_VELOCITY;
      f.onGround = false;
      setState('jump');
      events.jumped = true;
    }
    if (!f.onGround) applyGravity(dt);

    // Double-tap dash: a queued edge-tap from input.js, never sampled held state.
    if (act.dash && f.onGround && f.state !== 'dash') {
      f.dashDir = act.dash;
      f.dashT = 0.16;
      setState('dash');
      events.dashed = true;
    }
    if (f.state === 'dash') {
      f.dashT -= dt;
      f.x += f.dashDir * DASH_SPEED * dt;
      f.x = clamp(f.x, 60, CANVAS_W - 60);
      if (f.dashT <= 0) setState('idle');
      return events;
    }

    // Walk (eased: velocity ramps toward target instead of snapping).
    if (act.move !== 0 && f.onGround) {
      f.x += act.move * WALK_SPEED * f.def.speed * dt;
      f.x = clamp(f.x, 60, CANVAS_W - 60);
      f.walkPhase += dt * 11;
      if (f.state !== 'walk') setState('walk');
    } else if (f.state === 'walk') setState('idle');

    // Discrete attacks from the input buffer — consumed here, at the moment the
    // fighter can act, never earlier (a press during a dash or hitstun survives).
    if (f.onGround) {
      if (pressed(act.special) && startAttack('special')) { events.started = 'special'; f.stretch = 1; return events; }
      if (pressed(act.kick) && startAttack('kick')) { events.started = 'kick'; f.stretch = 0.7; return events; }
      if (pressed(act.jab) && startAttack('jab')) { events.started = 'jab'; f.stretch = 0.5; return events; }
    } else if (pressed(act.jab) || pressed(act.kick)) {
      // Jump-in attack: a quick air swipe with the jab's numbers.
      if (!f.airborneAttack) { f.airborneAttack = { kind: 'jab', move: def.jab, frame: 0 }; events.started = 'jab'; }
    }
    return events;
  }

  // A discrete action is either a plain boolean (the AI) or a consume-on-call
  // function (the buffered keyboard input) — both read the same way here.
  function pressed(a) { return typeof a === 'function' ? a() : !!a; }

  function applyGravity(dt) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; f.airborneAttack = null; if (f.state === 'jump') setState('idle'); }
  }

  function resetForRound(x) {
    f.x = x; f.y = GROUND_Y; f.vy = 0; f.onGround = true;
    f.hp = f.maxHp; f.meter = 25; f.combo = 0; f.comboTimer = 0;
    f.attack = null; f.airborneAttack = null; f.trail = [];
    f.squash = 0; f.stretch = 0; f.hitstun = 0; f.blockstun = 0;
    setState('idle');
  }

  return { f, update, takeHit, startAttack, resetForRound, setState };
}
