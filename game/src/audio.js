// Pocket Cup Soccer — every sound is synthesised with WebAudio, so the game
// ships no audio files and plays with no network request.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when = 0, sweepTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  return {
    /** Unlock the audio context from a user gesture. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Short boot thump when the ball is kicked. */
    kick(power = 1) {
      tone(150, 0.09, 'sine', 0.25 * power, 0, 55);
      noise(0.05, 0.12 * power, 900);
    },
    /** Crisper tap for a pass. */
    pass() {
      tone(220, 0.06, 'triangle', 0.16, 0, 130);
    },
    /** Ball bouncing off the post or the boards. */
    clank() {
      tone(740, 0.12, 'square', 0.08, 0, 520);
      tone(1180, 0.08, 'square', 0.05);
    },
    /** Referee's whistle: one blast, or two for full time. */
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i++) {
        tone(2350, 0.32, 'square', 0.06, i * 0.42);
        tone(2480, 0.32, 'square', 0.04, i * 0.42);
      }
    },
    /** The crowd roars when the ball crosses the line. */
    cheer() {
      noise(2.2, 0.30, 900, 0, 1600);
      noise(1.6, 0.18, 500, 0.1, 900);
      tone(523, 0.5, 'triangle', 0.05, 0.05);
      tone(659, 0.5, 'triangle', 0.05, 0.15);
      tone(784, 0.7, 'triangle', 0.06, 0.25);
    },
    /** A small groan when a shot misses everything. */
    groan() {
      noise(0.9, 0.12, 350, 0, 220);
    },
    /** Click for menu moves. */
    click() {
      tone(880, 0.05, 'triangle', 0.10);
    },
  };
}
