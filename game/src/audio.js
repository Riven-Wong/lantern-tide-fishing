// Lantern Tide — tiny WebAudio synth. No assets; every sound is generated.
(function () {
  'use strict';
  const LT = (window.LT = window.LT || {});
  let ctx = null, master = null;

  const Audio = {
    muted: false,
    ensure() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    },
    tone(freq, dur, type, vol, slideTo, delay) {
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, filterFreq, delay) {
      if (!ctx || this.muted) return;
      const t0 = ctx.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 900;
      const g = ctx.createGain(); g.gain.value = vol || 0.25;
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0);
    },
    cast()   { this.noise(0.35, 0.12, 2400); this.tone(600, 0.3, 'sine', 0.05, 1400); },
    splash(big) { this.noise(big ? 0.5 : 0.28, big ? 0.4 : 0.22, 1100); },
    nibble() { this.tone(880, 0.09, 'sine', 0.1); },
    bite()   { this.tone(1320, 0.16, 'triangle', 0.28); this.tone(1760, 0.22, 'triangle', 0.22, null, 0.09); this.splash(false); },
    hook()   { this.tone(300, 0.18, 'triangle', 0.3, 700); this.splash(true); },
    reelTick() { this.tone(1900 + Math.random() * 500, 0.03, 'square', 0.035); },
    strain() { this.tone(140, 0.2, 'sawtooth', 0.06, 110); },
    snap()   { this.noise(0.12, 0.4, 3800); this.tone(900, 0.25, 'sine', 0.15, 200); },
    escape() { this.splash(true); this.tone(500, 0.4, 'sine', 0.12, 180); },
    caught(rarity) {
      const base = 523 + (rarity || 1) * 40;
      [0, 4, 7, 12].forEach((s, i) =>
        this.tone(base * Math.pow(2, s / 12), 0.28, 'triangle', 0.2, null, i * 0.09));
      this.splash(true);
    },
    coin()   { this.tone(1568, 0.1, 'square', 0.1); this.tone(2093, 0.24, 'square', 0.1, null, 0.08); },
    buy()    { this.coin(); this.tone(1046, 0.3, 'triangle', 0.16, null, 0.16); },
    denied() { this.tone(220, 0.2, 'square', 0.1, 185); },
    bell()   { this.tone(784, 0.9, 'sine', 0.18); this.tone(1175, 0.7, 'sine', 0.08, null, 0.02); },
    gull()   { // two falling cries over the harbour
      this.tone(1450, 0.28, 'sawtooth', 0.045, 950);
      this.tone(1380, 0.34, 'sawtooth', 0.04, 880, 0.32);
    },
    waves()  { this.noise(1.6, 0.05, 420); }, // soft water against the pier posts
  };

  LT.Audio = Audio;
})();
