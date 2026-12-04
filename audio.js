// Procedural toy-box Web Audio sound engine.
// Automatically unlocks on the first user gesture for iPad Safari compatibility.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this._bindUnlock();
  }

  _bindUnlock() {
    const unlock = () => {
      this.ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch (_) {
          this.ctx = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  _tone({ type = 'triangle', startFreq = 440, endFreq = 440, duration = 0.12, gain = 0.14, delay = 0 }) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ duration = 0.16, gain = 0.08, highpass = 600, lowpass = 3000 }) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;

    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playClick() {
    this._tone({ type: 'triangle', startFreq: 560, endFreq: 760, duration: 0.06, gain: 0.11 });
  }

  playJump() {
    this._tone({ type: 'sine', startFreq: 280, endFreq: 620, duration: 0.14, gain: 0.15 });
  }

  playSlide() {
    this._noise({ duration: 0.24, gain: 0.09, highpass: 900, lowpass: 3800 });
    this._tone({ type: 'triangle', startFreq: 420, endFreq: 210, duration: 0.18, gain: 0.1 });
  }

  playBoost() {
    this._tone({ type: 'triangle', startFreq: 440, endFreq: 660, duration: 0.12, gain: 0.13, delay: 0 });
    this._tone({ type: 'triangle', startFreq: 660, endFreq: 990, duration: 0.15, gain: 0.13, delay: 0.07 });
  }

  playTrapWarn() {
    this._tone({ type: 'square', startFreq: 680, endFreq: 620, duration: 0.08, gain: 0.07, delay: 0 });
    this._tone({ type: 'square', startFreq: 860, endFreq: 820, duration: 0.09, gain: 0.07, delay: 0.1 });
  }

  playTrapActivate() {
    this._tone({ type: 'sawtooth', startFreq: 210, endFreq: 90, duration: 0.2, gain: 0.12 });
    this._noise({ duration: 0.12, gain: 0.08, highpass: 200, lowpass: 1400 });
  }

  playEliminated() {
    this._tone({ type: 'sawtooth', startFreq: 340, endFreq: 110, duration: 0.3, gain: 0.13 });
    this._noise({ duration: 0.28, gain: 0.09, highpass: 300, lowpass: 1800 });
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone({ type: 'triangle', startFreq: f, endFreq: f * 1.02, duration: 0.18, gain: 0.14, delay: idx * 0.09 });
    });
  }

  playTick(urgent = false) {
    this._tone({
      type: 'triangle',
      startFreq: urgent ? 880 : 540,
      endFreq: urgent ? 880 : 540,
      duration: 0.06,
      gain: urgent ? 0.12 : 0.08,
    });
  }
}

export const sound = new SoundEngine();
