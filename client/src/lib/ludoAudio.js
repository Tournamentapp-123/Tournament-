// Synthesized Web Audio API sound effects for Ludo King-style gameplay.
// Works offline & on mobile Android/iOS without external MP3 dependencies.

const SOUND_KEY = 'arena_ludo_sound';

class LudoAudioEngine {
  constructor() {
    this.ctx = null;
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      this.enabled = saved !== 'off';
    } catch {
      this.enabled = true;
    }
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    try {
      localStorage.setItem(SOUND_KEY, this.enabled ? 'on' : 'off');
    } catch {
      // Ignore storage failures
    }
    if (this.enabled) {
      this.playClick();
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  _getCtx() {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone({ freq = 440, endFreq = null, duration = 0.1, type = 'sine', volume = 0.12, delay = 0 }) {
    try {
      const ctx = this._getCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {
      // Audio playback must never break gameplay
    }
  }

  playClick() {
    this._tone({ freq: 620, endFreq: 420, duration: 0.045, type: 'triangle', volume: 0.08 });
  }

  playDiceRoll() {
    // Crisp wooden dice rattle cadence
    const freqs = [240, 320, 270, 390, 300, 480];
    freqs.forEach((f, idx) => {
      this._tone({
        freq: f,
        endFreq: f * 0.75,
        duration: 0.045,
        type: 'triangle',
        volume: 0.09,
        delay: idx * 0.052,
      });
    });
  }

  playTokenDeploy() {
    this._tone({ freq: 380, endFreq: 760, duration: 0.14, type: 'sine', volume: 0.14 });
  }

  playTokenStep(stepIdx = 0) {
    const pitch = Math.min(880, 440 + stepIdx * 42);
    this._tone({ freq: pitch, endFreq: pitch * 1.12, duration: 0.055, type: 'sine', volume: 0.11 });
  }

  playCapture() {
    this._tone({ freq: 520, endFreq: 130, duration: 0.22, type: 'sawtooth', volume: 0.14 });
    this._tone({ freq: 720, endFreq: 240, duration: 0.18, type: 'triangle', volume: 0.12, delay: 0.06 });
  }

  playTokenHome() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone({ freq: n, duration: 0.14, type: 'triangle', volume: 0.13, delay: idx * 0.075 });
    });
  }

  playTurnBell() {
    this._tone({ freq: 660, duration: 0.11, type: 'sine', volume: 0.09 });
    this._tone({ freq: 880, duration: 0.14, type: 'sine', volume: 0.08, delay: 0.08 });
  }

  playWinFanfare() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((n, idx) => {
      this._tone({ freq: n, duration: 0.28, type: 'triangle', volume: 0.15, delay: idx * 0.09 });
    });
  }
}

export const ludoAudio = new LudoAudioEngine();
