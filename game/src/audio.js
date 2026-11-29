// Sound, synthesised live with WebAudio: no audio files, no network. Every effect is a
// short oscillator or filtered-noise burst. The context is created on the first key press
// or click, so a browser's autoplay rules never block it, and the screenshot scenes never
// create one at all.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      const length = Math.floor(context.sampleRate * 0.25);
      noiseBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, endFrequency, duration, type, volume) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function noise(duration, filterFrequency, volume) {
    const ctx = ensure();
    if (ctx === null || muted || noiseBuffer === null) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    source.stop(ctx.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    punch() {
      noise(0.09, 900, 0.5);
      tone(180, 60, 0.1, 'sine', 0.5);
    },
    kick() {
      noise(0.14, 600, 0.6);
      tone(140, 45, 0.16, 'sine', 0.65);
    },
    blocked() {
      tone(1200, 900, 0.06, 'square', 0.18);
      noise(0.05, 3000, 0.2);
    },
    fireball() {
      tone(320, 900, 0.28, 'sawtooth', 0.22);
      noise(0.25, 1800, 0.25);
    },
    jump() {
      tone(300, 520, 0.12, 'sine', 0.12);
    },
    land() {
      noise(0.06, 500, 0.25);
    },
    ko() {
      tone(90, 28, 0.6, 'sine', 0.9);
      noise(0.5, 400, 0.7);
    },
    bell() {
      tone(880, 880, 0.5, 'sine', 0.3);
      tone(1320, 1320, 0.4, 'sine', 0.15);
    },
    roundWin() {
      tone(523, 523, 0.14, 'triangle', 0.3);
      tone(659, 659, 0.14, 'triangle', 0.3);
      tone(784, 784, 0.3, 'triangle', 0.3);
    },
  };
}
