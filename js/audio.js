// Procedural Web Audio API Sound & Adaptive Storybook BGM Engine v3.3
// Includes pitched jiggle-bounce SFX, metal clang, swallow gulp, slice, Boss roar,
// and an adaptive 3-mood (prep / battle / boss) cozy marimba-kalimba BGM sequencer!

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = true;
    this.bgmMood = "prep"; // "prep" | "battle" | "boss"
    this.bgmStep = 0;
    this.bgmTimer = null;
    this.lastBleedAt = {};
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    if (this.bgmEnabled && !this.bgmTimer) this.startBgmLoop();
    return this.ctx;
  }

  vibrate(pattern = 10) {
    if (this.muted) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate(pattern); } catch {}
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgmLoop();
    else if (this.bgmEnabled) this.startBgmLoop();
    return this.muted;
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (!this.bgmEnabled) this.stopBgmLoop();
    else if (!this.muted) { this.ensure(); this.startBgmLoop(); }
    return this.bgmEnabled;
  }

  setBgmMood(mood) {
    if (this.bgmMood === mood) return;
    this.bgmMood = mood;
    this.bgmStep = 0;
    if (this.bgmTimer) {
      this.stopBgmLoop();
      if (this.bgmEnabled && !this.muted) this.startBgmLoop();
    }
  }

  startBgmLoop() {
    if (this.bgmTimer || this.muted || !this.bgmEnabled) return;
    const stepMs = this.bgmMood === "boss" ? 210 : this.bgmMood === "battle" ? 245 : 330;
    this.bgmTimer = setInterval(() => this.tickBgm(), stepMs);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  tickBgm() {
    if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const step = this.bgmStep++ % 16;

    // Warm storybook pentatonic / adventurous / dramatic minor patterns
    const prepLead =   [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 0, 880.0, 0, 783.99, 659.25, 587.33, 0, 523.25, 0];
    const prepBass =   [261.63, 0, 0, 0, 196.0, 0, 0, 0, 220.0, 0, 0, 0, 196.0, 0, 0, 0];
    const battleLead = [523.25, 659.25, 783.99, 659.25, 880.0, 0, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 0, 783.99, 0];
    const battleBass = [261.63, 0, 261.63, 0, 220.0, 0, 220.0, 0, 174.61, 0, 196.0, 0, 261.63, 0, 196.0, 0];
    const bossLead =   [440.0, 0, 523.25, 493.88, 440.0, 659.25, 587.33, 0, 440.0, 523.25, 659.25, 587.33, 523.25, 493.88, 392.0, 0];
    const bossBass =   [110.0, 110.0, 0, 110.0, 130.81, 0, 146.83, 0, 110.0, 110.0, 0, 130.81, 146.83, 0, 98.0, 0];

    const leadSeq = this.bgmMood === "boss" ? bossLead : this.bgmMood === "battle" ? battleLead : prepLead;
    const bassSeq = this.bgmMood === "boss" ? bossBass : this.bgmMood === "battle" ? battleBass : prepBass;

    const lf = leadSeq[step];
    if (lf > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.bgmMood === "boss" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(lf, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(this.bgmMood === "boss" ? 0.028 : 0.022, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.22);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    const bf = bassSeq[step];
    if (bf > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(bf, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(this.bgmMood === "boss" ? 0.036 : 0.018, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.26);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  playBossRoar() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [140, 105, 82].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq * 1.4, now + i * 0.14);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + i * 0.14 + 0.42);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.linearRampToValueAtTime(0.085, now + i * 0.14 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.46);
    });
  }

  playPickup() {
    this.vibrate(8);
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playDrop(happy = false, unhappy = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
    if (happy) this.playPurr();
    else if (unhappy) this.playShiver();
  }

  playBoing(depth = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = Math.min(720, 220 + depth * 55);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.85, now + 0.11);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playClang() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.1);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSwallow() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playSlice() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playPurr() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.07, now + i * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.19);
    });
  }

  playShiver() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165, now);
    lfo.frequency.setValueAtTime(28, now);
    lfoGain.gain.setValueAtTime(18, now);
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.23);
    osc.stop(now + 0.23);
  }

  playPumpInflate(level = 1, isJump = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 260 + Math.min(8, level) * 52;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.17);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    if (isJump) {
      [783.99, 1046.5, 1318.5].forEach((f, i) => {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.type = "triangle";
        o2.frequency.setValueAtTime(f, now + 0.07 + i * 0.045);
        g2.gain.setValueAtTime(0.09, now + 0.07 + i * 0.045);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + i * 0.045);
        o2.connect(g2).connect(ctx.destination);
        o2.start(now + 0.07 + i * 0.045);
        o2.stop(now + 0.23 + i * 0.045);
      });
    }
  }

  playStarDust() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      gain.gain.setValueAtTime(0.085, now + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.19);
    });
  }

  playRotate() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(610, now + 0.05);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playCoin() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + idx * 0.05);
      gain.gain.setValueAtTime(0.08, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.15);
    });
  }

  playSynthesize(tier = 2) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = tier >= 3
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [523.25, 659.25, 783.99, 1046.5];
    const step = tier >= 3 ? 0.065 : 0.07;
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tier >= 3 && idx >= 3 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, now + idx * step);
      gain.gain.setValueAtTime(tier >= 3 ? 0.115 : 0.1, now + idx * step);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * step + (tier >= 3 ? 0.34 : 0.25));
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * step);
      osc.stop(now + idx * step + (tier >= 3 ? 0.35 : 0.26));
    });
    if (tier >= 3) this.vibrate([18, 20, 26]);
  }

  playChestTap(step = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 260 + Math.min(4, step) * 85;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
    this.vibrate(10);
  }

  playChestUpgrade() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i >= 3 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.11, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
    this.vibrate([14, 20, 22]);
  }

  playChestBurst() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Cork pop sweep
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(190, now);
    pop.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    popGain.gain.setValueAtTime(0.15, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    pop.connect(popGain).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.12);
    // Sparkle scatter chime
    [659.25, 987.77, 1318.51].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now + 0.06 + i * 0.045);
      gain.gain.setValueAtTime(0.095, now + 0.06 + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + i * 0.045 + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + 0.06 + i * 0.045);
      osc.stop(now + 0.06 + i * 0.045 + 0.26);
    });
    this.vibrate([16, 18, 12]);
  }

  playVictoryFanfare() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const seq = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.11, d: 0.14 },
      { f: 783.99, t: 0.22, d: 0.16 },
      { f: 1046.5, t: 0.36, d: 0.48 }
    ];
    seq.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.12, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    });
    this.vibrate([20, 30, 35]);
  }

  playCast(element) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (element === "fire") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.13);
    } else if (element === "frost") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.12);
    } else if (element === "volt") {
      osc.type = "square";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
    }
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playHit() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.06);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // v4.0 High-Pressure Pop & Deflate: bubbly pop + playful balloon deflate whoosh
  playPopDeflate() {
    this.vibrate([16, 22, 18]);
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Juicy pop transient
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(260, now);
    pop.frequency.exponentialRampToValueAtTime(680, now + 0.045);
    pop.frequency.exponentialRampToValueAtTime(140, now + 0.11);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    pop.connect(popGain).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.13);

    // 2. Soft descending deflate sigh (pffft~)
    const sigh = ctx.createOscillator();
    const sighGain = ctx.createGain();
    sigh.type = "triangle";
    sigh.frequency.setValueAtTime(360, now + 0.07);
    sigh.frequency.exponentialRampToValueAtTime(105, now + 0.36);
    sighGain.gain.setValueAtTime(0.001, now + 0.07);
    sighGain.gain.linearRampToValueAtTime(0.055, now + 0.11);
    sighGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sigh.connect(sighGain).connect(ctx.destination);
    sigh.start(now + 0.07);
    sigh.stop(now + 0.39);
  }

  // v4.0 Watercolor Color-Bleed micro-SFX (rate-limited per kind to avoid audio clutter)
  playBleed(kind) {
    const ctx = this.ensure();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - (this.lastBleedAt[kind] || 0) < 180) return;
    this.lastBleedAt[kind] = nowMs;
    const now = ctx.currentTime;

    if (kind === "steam") {
      // Soft airy steam hiss using short filtered noise buffer
      const len = Math.floor(ctx.sampleRate * 0.16);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1750, now);
      filter.Q.setValueAtTime(1.4, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    } else if (kind === "superconduct") {
      // Crisp icy-electric double zap
      [1120, 1580].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now + i * 0.035);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + i * 0.035 + 0.06);
        gain.gain.setValueAtTime(0.024, now + i * 0.035);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.065);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.035);
        osc.stop(now + i * 0.035 + 0.07);
      });
    } else if (kind === "caramel") {
      // Warm syrupy chime (major 3rd)
      [523.25, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        gain.gain.setValueAtTime(0.001, now + i * 0.05);
        gain.gain.linearRampToValueAtTime(0.042, now + i * 0.05 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.17);
      });
    } else if (kind === "prism") {
      // Shimmering crystal triad
      [880, 1108.73, 1318.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.032);
        gain.gain.setValueAtTime(0.026, now + i * 0.032);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.032 + 0.13);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.032);
        osc.stop(now + i * 0.032 + 0.14);
      });
    } else if (kind === "plasma") {
      // High-energy plasma punch
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
      gain.gain.setValueAtTime(0.042, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === "overgrowth") {
      // Bright botanical-electric shimmer
      [660, 880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        gain.gain.setValueAtTime(0.03, now + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.12);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.13);
      });
    } else {
      // Gentle watercolor blend sparkle
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  }
}

window.SFX = new SoundEngine();
