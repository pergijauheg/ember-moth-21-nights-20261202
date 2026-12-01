// Sound, synthesised with WebAudio only — no audio files, no network.
// Short blips for pickups (rising in pitch with the combo), a whoosh for
// the dash, a low thud for a hit, chimes for a new night, and a quiet
// pentatonic music loop that starts on the first player gesture.

const PENTATONIC = [0, 3, 5, 7, 10, 12, 15, 12, 10, 7, 5, 3];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let step = 0;
  let enabled = true;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, when) {
    if (!ctx || !enabled) return;
    const t = when ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function startMusic() {
    if (musicTimer || !ctx) return;
    musicTimer = window.setInterval(() => {
      if (!enabled || ctx.state !== 'running') return;
      const degree = PENTATONIC[step % PENTATONIC.length];
      step += 1;
      const freq = 220 * Math.pow(2, degree / 12);
      tone(freq, 0.5, 'sine', 0.05, ctx.currentTime);
      if (step % 4 === 0) tone(110, 0.7, 'triangle', 0.04, ctx.currentTime);
    }, 340);
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      startMusic();
    },
    collect(combo) {
      if (!ctx) return;
      tone(520 * Math.pow(2, (combo - 1) / 12), 0.16, 'sine', 0.16);
    },
    golden() {
      if (!ctx) return;
      tone(660, 0.14, 'sine', 0.18);
      tone(990, 0.22, 'sine', 0.16, ctx.currentTime + 0.07);
    },
    dash() {
      if (!ctx) return;
      tone(300, 0.18, 'sawtooth', 0.05);
      tone(520, 0.18, 'sawtooth', 0.04, ctx.currentTime + 0.05);
    },
    burst() {
      if (!ctx) return;
      tone(180, 0.3, 'triangle', 0.14);
      tone(720, 0.3, 'sine', 0.1, ctx.currentTime + 0.06);
    },
    nearMiss() {
      if (!ctx) return;
      tone(880, 0.1, 'sine', 0.1);
    },
    hit() {
      if (!ctx) return;
      tone(140, 0.35, 'sawtooth', 0.2);
      tone(70, 0.4, 'triangle', 0.18, ctx.currentTime + 0.05);
    },
    night() {
      if (!ctx) return;
      tone(523, 0.25, 'sine', 0.12);
      tone(784, 0.35, 'sine', 0.12, ctx.currentTime + 0.12);
    },
    over() {
      if (!ctx) return;
      tone(392, 0.3, 'triangle', 0.14);
      tone(311, 0.3, 'triangle', 0.14, ctx.currentTime + 0.25);
      tone(233, 0.6, 'triangle', 0.14, ctx.currentTime + 0.5);
    },
    win() {
      if (!ctx) return;
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'sine', 0.13, ctx.currentTime + i * 0.14));
    },
  };
}
