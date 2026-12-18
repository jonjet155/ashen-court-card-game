// audio.js — procedural WebAudio sound effects. No audio files, works offline.
// The context is created lazily on the first user gesture (browser autoplay rules).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  deal()  { noiseBurst(0.09, 0.10); tone(520, 0.07, 'triangle', 0.05, 760); },
  play()  { noiseBurst(0.07, 0.12); tone(340, 0.10, 'triangle', 0.10, 540); },
  hit()   { noiseBurst(0.14, 0.20); tone(150, 0.16, 'sawtooth', 0.12, 60); },
  block() { tone(220, 0.12, 'square', 0.07, 180); noiseBurst(0.05, 0.06); },
  hurt()  { tone(200, 0.22, 'sawtooth', 0.14, 70); },
  coin()  { tone(990, 0.08, 'sine', 0.10); tone(1320, 0.14, 'sine', 0.10, null, 0.07); },
  combo() { tone(660, 0.09, 'triangle', 0.12); tone(880, 0.09, 'triangle', 0.12, null, 0.08); tone(1100, 0.16, 'triangle', 0.12, null, 0.16); },
  turn()  { tone(440, 0.09, 'triangle', 0.08, 560); },
  win()   { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, null, i * 0.13)); },
  lose()  { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.08, f * 0.94, i * 0.17)); },
  click() { tone(700, 0.05, 'triangle', 0.06); },
};
