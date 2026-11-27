// audio.js — synthesised WebAudio sound for Meridian Sky Courier.
// One job: every sound the game makes, built from oscillators and filtered
// noise. No audio files, nothing fetched. The context is created lazily on
// the first player gesture so autoplay rules never block the page load.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOscA: null,
    engineOscB: null,
    engineGain: null,
    engineFilter: null,
    windSource: null,
    windGain: null,
    windFilter: null,
    muted: false,
    started: false,
  };
}

function ensureContext(a) {
  if (a.ctx) return true;
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return false;
  a.ctx = new AC();
  a.master = a.ctx.createGain();
  a.master.gain.value = 0.9;
  a.master.connect(a.ctx.destination);

  // Engine: two detuned saws through a low-pass, pitch follows throttle.
  a.engineFilter = a.ctx.createBiquadFilter();
  a.engineFilter.type = 'lowpass';
  a.engineFilter.frequency.value = 420;
  a.engineGain = a.ctx.createGain();
  a.engineGain.gain.value = 0.0;
  a.engineOscA = a.ctx.createOscillator();
  a.engineOscA.type = 'sawtooth';
  a.engineOscA.frequency.value = 58;
  a.engineOscB = a.ctx.createOscillator();
  a.engineOscB.type = 'sawtooth';
  a.engineOscB.frequency.value = 87;
  a.engineOscA.connect(a.engineFilter);
  a.engineOscB.connect(a.engineFilter);
  a.engineFilter.connect(a.engineGain);
  a.engineGain.connect(a.master);
  a.engineOscA.start();
  a.engineOscB.start();

  // Wind: looped white noise through a band-pass, gain follows airspeed.
  const len = a.ctx.sampleRate * 2;
  const buffer = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  a.windSource = a.ctx.createBufferSource();
  a.windSource.buffer = buffer;
  a.windSource.loop = true;
  a.windFilter = a.ctx.createBiquadFilter();
  a.windFilter.type = 'bandpass';
  a.windFilter.frequency.value = 700;
  a.windFilter.Q.value = 0.6;
  a.windGain = a.ctx.createGain();
  a.windGain.gain.value = 0.0;
  a.windSource.connect(a.windFilter);
  a.windFilter.connect(a.windGain);
  a.windGain.connect(a.master);
  a.windSource.start();

  a.started = true;
  return true;
}

// Call from any keydown / pointerdown handler.
export function unlockAudio(a) {
  if (!ensureContext(a)) return;
  if (a.ctx.state === 'suspended') void a.ctx.resume();
}

// Per-frame: engine drone follows throttle, wind follows speed.
export function updateAudio(a, throttle, speedKmh, flying) {
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  const targetEngine = flying ? 0.045 + throttle * 0.075 : 0.02;
  a.engineGain.gain.setTargetAtTime(targetEngine, t, 0.1);
  a.engineOscA.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
  a.engineOscB.frequency.setTargetAtTime(78 + throttle * 102, t, 0.1);
  a.engineFilter.frequency.setTargetAtTime(380 + throttle * 900, t, 0.15);
  const wind = flying ? Math.min(0.14, (speedKmh / 330) * 0.14) : 0;
  a.windGain.gain.setTargetAtTime(wind, t, 0.15);
  a.windFilter.frequency.setTargetAtTime(500 + speedKmh * 2.2, t, 0.2);
}

function blip(a, freq, start, dur, type, vol) {
  if (!a.ctx || a.muted) return;
  const osc = a.ctx.createOscillator();
  const gain = a.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(a.master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

export function playRingChime(a) {
  if (!a.ctx) return;
  const t = a.ctx.currentTime;
  blip(a, 880, t, 0.28, 'sine', 0.22);
  blip(a, 1318, t + 0.09, 0.4, 'sine', 0.2);
}

export function playFuelChime(a) {
  if (!a.ctx) return;
  const t = a.ctx.currentTime;
  blip(a, 659, t, 0.25, 'triangle', 0.2);
  blip(a, 988, t + 0.08, 0.35, 'triangle', 0.18);
}

export function playLandingStinger(a) {
  if (!a.ctx) return;
  const t = a.ctx.currentTime;
  [523, 659, 784, 1046].forEach((f, i) => blip(a, f, t + i * 0.12, 0.5, 'triangle', 0.2));
}

export function playCrashStinger(a) {
  if (!a.ctx) return;
  const t = a.ctx.currentTime;
  // Low thud + noise burst.
  blip(a, 55, t, 0.7, 'sine', 0.5);
  blip(a, 38, t + 0.1, 0.8, 'sine', 0.4);
  const dur = 0.5;
  const buffer = a.ctx.createBuffer(1, a.ctx.sampleRate * dur, a.ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = a.ctx.createBufferSource();
  src.buffer = buffer;
  const gain = a.ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(gain);
  gain.connect(a.master);
  src.start(t);
}

export function playClick(a) {
  if (!a.ctx) return;
  blip(a, 1200, a.ctx.currentTime, 0.08, 'square', 0.08);
}

export function setMuted(a, muted) {
  a.muted = muted;
  if (a.ctx && a.master) {
    a.master.gain.value = muted ? 0 : 0.9;
  }
}
