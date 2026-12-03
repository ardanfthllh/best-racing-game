// Synthesised sound, no audio files: a WebAudio engine hum whose pitch
// follows speed, a skid hiss, and short beeps for the countdown and the
// finish. Everything is guarded — in a headless screenshot run there is no
// gesture and no AudioContext, and the game must still play silently.
export function makeAudio() {
  return {
    context: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

/** Call from a user gesture (key, click): build the graph once. */
export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    audio.context = ctx;
    audio.started = true;
    const engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engine.start();
    audio.engine = engine;
    audio.engineGain = engineGain;

    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    noise.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    noise.start();
    audio.skid = noise;
    audio.skidGain = skidGain;
  } catch {
    audio.context = null;
  }
}

/** Engine pitch and skid volume follow the player's car each frame. */
export function updateAudio(audio, speedFrac, drifting, racing) {
  if (!audio.context || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const t = audio.context.currentTime;
  audio.engine.frequency.setTargetAtTime(58 + speedFrac * 190, t, 0.08);
  audio.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedFrac * 0.035 : 0, t, 0.1);
  audio.skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, t, 0.06);
}

/** A short beep: `high` for GO, low for the countdown ticks. */
export function beep(audio, high) {
  if (!audio.context || audio.muted) return;
  try {
    const ctx = audio.context;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = high ? 880 : 440;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (high ? 0.5 : 0.22));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch {
    // Sound is garnish; a failure never stops the race.
  }
}

/** A little two-note chime for crossing the finish line. */
export function chime(audio) {
  beep(audio, true);
  if (!audio.context || audio.muted) return;
  setTimeout(() => beep(audio, true), 160);
}
