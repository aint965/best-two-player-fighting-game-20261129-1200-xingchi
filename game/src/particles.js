// particles.js — hit sparks, bubbles, damage numbers, callouts and projectiles.
// One job: everything that flies, pops or floats, updated in game time.
import { GROUND_Y, CANVAS_W, CANVAS_H } from './config.js';

export function createParticles(random) {
  const sparks = [];
  const numbers = [];
  const callouts = [];
  const projectiles = [];
  const bubbles = [];
  for (let i = 0; i < 26; i += 1) {
    bubbles.push({ x: random() * CANVAS_W, y: random() * CANVAS_H, r: 2 + random() * 7, s: 12 + random() * 26, wob: random() * 6.28 });
  }

  function burst(x, y, color, count, power) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const sp = (120 + random() * 380) * power;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0.35 + random() * 0.3, max: 0.65, color, size: 2 + random() * 5 });
    }
  }
  function damageNumber(x, y, text, color, big) {
    // A small random x offset so two hits landing together never print on top
    // of each other ("915" from a 9 and a 15 stacked).
    numbers.push({ x: x + (random() * 60 - 30), y, text, color, life: 0.9, vy: -90, big: !!big });
  }
  function callout(text, color) {
    callouts.push({ text, color, life: 1.1, max: 1.1 });
    if (callouts.length > 3) callouts.shift();
  }
  function spawnProjectile(owner, move) {
    const dir = owner.facing;
    projectiles.push({
      x: owner.x + dir * 70, y: GROUND_Y - 120, vx: dir * 640, owner, move,
      color: owner.def.id === 'kai' ? '#37e6ff' : '#ff9a3d', r: owner.def.id === 'kai' ? 22 : 28, life: 2.2,
    });
  }

  function update(dt, hitstop) {
    // Bubbles always drift, even during hitstop — the reef stays alive.
    for (const b of bubbles) {
      b.y -= b.s * dt;
      b.x += Math.sin(b.wob + performance.now() / 900) * 8 * dt;
      if (b.y < -12) { b.y = CANVAS_H + 10; b.x = random() * CANVAS_W; }
    }
    if (hitstop > 0) return; // combat freezes; ambient life does not
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.life -= dt; }
    for (let i = sparks.length - 1; i >= 0; i -= 1) if (sparks[i].life <= 0) sparks.splice(i, 1);
    for (const n of numbers) { n.y += n.vy * dt; n.vy *= 0.96; n.life -= dt; }
    for (let i = numbers.length - 1; i >= 0; i -= 1) if (numbers[i].life <= 0) numbers.splice(i, 1);
    for (const c of callouts) c.life -= dt;
    for (let i = callouts.length - 1; i >= 0; i -= 1) if (callouts[i].life <= 0) callouts.splice(i, 1);
    for (const p of projectiles) { p.x += p.vx * dt; p.life -= dt; }
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      if (projectiles[i].life <= 0 || projectiles[i].x < -60 || projectiles[i].x > CANVAS_W + 60) projectiles.splice(i, 1);
    }
  }

  return { sparks, numbers, callouts, projectiles, bubbles, burst, damageNumber, callout, spawnProjectile, update };
}
