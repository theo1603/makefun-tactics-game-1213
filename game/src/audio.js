// All sound is synthesised with WebAudio — no audio files, no network.
let ctx = null, master = null, muted = false, musicTimer = null, chordStep = 0;

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    startMusic();
    return true;
  } catch { return false; }
}
export function unlockAudio() { ensure(); }

function tone(freq, dur, { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, freq = 1200, q = 0.8, delay = 0, slideTo = 0 } = {}) {
  if (!ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, (dur * ctx.sampleRate) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

// Quiet lute-ish arpeggio in D dorian under the battle.
const CHORDS = [[146.8, 220, 293.7, 349.2], [130.8, 196, 261.6, 329.6], [110, 164.8, 220, 261.6], [98, 146.8, 196, 293.7]];
function startMusic() {
  if (musicTimer) return;
  const play = () => {
    if (!ctx || muted) return;
    const chord = CHORDS[chordStep % CHORDS.length];
    chord.forEach((f, i) => tone(f * 2, 1.6, { type: 'triangle', vol: 0.028, delay: i * 0.42 }));
    tone(chord[0], 3.4, { type: 'sine', vol: 0.05 });
    chordStep++;
  };
  play(); musicTimer = setInterval(play, 3400);
}

export const sfx = {
  select() { tone(660, 0.09, { type: 'triangle', vol: 0.12 }); tone(990, 0.12, { type: 'triangle', vol: 0.08, delay: 0.05 }); },
  move() { noise(0.09, { vol: 0.06, freq: 500 }); },
  step() { noise(0.05, { vol: 0.035, freq: 380 }); },
  cancel() { tone(330, 0.1, { type: 'triangle', vol: 0.1, slide: -120 }); },
  sword() { noise(0.16, { vol: 0.22, freq: 3200, q: 2, slideTo: 700 }); tone(180, 0.12, { type: 'square', vol: 0.05, slide: -80 }); },
  lance() { noise(0.2, { vol: 0.2, freq: 2400, q: 2, slideTo: 500 }); },
  bow() { tone(900, 0.14, { type: 'sawtooth', vol: 0.05, slide: -650 }); noise(0.12, { vol: 0.1, freq: 1800, slideTo: 600 }); },
  magic() { tone(220, 0.45, { type: 'sawtooth', vol: 0.09, slide: 660 }); noise(0.4, { vol: 0.12, freq: 900, slideTo: 2600 }); },
  heal() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, { type: 'sine', vol: 0.1, delay: i * 0.09 })); },
  hit() { noise(0.14, { vol: 0.24, freq: 700, slideTo: 200 }); tone(110, 0.16, { type: 'sine', vol: 0.22, slide: -50 }); },
  crit() { noise(0.25, { vol: 0.3, freq: 4000, q: 1.5, slideTo: 900 }); tone(880, 0.2, { type: 'square', vol: 0.08, slide: 440 }); },
  miss() { noise(0.15, { vol: 0.1, freq: 2000, slideTo: 500 }); },
  death() { tone(392, 0.5, { type: 'triangle', vol: 0.14, slide: -260 }); noise(0.35, { vol: 0.1, freq: 400, slideTo: 120 }); },
  turn() { tone(440, 0.16, { type: 'triangle', vol: 0.12 }); tone(587, 0.22, { type: 'triangle', vol: 0.12, delay: 0.13 }); },
  enemyTurn() { tone(233, 0.25, { type: 'sawtooth', vol: 0.07 }); tone(220, 0.35, { type: 'sawtooth', vol: 0.07, delay: 0.16 }); },
  victory() { [293.7, 349.2, 440, 587.3, 739.99, 880].forEach((f, i) => tone(f, 0.55, { type: 'triangle', vol: 0.15, delay: i * 0.14 })); },
  defeat() { [293.7, 261.6, 220, 146.8].forEach((f, i) => tone(f, 0.7, { type: 'triangle', vol: 0.14, delay: i * 0.24 })); },
};
