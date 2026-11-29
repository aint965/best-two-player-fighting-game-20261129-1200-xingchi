// config.js — TIDE FANG: Reef Duel. Fighters, moves, palettes, camera and match tuning.
// One job: every number the rest of the game reads, in one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const GROUND_Y = 620;
export const FIGHTER_H = 200;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const SPECIAL_COST = 50;
export const WALK_SPEED = 340;
export const DASH_SPEED = 780;
export const JUMP_VELOCITY = -980;
export const GRAVITY = 2600;
export const STEP = 1 / 60;

// Per-round palettes: the reef shifts hue each round so the four screenshots differ.
export const ROUND_PALETTES = [
  { name: 'Dusk Teal', skyTop: '#0b2a4a', skyMid: '#123f63', skyBot: '#1d5c6b', reef: '#0e5f5a', coral: '#ff6b8a', glow: '#37e6c8', sand: '#c9a86a' },
  { name: 'Ember Violet', skyTop: '#2a1040', skyMid: '#4a1a5e', skyBot: '#6b2a6b', reef: '#3d2a6b', coral: '#ffb347', glow: '#c77dff', sand: '#b98a5a' },
  { name: 'Abyss Green', skyTop: '#06231f', skyMid: '#0a3d33', skyBot: '#11584a', reef: '#0a4d3a', coral: '#ff8a5c', glow: '#7dffb2', sand: '#a8b06a' },
];

export const FIGHTERS = {
  kai: {
    id: 'kai', name: 'KAI', title: 'the Tideblade',
    color: '#2ee6d6', dark: '#0e8f8a', trim: '#eafffb', accent: '#7df9ff',
    speed: 1.12, health: 100, power: 0.92,
    desc: 'Fast. Long trident reach, quick jabs.',
    jab:   { name: 'Tide Jab',    range: 115, damage: 6,  startup: 5, active: 4, recovery: 9,  hitstun: 13, push: 90,  meter: 8 },
    kick:  { name: 'Reef Kick',   range: 175, damage: 10, startup: 9, active: 5, recovery: 15, hitstun: 17, push: 170, meter: 12 },
    special:{ name: 'TIDE SURGE', range: 9999, damage: 16, startup: 14, active: 3, recovery: 24, hitstun: 24, push: 260, meter: 0 },
    stats: { speed: 5, reach: 4, power: 3 },
  },
  moro: {
    id: 'moro', name: 'MORO', title: 'the Coral Crusher',
    color: '#ff7a3d', dark: '#a33d12', trim: '#fff3e6', accent: '#ffb347',
    speed: 0.88, health: 115, power: 1.18,
    desc: 'Heavy. Huge fists, hits like a reef.',
    jab:   { name: 'Coral Jab',   range: 105, damage: 8,  startup: 7, active: 4, recovery: 12, hitstun: 14, push: 110, meter: 9 },
    kick:  { name: 'Crusher Kick',range: 165, damage: 14, startup: 12, active: 6, recovery: 20, hitstun: 20, push: 220, meter: 14 },
    special:{ name: 'CORAL QUAKE', range: 9999, damage: 20, startup: 18, active: 3, recovery: 28, hitstun: 26, push: 320, meter: 0 },
    stats: { speed: 2, reach: 3, power: 5 },
  },
};

export const AI_LEVELS = [
  { key: '1', name: 'EASY',   reaction: 0.55, aggression: 0.35, blockChance: 0.12, label: '1 — EASY' },
  { key: '2', name: 'NORMAL', reaction: 0.32, aggression: 0.55, blockChance: 0.25, label: '2 — NORMAL' },
  { key: '3', name: 'HARD',   reaction: 0.16, aggression: 0.75, blockChance: 0.42, label: '3 — HARD' },
];

export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'Comma', kick: 'Period', special: 'Slash' },
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
export function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
export function easeIn(t) { return t * t * t; }
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
// Damped exponential smoothing — frame-rate independent, never a fixed per-frame lerp.
export function damp(current, target, rate, dt) { return lerp(current, target, 1 - Math.exp(-rate * dt)); }
