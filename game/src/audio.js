// audio.js — all sound from WebAudio oscillators, no audio files. Tiny synth: hit thuds,
// whooshes, special zaps, KO boom, round jingle, and a low reef drone underneath.
export function createAudio() {
  let ctx = null;
  let master = null;
  let droneNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch { return false; }
    return true;
  }
  function unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {}); }
  window.addEventListener('pointerdown', unlock, { once: false });
  window.addEventListener('keydown', unlock, { once: false });

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, lowpass) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    hit(power) { // power 0..1
      tone(160 + power * 60, 0.09, 'square', 0.25 + power * 0.3, 60);
      noise(0.08, 0.2 + power * 0.25, 900 + power * 1200);
    },
    block() { tone(320, 0.06, 'triangle', 0.18, 220); noise(0.05, 0.12, 2400); },
    whiff() { noise(0.09, 0.1, 1600); },
    special() { tone(220, 0.35, 'sawtooth', 0.22, 880); tone(440, 0.3, 'sine', 0.15, 1320, 0.05); },
    jump() { tone(240, 0.12, 'sine', 0.12, 480); },
    dash() { noise(0.07, 0.1, 3000); },
    ko() { tone(90, 0.7, 'sawtooth', 0.4, 30); noise(0.5, 0.4, 500); tone(55, 0.8, 'sine', 0.35, 28, 0.05); },
    round() { tone(523, 0.12, 'triangle', 0.22); tone(659, 0.12, 'triangle', 0.22, 0, 0.12); tone(784, 0.25, 'triangle', 0.25, 0, 0.24); },
    select() { tone(660, 0.07, 'triangle', 0.18, 880); },
    startDrone() {
      if (!ensure() || droneNodes) return;
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.5;
      const g = ctx.createGain(); g.gain.value = 0.045;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.1;
      const lg = ctx.createGain(); lg.gain.value = 0.02;
      lfo.connect(lg); lg.connect(g.gain);
      o1.connect(g); o2.connect(g); g.connect(master);
      o1.start(); o2.start(); lfo.start();
      droneNodes = { o1, o2, lfo, g };
    },
    toggleMute() { muted = !muted; return muted; },
  };
}
