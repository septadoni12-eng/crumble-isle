// Every sound of Crumble Isle, synthesized with WebAudio: no files, no downloads. The context is
// created (and resumed) only from the first real gesture, so nothing plays before the player has
// touched the page. M mutes the master gain, and there is nothing else to configure.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.42;
    master.connect(ctx.destination);
    return ctx;
  }

  /** Called from the first pointer or key event: build or resume the context. */
  function unlock() {
    const audio = ensure();
    if (audio && audio.state === 'suspended') audio.resume();
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.42;
    return muted;
  }

  function tone(freq, duration, options = {}) {
    if (!ctx) return;
    const { type = 'sine', gain = 0.14, slideTo = 0, delay = 0, attack = 0.008 } = options;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + duration);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp).connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  }

  function noise(duration, options = {}) {
    if (!ctx) return;
    const { gain = 0.16, cutoff = 900, sweepTo = 0, q = 1, type = 'lowpass', delay = 0 } = options;
    const at = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(cutoff, at);
    if (sweepTo > 0) filter.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), at + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(amp).connect(master);
    source.start(at);
    source.stop(at + duration);
  }

  return {
    unlock,
    toggleMute,
    isMuted: () => muted,
    /** The pick biting stone. */
    mine: () => {
      noise(0.09, { gain: 0.2, cutoff: 1100, sweepTo: 280 });
      tone(120, 0.09, { type: 'square', gain: 0.05, slideTo: 66 });
    },
    /** A block set down. */
    place: () => {
      tone(300, 0.07, { type: 'triangle', gain: 0.14, slideTo: 180 });
      noise(0.05, { gain: 0.07, cutoff: 2200 });
    },
    /** A sun-gem comes free: two bright chimes. */
    gem: () => {
      tone(880, 0.28, { gain: 0.1 });
      tone(1320, 0.32, { gain: 0.07, delay: 0.06 });
      tone(1760, 0.36, { gain: 0.05, delay: 0.12 });
    },
    /** The low warning rumble before a ring goes. */
    warn: () => {
      noise(1.1, { gain: 0.16, cutoff: 180, sweepTo: 90 });
      tone(58, 0.9, { type: 'sine', gain: 0.12, slideTo: 40 });
    },
    /** The ring itself letting go. */
    crumble: () => {
      noise(1.5, { gain: 0.3, cutoff: 260, sweepTo: 50 });
      tone(52, 1.2, { type: 'sine', gain: 0.15, slideTo: 30 });
    },
    /** A cluster falling away. */
    whoosh: () => {
      noise(0.55, { gain: 0.09, cutoff: 380, sweepTo: 1600, type: 'bandpass', q: 1.6 });
    },
    /** A heart lost to the void. */
    hurt: () => {
      tone(180, 0.32, { type: 'sawtooth', gain: 0.16, slideTo: 48 });
      noise(0.25, { gain: 0.16, cutoff: 520 });
    },
    /** All eight gems: a short rising figure. */
    win: () => {
      [523, 659, 784, 1047, 1319].forEach((freq, i) => {
        tone(freq, 0.34, { type: 'triangle', gain: 0.11, delay: i * 0.11 });
      });
      tone(1568, 0.6, { type: 'sine', gain: 0.07, delay: 0.55 });
    },
    /** The last heart: a short falling figure. */
    lose: () => {
      [392, 330, 262, 196].forEach((freq, i) => {
        tone(freq, 0.3, { type: 'sawtooth', gain: 0.09, delay: i * 0.16, slideTo: freq * 0.82 });
      });
      noise(0.9, { gain: 0.1, cutoff: 420, sweepTo: 80 });
    },
  };
}
