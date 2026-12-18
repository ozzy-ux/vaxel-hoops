// Procedural Web Audio API synthesizer for Voxel Hoops 2v2.
// Zero external audio files — unlocks cleanly on first user gesture.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.master = null;
    this.muted = false;
    this._onMuteChange = null;
  }

  onMuteChange(cb) {
    this._onMuteChange = cb;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.015);
    }
    if (this._onMuteChange) this._onMuteChange(this.muted);
  }

  toggleMute() {
    this.wake();
    this.setMuted(!this.muted);
    return this.muted;
  }

  wake() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        if (typeof this.ctx.createDynamicsCompressor === 'function') {
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.value = -10;
          comp.ratio.value = 5;
          comp.attack.value = 0.004;
          comp.release.value = 0.12;
          this.master.connect(comp);
          comp.connect(this.ctx.destination);
        } else {
          this.master.connect(this.ctx.destination);
        }
        this._buildNoise();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch (_) {
      // Ignore audio failures on restricted devices
    }
  }

  _buildNoise() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  _ready() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  _tone(type, f0, f1, dur, vol = 0.2, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== null && f1 !== f0) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noise(filterType, f0, f1, q, dur, vol = 0.2, delay = 0) {
    if (!this._ready() || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const fl = this.ctx.createBiquadFilter();
    fl.type = filterType;
    fl.frequency.setValueAtTime(Math.max(40, f0), t);
    if (f1 !== null && f1 !== f0) {
      fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    }
    fl.Q.setValueAtTime(q, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playDribble(intensity = 1) {
    const v = 0.14 * Math.min(1.2, intensity);
    this._tone('sine', 155, 68, 0.075, v);
    this._noise('lowpass', 520, 260, 0.8, 0.035, v * 0.45);
  }

  playBounce(speed = 5) {
    const s = Math.max(0.25, Math.min(1.2, speed / 9));
    this._tone('sine', 140 + s * 40, 62, 0.085, 0.18 * s);
    this._noise('bandpass', 420, 240, 1.0, 0.04, 0.08 * s);
  }

  playJump() {
    this._tone('sine', 190, 420, 0.13, 0.11);
    this._noise('bandpass', 600, 1800, 0.9, 0.1, 0.06);
  }

  playDash() {
    this._noise('bandpass', 950, 280, 1.1, 0.14, 0.16);
    this._tone('triangle', 320, 130, 0.11, 0.09);
  }

  playPass() {
    this._noise('bandpass', 750, 1900, 1.2, 0.1, 0.11);
    this._tone('sine', 340, 520, 0.09, 0.08);
  }

  playCatch() {
    this._tone('sine', 210, 110, 0.06, 0.12);
  }

  playShoot(perfect = false) {
    this._noise('bandpass', 500, 1500, 0.9, 0.12, 0.08);
    if (perfect) {
      this._tone('triangle', 660, 880, 0.11, 0.16);
      this._tone('sine', 1320, 1760, 0.14, 0.11, 0.03);
    } else {
      this._tone('sine', 280, 440, 0.09, 0.08);
    }
  }

  playSwish(isThree = false) {
    // Filtered noise swoosh + bright sparkle chime
    this._noise('bandpass', 2400, 900, 1.1, 0.22, 0.24);
    this._noise('highpass', 3200, 4800, 0.7, 0.16, 0.12, 0.04);
    this._tone('triangle', isThree ? 784 : 659, isThree ? 1046 : 880, 0.18, 0.14, 0.04);
    if (isThree) {
      this._tone('sine', 1046, 1318, 0.22, 0.12, 0.09);
      this._tone('sine', 1568, 1568, 0.28, 0.09, 0.14);
    }
  }

  playRimClank(strength = 1) {
    const s = Math.max(0.4, Math.min(1.2, strength));
    // Metallic dual-tone ping
    this._tone('square', 490, 445, 0.11, 0.09 * s);
    this._tone('triangle', 840, 790, 0.14, 0.13 * s);
    this._noise('bandpass', 1400, 900, 2.2, 0.06, 0.1 * s);
  }

  playBackboard() {
    this._tone('sine', 190, 95, 0.1, 0.17);
    this._noise('lowpass', 720, 300, 0.9, 0.08, 0.12);
  }

  playDunkBoom(isAlleyOop = false) {
    // Deep bass punch + metal rim rattle + crowd chord pop
    this._tone('sine', 150, 36, 0.34, 0.42);
    this._tone('sawtooth', 95, 42, 0.22, 0.18);
    this._noise('lowpass', 1100, 220, 0.8, 0.24, 0.28);
    // Rim rattle
    this._tone('triangle', 580, 520, 0.08, 0.12, 0.06);
    this._tone('triangle', 740, 680, 0.09, 0.1, 0.11);
    this._tone('square', 420, 390, 0.06, 0.06, 0.15);
    if (isAlleyOop) {
      this._tone('triangle', 523, 784, 0.22, 0.14, 0.08);
      this._tone('triangle', 1046, 1318, 0.25, 0.12, 0.14);
    }
  }

  playBlock() {
    // Sharp transient slap + meaty thump
    this._noise('bandpass', 2200, 800, 0.8, 0.13, 0.34);
    this._tone('sine', 220, 68, 0.14, 0.26);
    this._tone('triangle', 600, 180, 0.08, 0.16);
  }

  playSteal() {
    // Playful cartoon yoink / pop
    this._tone('sine', 300, 740, 0.09, 0.22);
    this._tone('triangle', 520, 960, 0.12, 0.15, 0.05);
    this._noise('highpass', 2000, 3500, 0.8, 0.06, 0.1, 0.02);
  }

  playWhiff() {
    this._noise('bandpass', 520, 240, 1.4, 0.16, 0.1);
    this._tone('triangle', 200, 120, 0.12, 0.08);
  }

  playFireIgnite() {
    this._noise('bandpass', 600, 2600, 0.9, 0.35, 0.22);
    this._tone('sawtooth', 260, 520, 0.22, 0.09);
    this._tone('triangle', 523, 784, 0.25, 0.14, 0.08);
    this._tone('triangle', 784, 1046, 0.28, 0.12, 0.16);
  }

  playAlleyOopLob() {
    this._tone('sine', 340, 760, 0.22, 0.13);
    this._noise('bandpass', 900, 2100, 1.0, 0.16, 0.08);
  }

  playSwap() {
    this._tone('sine', 420, 620, 0.06, 0.09);
  }

  playCountdown(finalZero = false) {
    if (finalZero) {
      this._tone('sawtooth', 165, 155, 0.55, 0.24);
      this._tone('square', 220, 210, 0.55, 0.12);
    } else {
      this._tone('triangle', 740, 740, 0.12, 0.16);
    }
  }

  playBuzzer() {
    this._tone('sawtooth', 175, 168, 0.65, 0.25);
    this._tone('sawtooth', 178, 170, 0.65, 0.2);
    this._tone('square', 87.5, 84, 0.65, 0.16);
  }

  playFanfare(win = true) {
    const notes = win ? [523, 659, 784, 1046] : [392, 349, 311, 261];
    notes.forEach((f, i) => {
      this._tone('triangle', f, f, i === notes.length - 1 ? 0.55 : 0.18, 0.18, i * 0.11);
      this._tone('sine', f * 0.5, f * 0.5, i === notes.length - 1 ? 0.55 : 0.18, 0.1, i * 0.11);
    });
  }

  playUI() {
    this._tone('triangle', 580, 760, 0.07, 0.12);
  }

  dispose() {
    try {
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    } catch (_) {}
    this.noiseBuf = null;
    this.master = null;
  }
}
