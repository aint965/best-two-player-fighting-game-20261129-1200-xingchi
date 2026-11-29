// game.js — match flow, rounds, AI, camera, hitstop and trauma. The referee and the
// cameraman: fighters ask it what happened; it never draws a pixel.
import { CANVAS_W, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, ROUND_PALETTES, AI_LEVELS, FIGHTERS, clamp, damp, easeOut } from './config.js';
import { createFighter } from './fighter.js';
import { createParticles } from './particles.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_END = 'end';

export function createMatch(random, audio) {
  const fx = createParticles(random);
  const state = {
    screen: SCREEN_TITLE,
    mode: '2p', // '2p' or 'ai'
    aiLevel: 1,
    p1Def: 'kai', p2Def: 'moro',
    p1: null, p2: null,
    round: 1, wins: [0, 0], timer: ROUND_TIME,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0, banner: '', bannerSub: '',
    hitstop: 0, trauma: 0, slowmo: 1,
    camX: CANVAS_W / 2, camZoom: 1, camTargetZoom: 1,
    time: 0, firstHitDone: false,
    winner: null, loser: null,
    aiCd: 0, aiAct: null, // the CPU only re-decides every reaction interval
  };

  function spawnFighters() {
    const p1 = createFighter(FIGHTERS[state.p1Def], 1, 380);
    const p2 = createFighter(FIGHTERS[state.p2Def], -1, CANVAS_W - 380);
    state.p1 = p1; state.p2 = p2;
  }

  function startMatch(mode, aiLevel) {
    state.mode = mode;
    state.aiLevel = aiLevel;
    state.wins = [0, 0];
    state.round = 1;
    state.screen = SCREEN_FIGHT;
    state.phase = 'intro';
    state.phaseT = 0;
    state.banner = 'ROUND 1';
    state.bannerSub = ROUND_PALETTES[0].name + ' — FIGHT!';
    state.timer = ROUND_TIME;
    state.firstHitDone = false;
    state.winner = null; state.loser = null;
    spawnFighters();
    state.p1.resetForRound(380);
    state.p2.resetForRound(CANVAS_W - 380);
    state.p1.f.facing = 1; state.p2.f.facing = -1;
    audio.round();
  }

  function startRound(n) {
    state.round = n;
    state.phase = 'intro';
    state.phaseT = 0;
    state.banner = 'ROUND ' + n;
    state.bannerSub = ROUND_PALETTES[(n - 1) % ROUND_PALETTES.length].name + ' — FIGHT!';
    state.timer = ROUND_TIME;
    state.p1.resetForRound(380);
    state.p2.resetForRound(CANVAS_W - 380);
    state.p1.f.facing = 1; state.p2.f.facing = -1;
    audio.round();
  }

  function endRound(winnerIdx, byTimeout) {
    const w = winnerIdx === 0 ? state.p1 : state.p2;
    const l = winnerIdx === 0 ? state.p2 : state.p1;
    state.wins[winnerIdx] += 1;
    state.winner = w; state.loser = l;
    state.phase = 'roundEnd';
    state.phaseT = 0;
    state.banner = (w.f.def.name) + ' WINS THE ROUND';
    state.bannerSub = byTimeout ? 'TIME UP — higher health takes it' : 'K.O.!';
    l.setState('ko');
    w.setState('win');
    state.slowmo = 0.25;
    state.trauma = Math.min(1, state.trauma + 0.6);
    audio.ko();
    fx.callout('K.O.!', '#ffd94d');
  }

  function endMatch() {
    state.phase = 'matchEnd';
    state.phaseT = 0;
    state.screen = SCREEN_END;
    const w = state.wins[0] > state.wins[1] ? state.p1 : state.p2;
    state.winner = w;
    state.banner = w.f.def.name + ' WINS THE DUEL';
    state.bannerSub = 'Best of 3 — ' + state.wins[0] + ' : ' + state.wins[1];
  }

  // Resolve one attack's active frames against the other fighter.
  function resolveAttacks(attacker, defender, dt) {
    const a = attacker.f.attack || attacker.f.airborneAttack;
    if (!a || attacker.f.attackHit) return;
    // A special never lands a melee hit: its damage comes only through its
    // projectile (resolveProjectiles). Its range is 9999, so without this the
    // special hit twice — a melee hit at any distance plus the projectile.
    if (a.kind === 'special') return;
    const inActive = a.frame > a.move.startup && a.frame <= a.move.startup + a.move.active;
    if (!inActive) return;
    const reach = a.move.range + (a.kind === 'jab' && !attacker.f.onGround ? 30 : 0);
    const gap = Math.abs(defender.f.x - attacker.f.x);
    const facingRight = defender.f.x > attacker.f.x;
    if (facingRight !== (attacker.f.facing === 1)) return;
    if (gap > reach) return; // ranges are centre-to-centre: jab 115, kick 175, distinct
    const verticalOk = Math.abs(defender.f.y - attacker.f.y) < 190;
    if (!verticalOk) return;
    attacker.f.attackHit = true;
    const blocked = defender.f.state === 'block' || defender.f.state === 'blockstun';
    const res = defender.takeHit(a.move, attacker.f, blocked);
    const hitX = defender.f.x - attacker.f.facing * 40;
    const hitY = GROUND_Y - 130;
    const big = a.kind !== 'jab';
    // Tiered feedback: medium hits vs big hits/KO.
    state.hitstop = big ? 0.11 : 0.05;
    state.trauma = Math.min(1, state.trauma + (big ? 0.55 : 0.3));
    fx.burst(hitX, hitY, blocked ? '#9fd8ff' : attacker.f.def.accent, big ? 22 : 9, big ? 1.4 : 1);
    fx.damageNumber(hitX, hitY - 30, String(res.damage), blocked ? '#9fd8ff' : '#ffffff', big);
    attacker.f.meter = Math.min(100, attacker.f.meter + a.move.meter);
    defender.f.meter = Math.min(100, defender.f.meter + 4);
    if (blocked) {
      audio.block();
      fx.callout('BLOCKED', '#9fd8ff');
    } else {
      audio.hit(big ? 1 : 0.4);
      attacker.f.combo += 1;
      attacker.f.comboTimer = 2.2;
      if (!state.firstHitDone) { state.firstHitDone = true; fx.callout('FIRST HIT!', '#ffd94d'); }
      else if (attacker.f.combo >= 3) fx.callout('COMBO x' + attacker.f.combo + '!', attacker.f.def.accent);
      else if (defender.f.state === 'hit' && defender.f.hitstun > 0) fx.callout('COUNTER!', '#ff8a5c');
    }
    if (res.ko) endRound(attacker === state.p1 ? 0 : 1, false);
  }

  function resolveProjectiles() {
    for (let i = fx.projectiles.length - 1; i >= 0; i -= 1) {
      const p = fx.projectiles[i];
      const defender = p.owner === state.p1.f ? state.p2 : state.p1;
      if (defender.f.state === 'ko') continue;
      const gap = Math.abs(defender.f.x - p.x);
      if (gap < 70 && Math.abs(defender.f.y - GROUND_Y) < 200) {
        fx.projectiles.splice(i, 1);
        const blocked = defender.f.state === 'block' || defender.f.state === 'blockstun';
        // Projectiles deal exactly their move's documented damage (no power
        // scaling): TIDE SURGE 16, CORAL QUAKE 20. Melee keeps power scaling.
        const res = defender.takeHit(p.move, p.owner, blocked, true);
        state.hitstop = 0.13;
        state.trauma = Math.min(1, state.trauma + 0.7);
        fx.burst(p.x, p.y, p.color, 30, 1.6);
        fx.damageNumber(p.x, p.y - 40, String(res.damage), blocked ? '#9fd8ff' : '#ffffff', true);
        if (blocked) { audio.block(); fx.callout('BLOCKED', '#9fd8ff'); }
        else { audio.hit(1); fx.callout(p.owner.def.special.name + '!', p.color); }
        if (res.ko) endRound(p.owner === state.p1.f ? 0 : 1, false);
      }
    }
  }

  // Simple AI: approach, attack in range, block sometimes, jump-in occasionally.
  function aiAction(level, me, foe, dt) {
    const L = AI_LEVELS[level];
    const gap = Math.abs(foe.f.x - me.f.x);
    const dir = foe.f.x > me.f.x ? 1 : -1;
    const act = { move: 0, jump: false, block: false, jab: false, kick: false, special: false, dash: false };
    if (me.f.state === 'hit' || me.f.state === 'blockstun' || me.f.state === 'ko') return act;
    if (me.f.attack) return act;
    // React to an incoming projectile by blocking.
    if (fx.projectiles.some((p) => p.owner !== me.f && Math.abs(p.x - me.f.x) < 260)) { act.block = true; return act; }
    if (foe.f.attack && gap < 220 && random() < L.blockChance) { act.block = true; return act; }
    if (gap > 190) {
      act.move = dir;
      if (random() < L.aggression * 0.02) act.jump = true;
      if (random() < L.aggression * 0.015) act.dash = true;
    } else if (gap > 130) {
      act.move = dir;
      if (random() < L.aggression * 0.06) act.kick = true;
    } else {
      const r = random();
      if (me.f.meter >= 50 && r < L.aggression * 0.25) act.special = true;
      else if (r < L.aggression * 0.5) act.kick = true;
      else if (r < L.aggression * 0.9) act.jab = true;
      else act.block = true;
    }
    return act;
  }

  function step(dt, input) {
    state.time += dt;
    // Shake decays in real time, even during hitstop; trauma is squared on render.
    state.trauma = Math.max(0, state.trauma - dt * 1.6);
    fx.update(dt, state.hitstop);
    if (state.screen !== SCREEN_FIGHT) return;

    if (state.phase === 'intro') {
      state.phaseT += dt;
      if (state.phaseT > 1.4) { state.phase = 'fight'; state.phaseT = 0; state.banner = ''; }
      return;
    }
    if (state.phase === 'roundEnd') {
      state.phaseT += dt;
      // Hitstop must decay here too: it is only decremented in the fight
      // branch, so without this the KO's hitstop froze every damage number
      // and spark for the whole round-end (stray "9"s hung beside the winner).
      state.hitstop = Math.max(0, state.hitstop - dt);
      state.slowmo = damp(state.slowmo, 1, 2.2, dt);
      if (state.phaseT > 2.2) {
        if (state.wins[0] >= ROUNDS_TO_WIN || state.wins[1] >= ROUNDS_TO_WIN) endMatch();
        else startRound(state.round + 1);
      }
      return;
    }
    if (state.phase === 'matchEnd') { state.phaseT += dt; return; }

    // --- fight phase ---
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      input.tickBuffers();
      return; // frozen: inputs buffer through the freeze
    }
    state.slowmo = damp(state.slowmo, 1, 3, dt);
    const sdt = dt * state.slowmo;
    state.timer -= sdt;
    if (state.timer <= 0) {
      state.timer = 0;
      const w = state.p1.f.hp >= state.p2.f.hp ? 0 : 1;
      endRound(w, true);
      return;
    }

    // Face each other, keep a minimum gap, stay in the reef.
    const p1 = state.p1, p2 = state.p2;
    p1.f.facing = p2.f.x >= p1.f.x ? 1 : -1;
    p2.f.facing = p1.f.x >= p2.f.x ? 1 : -1;

    const act1 = {
      move: input.move('p1'),
      jump: () => input.consume('p1', 'jump'),
      block: input.blocking('p1'),
      jab: () => input.consume('p1', 'jab'),
      kick: () => input.consume('p1', 'kick'),
      special: () => input.consume('p1', 'special'),
      dash: input.takeDash('p1'),
    };
    let act2;
    if (state.mode === 'ai') {
      // The CPU re-decides only every reaction interval; between decisions it
      // keeps walking toward the foe and does not attack — that is what makes
      // Easy easy and Hard hard, instead of a per-frame dice roll.
      state.aiCd -= sdt;
      if (state.aiCd <= 0 || !state.aiAct) {
        state.aiAct = aiAction(state.aiLevel, p2, p1, sdt);
        state.aiCd = AI_LEVELS[state.aiLevel].reaction * (0.7 + random() * 0.6);
      } else {
        // Between decisions the CPU keeps walking as last decided (movement
        // persists); only the discrete attacks are cleared so they fire once.
        const dir = p1.f.x > p2.f.x ? 1 : -1;
        const gap = Math.abs(p1.f.x - p2.f.x);
        state.aiAct = { ...state.aiAct, move: gap > 130 ? dir : 0, jump: false, jab: false, kick: false, special: false, dash: false };
      }
      act2 = state.aiAct;
    } else act2 = {
      move: input.move('p2'),
      jump: () => input.consume('p2', 'jump'),
      block: input.blocking('p2'),
      jab: () => input.consume('p2', 'jab'),
      kick: () => input.consume('p2', 'kick'),
      special: () => input.consume('p2', 'special'),
      dash: input.takeDash('p2'),
    };
    input.tickBuffers();

    const e1 = p1.update(sdt, act1, state.time);
    const e2 = p2.update(sdt, act2, state.time);
    for (const e of [e1, e2]) {
      if (e.jumped) audio.jump();
      if (e.dashed) audio.dash();
      if (e.started === 'special') { audio.special(); fx.spawnProjectile(e === e1 ? p1.f : p2.f, (e === e1 ? p1.f : p2.f).def.special); }
      else if (e.started) audio.whiff();
    }
    // Body push-apart so fighters never clip through each other.
    const minGap = 78;
    const gap = p2.f.x - p1.f.x;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) / 2 * Math.sign(gap || 1);
      p1.f.x = clamp(p1.f.x - push, 60, CANVAS_W - 60);
      p2.f.x = clamp(p2.f.x + push, 60, CANVAS_W - 60);
    }
    resolveAttacks(p1, p2, sdt);
    resolveAttacks(p2, p1, sdt);
    resolveProjectiles();

    // Camera: eases toward the midpoint, zooms in as fighters close, damped, deadzone.
    const mid = (p1.f.x + p2.f.x) / 2;
    const dist = Math.abs(p2.f.x - p1.f.x);
    state.camTargetZoom = 1 + (1 - clamp(dist / 900, 0, 1)) * 0.16;
    state.camZoom = damp(state.camZoom, state.camTargetZoom, 2.5, dt);
    if (Math.abs(mid - state.camX) > 24) state.camX = damp(state.camX, mid, 4, dt);
  }

  return { state, fx, startMatch, startRound, endMatch, step };
}
