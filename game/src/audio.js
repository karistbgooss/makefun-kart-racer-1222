// audio.js — every sound is synthesized with WebAudio: engine hum, drift
// hiss, boost whoosh, pickup chime, countdown beeps, finish fanfare and
// crowd noise. No audio files, no network. Audio only starts after the first
// user gesture (browsers require it); M toggles mute.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.noiseBuf = null;
    this.started = false;
  }

  // Called from the first click or keypress. Safe to call repeatedly.
  ensure() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.started = true;
      // Shared white-noise buffer for hiss, whoosh and crowd sounds.
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      // Looping engine oscillator, quiet until the race starts.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 500;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = this.muted ? 0 : 0.05;
    return this.muted;
  }

  // Engine hum follows the player's speed (0..1).
  engine(speedRatio, racing) {
    if (!this.ctx || this.muted || !this.engineGain) return;
    const target = racing ? 0.03 + speedRatio * 0.06 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, this.ctx.currentTime, 0.1);
  }

  _tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* audio is best-effort */ }
  }

  _noise(dur, vol, filterFreq, when = 0) {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* audio is best-effort */ }
  }

  beep(final) {
    // Countdown beep: low for 3-2-1, high for GO.
    this._tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
  }

  pickup() {
    this._tone(660, 0.12, 'sine', 0.14);
    this._tone(990, 0.18, 'sine', 0.14, 0.08);
  }

  coin() {
    this._tone(1320, 0.09, 'sine', 0.1);
    this._tone(1760, 0.12, 'sine', 0.08, 0.06);
  }

  boost() {
    this._noise(0.5, 0.2, 900);
    this._tone(220, 0.4, 'sawtooth', 0.06, 0, 660);
  }

  drift() {
    this._noise(0.35, 0.1, 3200);
  }

  spin() {
    this._tone(300, 0.5, 'sine', 0.12, 0, 90);
  }

  bump() {
    this._noise(0.12, 0.16, 300);
  }

  fanfare() {
    // A short finish fanfare: four rising notes, then crowd noise.
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this._tone(f, 0.35, 'triangle', 0.16, i * 0.14));
    this._tone(1319, 0.7, 'triangle', 0.14, 0.6);
    this._noise(1.6, 0.1, 1200, 0.2);
  }
}
