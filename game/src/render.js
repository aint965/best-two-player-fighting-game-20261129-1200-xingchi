// render.js — drawing only: the reef stage, the fighters, projectiles, HUD and screens.
// The 1280x720 playfield scales to fit the window. Fighters are ~200px tall so they
// stay readable at thumbnail size; the arena is dense and alive in every shot.
import { CANVAS_W, CANVAS_H, GROUND_Y, FIGHTER_H, ROUND_PALETTES, FIGHTERS, AI_LEVELS, FONT, clamp, easeOut, easeInOut } from './config.js';
import { SCREEN_TITLE, SCREEN_SELECT, SCREEN_FIGHT, SCREEN_END } from './game.js';
import { FIGHTER_W } from './fighter.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let t = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w; canvas.height = h;
    view.scale = Math.min(w / CANVAS_W, h / CANVAS_H);
    view.x = (w - CANVAS_W * view.scale) / 2;
    view.y = (h - CANVAS_H * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function font(size, weight) {
    const key = size + weight;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }
  function text(s, x, y, size, color, align = 'left', weight = 700) {
    ctx.font = font(size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function outlineText(s, x, y, size, color, align = 'center', weight = 900) {
    ctx.font = font(size, weight);
    ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = Math.max(3, size / 9);
    ctx.strokeStyle = 'rgba(2,12,24,0.85)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- the living reef stage ----
  function drawStage(match, dt) {
    const pal = ROUND_PALETTES[(match.state.round - 1) % ROUND_PALETTES.length];
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.55, pal.skyMid); grad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // God rays.
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#bff7ff';
    for (let i = 0; i < 4; i += 1) {
      const bx = 180 + i * 300 + Math.sin(t * 0.3 + i * 2) * 24;
      ctx.beginPath();
      ctx.moveTo(bx, 0); ctx.lineTo(bx + 90, 0); ctx.lineTo(bx + 200, CANVAS_H); ctx.lineTo(bx + 60, CANVAS_H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Distant fish silhouettes drifting behind the fighters.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#04121f';
    for (let i = 0; i < 6; i += 1) {
      const fx = ((i * 317 + t * (14 + i * 5)) % 1500) - 110;
      const fy = 90 + i * 62 + Math.sin(t * 0.8 + i) * 12;
      const s = 0.7 + (i % 3) * 0.35;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 26 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 24 * s, fy); ctx.lineTo(fx - 40 * s, fy - 10 * s); ctx.lineTo(fx - 40 * s, fy + 10 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Coral silhouettes left and right, swaying gently.
    drawCoral(60, pal, 1);
    drawCoral(CANVAS_W - 60, pal, -1);
    drawCoral(300, pal, 0.7);
    drawCoral(CANVAS_W - 300, pal, -0.7);
    // Sandy floor with glow.
    ctx.fillStyle = pal.sand;
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, GROUND_Y, CANVAS_W, 6);
    const glow = ctx.createRadialGradient(CANVAS_W / 2, GROUND_Y + 30, 20, CANVAS_W / 2, GROUND_Y + 30, 560);
    glow.addColorStop(0, pal.glow + '33'); glow.addColorStop(1, pal.glow + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, GROUND_Y - 60, CANVAS_W, 160);
    // Bubbles.
    for (const b of match.fx.bubbles) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#dffaff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCoral(cx, pal, dir) {
    ctx.save();
    ctx.translate(cx, GROUND_Y);
    ctx.scale(dir, 1);
    const sway = Math.sin(t * 0.9 + cx) * 0.03;
    ctx.rotate(sway);
    ctx.fillStyle = pal.reef;
    ctx.beginPath();
    ctx.moveTo(-46, 0); ctx.quadraticCurveTo(-58, -90, -30, -150); ctx.quadraticCurveTo(-12, -110, -16, -60);
    ctx.quadraticCurveTo(-6, -120, 6, -170); ctx.quadraticCurveTo(20, -120, 14, -70);
    ctx.quadraticCurveTo(34, -130, 52, -96); ctx.quadraticCurveTo(58, -40, 46, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.coral;
    ctx.beginPath(); ctx.arc(-30, -150, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -170, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(52, -96, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.glow;
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.arc(-30, -150, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, -170, 5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ---- fighters: big, distinct silhouettes, squash & stretch, ghost trails ----
  function drawFighter(f, scale = 1) {
    const def = f.def;
    const dir = f.facing;
    // Ghost trail (motion-blur equivalent) behind fast moves.
    for (const g of f.trail) {
      ctx.save();
      ctx.globalAlpha = g.t * 1.6;
      ctx.translate(g.x, g.y);
      drawFighterBody(def, dir, g.state, 0, 0.85);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(scale, scale);
    const squashY = 1 - f.squash * 0.22;
    const squashX = 1 + f.squash * 0.18;
    const stretchY = 1 + f.stretch * 0.14;
    const stretchX = 1 - f.stretch * 0.08;
    ctx.scale(squashX * stretchX, squashY * stretchY);
    if (f.state === 'hit') ctx.globalAlpha = 0.85;
    drawFighterBody(def, dir, f.state, f, 1);
    ctx.restore();
  }

  function drawFighterBody(def, dir, state, f, alpha) {
    const bob = state === 'idle' ? Math.sin((f ? f.idlePhase : 0)) * 3 : 0;
    const crouch = state === 'block' || state === 'blockstun' ? 14 : 0;
    const jumpY = f && !f.onGround ? 0 : 0;
    const top = -FIGHTER_H + crouch + bob + jumpY;
    const cx = 0;
    const lean = state === 'walk' ? dir * 6 : state === 'dash' ? dir * 14 : state === 'hit' ? -dir * 10 : 0;
    ctx.save();
    ctx.translate(lean, 0);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 4, 58, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (def.id === 'kai') drawKai(def, dir, state, f, top, cx);
    else drawMoro(def, dir, state, f, top, cx);
    // Guard shield when blocking — the block must read.
    if (state === 'block' || state === 'blockstun') {
      ctx.save();
      ctx.globalAlpha = 0.75 * alpha;
      ctx.strokeStyle = '#9fd8ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(dir * 52, top + 95, 52, -1.2, 1.2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(159,216,255,0.18)';
      ctx.beginPath();
      ctx.arc(dir * 52, top + 95, 52, -1.2, 1.2);
      ctx.lineTo(dir * 52, top + 95);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Hit flash.
    if (state === 'hit') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(0, top + 90, 46, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawKai(def, dir, state, f, top) {
    // KAI the Tideblade — tall, lean, cyan/teal, trident blade.
    const legSwing = state === 'walk' ? Math.sin(f ? f.walkPhase : 0) * 12 : 0;
    const armExt = state === 'jab' ? 34 : state === 'kick' ? 10 : state === 'special' ? 44 : 0;
    const legExt = state === 'kick' ? 46 : 0;
    ctx.fillStyle = def.dark;
    // Legs.
    ctx.fillRect(-16 + legSwing, -62, 13, 62);
    ctx.fillRect(4 - legSwing + (state === 'kick' ? legExt : 0), -62, 13, 62 - (state === 'kick' ? 22 : 0));
    if (state === 'kick') { // extended leg
      ctx.fillRect(14, -58, legExt, 12);
    }
    // Torso — lean teal tunic with a wave sash.
    ctx.fillStyle = def.color;
    rr(-26, top + 62, 52, 78, 14); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(-26, top + 108, 52, 10);
    // Belt + fin skirt.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-28, top + 132, 56, 10);
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.moveTo(-24, top + 142); ctx.lineTo(-10, top + 168); ctx.lineTo(2, top + 142); ctx.lineTo(16, top + 168); ctx.lineTo(26, top + 142); ctx.closePath(); ctx.fill();
    // Head with crest fin.
    ctx.fillStyle = '#ffe0c2';
    ctx.beginPath(); ctx.arc(0, top + 34, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.moveTo(-20, top + 22); ctx.quadraticCurveTo(0, top - 22, 22, top + 18); ctx.quadraticCurveTo(0, top + 4, -20, top + 22); ctx.closePath(); ctx.fill();
    // Eyes (angry, toward the foe).
    ctx.fillStyle = '#06232b';
    ctx.beginPath(); ctx.arc(dir * 9, top + 32, 4, 0, Math.PI * 2); ctx.fill();
    // Arms + trident. Arm extends on jab/special.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, top + 82); ctx.lineTo(dir * (34 + armExt), top + 92); ctx.stroke();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-dir * 6, top + 84); ctx.lineTo(-dir * 26, top + 100); ctx.stroke();
    // Trident in the extended hand.
    const hx = dir * (40 + armExt), hy = top + 92;
    ctx.strokeStyle = '#d8f6ff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx - dir * 8, hy + 26); ctx.lineTo(hx + dir * 34, hy - 30); ctx.stroke();
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.moveTo(hx + dir * 34, hy - 30); ctx.lineTo(hx + dir * 44, hy - 44); ctx.lineTo(hx + dir * 30, hy - 18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + dir * 26, hy - 22); ctx.lineTo(hx + dir * 40, hy - 30); ctx.lineTo(hx + dir * 22, hy - 8); ctx.closePath(); ctx.fill();
  }

  function drawMoro(def, dir, state, f, top) {
    // MORO the Coral Crusher — wide, heavy, orange/red, coral fists.
    const legSwing = state === 'walk' ? Math.sin(f ? f.walkPhase : 0) * 8 : 0;
    const armExt = state === 'jab' ? 30 : state === 'kick' ? 8 : state === 'special' ? 40 : 0;
    const legExt = state === 'kick' ? 42 : 0;
    ctx.fillStyle = def.dark;
    ctx.fillRect(-22 + legSwing, -58, 17, 58);
    ctx.fillRect(6 - legSwing + (state === 'kick' ? legExt : 0), -58, 17, 58 - (state === 'kick' ? 20 : 0));
    if (state === 'kick') ctx.fillRect(18, -54, legExt, 14);
    // Wide torso — coral plates.
    ctx.fillStyle = def.color;
    rr(-38, top + 58, 76, 84, 18); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(-14, top + 92, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, top + 92, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, top + 116, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-40, top + 136, 80, 10);
    // Head — broad jaw, coral crown.
    ctx.fillStyle = '#f2c19a';
    ctx.beginPath(); ctx.arc(0, top + 32, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = def.dark;
    rr(-26, top + 44, 52, 10, 4); ctx.fill(); // jaw band
    ctx.fillStyle = def.coral || '#ff6b8a';
    ctx.beginPath(); ctx.moveTo(-22, top + 14); ctx.lineTo(-12, top - 12); ctx.lineTo(-4, top + 12); ctx.lineTo(6, top - 14); ctx.lineTo(14, top + 10); ctx.lineTo(22, top + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b0f08';
    ctx.beginPath(); ctx.arc(dir * 10, top + 30, 4.5, 0, Math.PI * 2); ctx.fill();
    // Massive coral fists.
    const hx = dir * (44 + armExt), hy = top + 96;
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, top + 84); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = def.accent;
    ctx.beginPath(); ctx.arc(hx, hy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b8a';
    ctx.beginPath(); ctx.arc(hx - 8, hy - 12, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 10, hy - 10, 6, 0, Math.PI * 2); ctx.fill();
    // Back fist.
    ctx.fillStyle = def.dark;
    ctx.beginPath(); ctx.arc(-dir * 34, top + 100, 18, 0, Math.PI * 2); ctx.fill();
  }

  // Big, unmistakably distinct specials — they must read as two separate huge
  // attacks even at thumbnail size. KAI's TIDE SURGE is a crescent wave ~170px
  // tall (outer radius 82 + glow) with a bright core, foam on the leading edge
  // and a motion-blur ghost trail; MORO's CORAL QUAKE is a jagged coral boulder
  // ~104px across with cracks, coral nubs and debris trailing behind it.
  // Hitboxes are unchanged (game.js still uses gap < 70): the visuals are
  // deliberately larger than the hitbox, as in any fighting game.
  function drawProjectiles(match) {
    for (const p of match.fx.projectiles) {
      const dir = p.vx >= 0 ? 1 : -1;
      if (p.owner.def.id === 'kai') {
        // Motion-blur ghosts: fading crescents stretched back along velocity.
        for (let i = 3; i >= 1; i -= 1) {
          ctx.save();
          ctx.translate(p.x - p.vx * 0.028 * i, p.y);
          ctx.rotate(dir > 0 ? 0 : Math.PI);
          ctx.globalAlpha = 0.16 - i * 0.03;
          ctx.fillStyle = p.color;
          drawCrescent(58);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(dir > 0 ? 0 : Math.PI);
        const pulse = 1 + Math.sin(t * 14) * 0.05;
        ctx.scale(pulse, pulse);
        // Outer glow halo, ~220px across.
        const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 112);
        g.addColorStop(0, 'rgba(55,230,255,0.55)');
        g.addColorStop(0.55, 'rgba(55,230,255,0.18)');
        g.addColorStop(1, 'rgba(55,230,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 112, 0, Math.PI * 2); ctx.fill();
        // Main crescent, 164px tall, thick cyan band.
        ctx.fillStyle = '#19b8d8';
        drawCrescent(82);
        ctx.fillStyle = p.color;
        drawCrescent(74);
        // Bright white core crescent.
        ctx.fillStyle = '#eaffff';
        drawCrescent(46);
        // Foam dots along the leading edge.
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 7; i += 1) {
          const a = -1.15 + i * 0.38;
          ctx.beginPath(); ctx.arc(Math.cos(a) * 78, Math.sin(a) * 78, 5 + (i % 2) * 2, 0, Math.PI * 2); ctx.fill();
        }
        // Velocity streaks behind the wave.
        ctx.strokeStyle = 'rgba(125,249,255,0.8)';
        ctx.lineWidth = 6;
        for (let i = 0; i < 3; i += 1) {
          ctx.globalAlpha = 0.7 - i * 0.2;
          ctx.beginPath(); ctx.moveTo(-70 - i * 26, -34 + i * 34); ctx.lineTo(-118 - i * 26, -34 + i * 34); ctx.stroke();
        }
        ctx.restore();
      } else {
        // Motion-blur ghosts: fading boulders stretched back along velocity.
        for (let i = 3; i >= 1; i -= 1) {
          ctx.save();
          ctx.translate(p.x - p.vx * 0.026 * i, p.y + i * 3);
          ctx.globalAlpha = 0.15 - i * 0.03;
          ctx.fillStyle = p.color;
          drawBoulder(40);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        const pulse = 1 + Math.sin(t * 12 + 1) * 0.04;
        ctx.scale(pulse, pulse);
        ctx.rotate(-0.12 + (p.x % 40) * 0.006);
        // Outer glow halo, ~190px across.
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 96);
        g.addColorStop(0, 'rgba(255,154,61,0.55)');
        g.addColorStop(0.55, 'rgba(255,154,61,0.16)');
        g.addColorStop(1, 'rgba(255,154,61,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.fill();
        // Jagged boulder body, ~104px across, orange-to-ember gradient.
        const body = ctx.createRadialGradient(-14, -16, 6, 0, 0, 58);
        body.addColorStop(0, '#ffc46b');
        body.addColorStop(0.55, '#ff7a3d');
        body.addColorStop(1, '#a33d12');
        ctx.fillStyle = body;
        drawBoulder(52);
        ctx.strokeStyle = '#5e1f08';
        ctx.lineWidth = 4;
        ctx.stroke();
        // Cracks across the rock.
        ctx.strokeStyle = 'rgba(70,20,4,0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-8, 2); ctx.lineTo(-26, 26); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -34); ctx.lineTo(22, -6); ctx.lineTo(6, 18); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, 30); ctx.lineTo(24, 34); ctx.stroke();
        // Coral nubs on the boulder.
        ctx.fillStyle = '#ff6b8a';
        ctx.beginPath(); ctx.arc(-30, -30, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(26, -22, 7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(34, 18, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.arc(-12, -8, 5, 0, Math.PI * 2); ctx.fill();
        // Debris trailing BEHIND the boulder (opposite its travel direction).
        ctx.fillStyle = '#c96a2e';
        const debris = [[78, -26, 9], [98, 8, 7], [84, 30, 6], [116, -8, 5]];
        for (const [dx, dy, dr] of debris) {
          ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.arc(-dir * dx, dy, dr, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
  }

  // Crescent pointing +x: outer arc minus an offset inner arc, R tall overall.
  function drawCrescent(R) {
    ctx.beginPath();
    ctx.arc(0, 0, R, -1.25, 1.25);
    ctx.arc(R * 0.42, 0, R * 0.78, 1.25, -1.25, true);
    ctx.closePath();
    ctx.fill();
  }

  // Jagged boulder: fixed vertices, so the shape is identical every frame.
  function drawBoulder(R) {
    const verts = [
      [0.96, -0.28], [0.55, -0.86], [-0.12, -1.0], [-0.72, -0.72],
      [-1.0, -0.1], [-0.78, 0.55], [-0.28, 0.98], [0.4, 0.88], [0.9, 0.42],
    ];
    ctx.beginPath();
    ctx.moveTo(verts[0][0] * R, verts[0][1] * R);
    for (let i = 1; i < verts.length; i += 1) ctx.lineTo(verts[i][0] * R, verts[i][1] * R);
    ctx.closePath();
    ctx.fill();
  }

  function drawParticles(match) {
    for (const s of match.fx.sparks) {
      ctx.globalAlpha = clamp(s.life / s.max, 0, 1);
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
      // Star spark.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x - s.size * 2, s.y); ctx.lineTo(s.x + s.size * 2, s.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x, s.y - s.size * 2); ctx.lineTo(s.x, s.y + s.size * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const n of match.fx.numbers) {
      ctx.globalAlpha = clamp(n.life / 0.9, 0, 1);
      outlineText(n.text, n.x, n.y, n.big ? 40 : 30, n.color, 'center', 900);
    }
    ctx.globalAlpha = 1;
  }

  // Callouts live in SCREEN space (after the camera transform is undone) so they
  // never clip at the top or drift over the health bars when the camera zooms.
  function drawCallouts(match) {
    let cy = 205;
    for (const c of match.fx.callouts) {
      const a = clamp(c.life / c.max, 0, 1);
      // Pop-in eases from 0 to 1 only: the factor is clamped AFTER scaling, so an
      // old callout can never balloon (easeOut of a value over 1 explodes).
      const pop = easeOut(clamp((1 - c.life / c.max) * 4, 0, 1));
      ctx.globalAlpha = a;
      outlineText(c.text, CANVAS_W / 2, cy, 44 + pop * 10, c.color, 'center', 900);
      cy += 56;
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----
  function drawHud(match) {
    const s = match.state;
    const p1 = s.p1.f, p2 = s.p2.f;
    // Health bars.
    drawHealthBar(40, 28, 520, 30, p1.hp / p1.maxHp, p1.def.color, false);
    drawHealthBar(CANVAS_W - 40 - 520, 28, 520, 30, p2.hp / p2.maxHp, p2.def.color, true);
    text(p1.def.name, 44, 84, 24, '#ffffff', 'left', 900);
    text(p2.def.name, CANVAS_W - 44, 84, 24, '#ffffff', 'right', 900);
    // Round wins pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < s.wins[0] ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(56 + i * 26, 104, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < s.wins[1] ? '#ffd94d' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(CANVAS_W - 56 - i * 26, 104, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    outlineText(String(Math.ceil(s.timer)), CANVAS_W / 2, 66, 46, '#ffffff', 'center', 900);
    text('ROUND ' + s.round + ' / 3', CANVAS_W / 2, 96, 16, '#cfe9ff', 'center', 700);
    // Meter bars.
    drawMeter(40, 118, 300, 14, p1.meter / 100, p1.def.accent, 'P1 METER', 'H');
    drawMeter(CANVAS_W - 40 - 300, 118, 300, 14, p2.meter / 100, p2.def.accent, 'P2 METER', '/');
    // Combo counter.
    if (p1.combo >= 2) outlineText(p1.combo + ' HITS', 180, 210, 34, p1.def.accent, 'left', 900);
    if (p2.combo >= 2) outlineText(p2.combo + ' HITS', CANVAS_W - 180, 210, 34, p2.def.accent, 'right', 900);
    // Controls footer on a dark band, so it stays readable even when a KO'd
    // fighter is lying across the sand beneath it.
    ctx.fillStyle = 'rgba(2,14,28,0.45)';
    ctx.fillRect(0, CANVAS_H - 30, CANVAS_W, 30);
    text('P1  A/D move · W jump · S block · F jab · G kick · H special', 40, CANVAS_H - 16, 15, 'rgba(255,255,255,0.75)', 'left', 600);
    text('P2  ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', CANVAS_W - 40, CANVAS_H - 16, 15, 'rgba(255,255,255,0.75)', 'right', 600);
  }

  function drawHealthBar(x, y, w, h, frac, color, right) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(x - 3, y - 3, w + 6, h + 6, 8); ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, w * clamp(frac, 0, 1));
    ctx.fillStyle = color;
    if (right) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y, w, 4);
  }
  function drawMeter(x, y, w, h, frac, color, label, key) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(x - 2, y - 2, w + 4, h + 4, 6); ctx.fill();
    ctx.fillStyle = '#10202e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = frac >= 0.5 ? color : '#5a7a8a';
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    text(label + (frac >= 0.5 ? ' — SPECIAL READY (' + key + ')' : ''), x, y + h + 16, 13, '#cfe9ff', 'left', 700);
  }

  // ---- screens ----
  function drawTitle(match) {
    drawStage(match, 0);
    ctx.fillStyle = 'rgba(2,14,28,0.45)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    outlineText('TIDE FANG', CANVAS_W / 2, 190, 110, '#37e6c8', 'center', 900);
    outlineText('REEF DUEL', CANVAS_W / 2, 260, 56, '#ffd94d', 'center', 900);
    text('A two-player fighting game on a living coral reef', CANVAS_W / 2, 310, 24, '#eafffb', 'center', 600);
    // Mini fighters flanking the title, scaled up as far as the layout allows:
    // 0.90 (180px tall) with heads at y≈440 — the ENTER hint line sits at y=430,
    // so 0.95+ would push the head into that line. Nudged inward to x=235/1045
    // so the trident/fist tips (x≈311/969) still clear the centred control lines.
    const kai = { def: FIGHTERS.kai, facing: 1, state: 'idle', x: 235, y: GROUND_Y, idlePhase: t * 2, squash: 0, stretch: 0, trail: [], onGround: true, walkPhase: 0 };
    const moro = { def: FIGHTERS.moro, facing: -1, state: 'idle', x: CANVAS_W - 235, y: GROUND_Y, idlePhase: t * 2 + 2, squash: 0, stretch: 0, trail: [], onGround: true, walkPhase: 0 };
    drawFighter(kai, 0.90); drawFighter(moro, 0.90);
    text('KAI the Tideblade', 235, GROUND_Y + 44, 20, '#7df9ff', 'center', 800);
    text('MORO the Coral Crusher', CANVAS_W - 235, GROUND_Y + 44, 20, '#ffb347', 'center', 800);
    outlineText('ENTER — 2 PLAYERS   ·   1 / 2 / 3 — VS CPU (EASY / NORMAL / HARD)', CANVAS_W / 2, 430, 26, '#ffffff', 'center', 800);
    text('P1: A/D move · W jump · S block · F jab · G kick · H special', CANVAS_W / 2, 482, 19, '#cfe9ff', 'center', 600);
    text('P2: Arrows move/jump/block · , jab · . kick · / special', CANVAS_W / 2, 510, 19, '#cfe9ff', 'center', 600);
    text('Best of 3 rounds · 60s timer · Meter builds on hits · Special costs 50 meter', CANVAS_W / 2, 548, 18, '#9fd8ff', 'center', 600);
  }

  function drawSelect(match) {
    const sel = match.select;
    drawStage(match, 0);
    ctx.fillStyle = 'rgba(2,14,28,0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    outlineText('CHOOSE YOUR FIGHTER', CANVAS_W / 2, 100, 52, '#ffffff', 'center', 900);
    // Each card shows that side's CURRENT pick (cycling changes the card), and the
    // gold border + READY line follow the side's confirmation, not the pick.
    const cards = [
      { def: FIGHTERS[sel.p1], x: 320, side: 'P1', ready: sel.p1Ready, key: 'F' },
      { def: FIGHTERS[sel.p2], x: CANVAS_W - 320, side: 'P2', ready: sel.p2Ready, key: ',' },
    ];
    for (const c of cards) {
      const px = c.x - 190, py = 140, pw = 380, ph = 480;
      ctx.fillStyle = c.ready ? 'rgba(255,217,77,0.20)' : 'rgba(0,0,0,0.45)';
      rr(px, py, pw, ph, 16); ctx.fill();
      ctx.strokeStyle = c.ready ? '#ffd94d' : c.def.color;
      ctx.lineWidth = c.ready ? 5 : 2;
      rr(px, py, pw, ph, 16); ctx.stroke();
      outlineText(c.def.name, c.x, 192, 44, c.def.color, 'center', 900);
      text(c.def.title, c.x, 224, 20, '#ffffff', 'center', 700);
      const ghost = { def: c.def, facing: c.side === 'P1' ? 1 : -1, state: 'idle', x: c.x, y: 430, idlePhase: t * 2, squash: 0, stretch: 0, trail: [], onGround: true, walkPhase: 0 };
      drawFighter(ghost);
      text(c.def.desc, c.x, 460, 15, '#cfe9ff', 'center', 600);
      // Stat bars, all inside the card.
      let sy = 484;
      for (const [label, v] of [['SPEED', c.def.stats.speed], ['REACH', c.def.stats.reach], ['POWER', c.def.stats.power]]) {
        text(label, px + 24, sy + 12, 14, '#cfe9ff', 'left', 700);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(px + 96, sy, 200, 12);
        ctx.fillStyle = c.def.color;
        ctx.fillRect(px + 96, sy, 200 * (v / 5), 12);
        sy += 24;
      }
      text(c.def.jab.name + ' · ' + c.def.kick.name + ' · ' + c.def.special.name, c.x, 572, 15, '#ffd94d', 'center', 700);
      text(c.side + (c.ready ? ' — READY ✓' : ' — press ' + c.key + ' to pick'), c.x, 602, 18, c.ready ? '#ffd94d' : '#ffffff', 'center', 800);
    }
    outlineText('P1: A/D choose · F confirm      P2: ←/→ choose · , confirm', CANVAS_W / 2, 690, 20, '#ffffff', 'center', 700);
  }

  function drawEnd(match) {
    const s = match.state;
    drawStage(match, 0);
    ctx.fillStyle = 'rgba(2,14,28,0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const w = s.winner ? s.winner.f : null;
    if (w) {
      const ghost = { def: w.def, facing: 1, state: 'win', x: CANVAS_W / 2 - 260, y: GROUND_Y, idlePhase: t * 2, squash: 0, stretch: 0, trail: [], onGround: true, walkPhase: 0 };
      drawFighter(ghost);
      const l = s.loser ? s.loser.f : null;
      if (l) {
        const lg = { def: l.def, facing: -1, state: 'ko', x: CANVAS_W / 2 + 260, y: GROUND_Y, idlePhase: 0, squash: 0, stretch: 0, trail: [], onGround: true, walkPhase: 0 };
        drawFighter(lg);
      }
    }
    outlineText(s.banner || 'DUEL OVER', CANVAS_W / 2, 180, 64, '#ffd94d', 'center', 900);
    text(s.bannerSub || '', CANVAS_W / 2, 228, 26, '#ffffff', 'center', 700);
    text('KAI  ' + s.wins[0] + '  —  ' + s.wins[1] + '  MORO', CANVAS_W / 2, 300, 30, '#eafffb', 'center', 900);
    outlineText('Press R for a rematch · ENTER for the title screen', CANVAS_W / 2, 470, 24, '#ffffff', 'center', 800);
  }

  // KO loser lies flat on the sand: rotate the whole body about the feet so it
  // stretches out along the ground instead of squashing in place.
  function drawKoBody(f) {
    const def = f.def;
    ctx.save();
    ctx.translate(f.x, GROUND_Y - 8);
    ctx.rotate(-f.facing * Math.PI * 0.48);
    ctx.translate(0, 0);
    drawFighterBody(def, f.facing, 'ko', f, 1);
    ctx.restore();
    // A small dust puff where the body hit the sand.
    ctx.fillStyle = 'rgba(201,168,106,0.5)';
    ctx.beginPath(); ctx.ellipse(f.x + f.facing * 60, GROUND_Y + 2, 46, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawFight(match, dt) {
    const s = match.state;
    drawStage(match, dt);
    // Camera: zoom about the midpoint, shake as a separate offset added last.
    const zoom = s.camZoom;
    const shakeAmp = s.trauma * s.trauma * 16;
    const shx = (Math.random() * 2 - 1) * shakeAmp;
    const shy = (Math.random() * 2 - 1) * shakeAmp;
    ctx.save();
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-s.camX + shx / zoom, -CANVAS_H / 2 + shy / zoom);
    // Draw fighters (KO loser flat on the sand).
    if (s.p1.f.state === 'ko') drawKoBody(s.p1.f); else drawFighter(s.p1.f);
    if (s.p2.f.state === 'ko') drawKoBody(s.p2.f); else drawFighter(s.p2.f);
    drawProjectiles(match);
    drawParticles(match);
    ctx.restore();
    // Callouts only while the fight is live: during the round-end banner the
    // banner itself carries the moment, and a third callout would print over it.
    if (s.phase === 'fight') drawCallouts(match);
    drawHud(match);
    // Round banner with an eased entrance.
    if (s.banner) {
      const p = s.phase === 'intro' ? easeOut(clamp(s.phaseT / 0.4, 0, 1)) : 1;
      ctx.save();
      ctx.globalAlpha = s.phase === 'roundEnd' ? clamp(1 - (s.phaseT - 1.6) / 0.6, 0, 1) : 1;
      ctx.translate(0, (1 - p) * -40);
      outlineText(s.banner, CANVAS_W / 2, 330, 72, '#ffd94d', 'center', 900);
      if (s.bannerSub) text(s.bannerSub, CANVAS_W / 2, 380, 26, '#ffffff', 'center', 700);
      ctx.restore();
    }
    if (s.phase === 'intro') {
      text('ROUND ' + s.round + ' — ' + ROUND_PALETTES[(s.round - 1) % ROUND_PALETTES.length].name, CANVAS_W / 2, 430, 20, '#cfe9ff', 'center', 700);
    }
  }

  function draw(match, dt) {
    t += dt;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04121f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const screen = match.state.screen;
    if (screen === SCREEN_TITLE) drawTitle(match);
    else if (screen === SCREEN_SELECT) drawSelect(match);
    else if (screen === SCREEN_END) drawEnd(match);
    else drawFight(match, dt);
  }

  return { draw };
}
