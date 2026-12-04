/**
 * SKYLINE ATC – Web Audio API Sound Effects
 */

class ATCSound {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ctx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _tone(freq, dur, type = 'sine', vol = 0.1, delay = 0, slide = null) {
    const ctx = this._ctx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  click() { this._tone(680, 0.06, 'triangle', 0.1); }
  radio() {
    this._tone(1100, 0.05, 'sine', 0.08, 0);
    this._tone(880, 0.07, 'sine', 0.08, 0.05);
  }
  landed() {
    this._tone(523.25, 0.1, 'triangle', 0.12, 0);
    this._tone(783.99, 0.15, 'triangle', 0.12, 0.08);
  }
  takeoff() {
    this._tone(220, 0.25, 'triangle', 0.1, 0, 520);
  }
  alarm() {
    this._tone(280, 0.14, 'sawtooth', 0.09, 0, 190);
    this._tone(280, 0.14, 'sawtooth', 0.09, 0.16, 190);
  }
}

const atcSound = new ATCSound();