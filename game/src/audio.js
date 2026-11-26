// Skyline Courier — Ring Run: procedural sound, no audio files. A soft engine
// hum whose pitch follows the throttle, a two-note chime for a threaded ring,
// a low thud for a hit. Everything is built with the Web Audio API the first
// time the player interacts, so the page never needs a network request.
export function createAudio() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let wind = null;
  let windGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engine = context.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 62;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(context.destination);
      engine.start();
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 500;
      windGain = context.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter).connect(windGain).connect(context.destination);
      wind.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume();
  }

  function tone(frequency, start, duration, volume, type = 'sine') {
    if (!ensure()) return;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  return {
    unlock,
    /** The engine and wind follow the flight: call every frame while playing. */
    update(throttle, speed, flying) {
      if (!ensure()) return;
      const now = context.currentTime;
      const level = flying ? 0.045 + throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(level, now, 0.1);
      engine.frequency.setTargetAtTime(58 + throttle * 55 + speed * 0.08, now, 0.1);
      windGain.gain.setTargetAtTime(flying ? 0.012 + speed * 0.00012 : 0, now, 0.2);
    },
    ring(combo) {
      if (!ensure()) return;
      const now = context.currentTime;
      const base = 660 + Math.min(combo, 5) * 40;
      tone(base, now, 0.18, 0.16);
      tone(base * 1.5, now + 0.09, 0.28, 0.14);
    },
    hit() {
      if (!ensure()) return;
      const now = context.currentTime;
      tone(90, now, 0.35, 0.3, 'triangle');
      tone(55, now + 0.05, 0.4, 0.25, 'sine');
    },
    over() {
      if (!ensure()) return;
      const now = context.currentTime;
      [523, 659, 784].forEach((frequency, index) => {
        tone(frequency, now + index * 0.16, 0.4, 0.12);
      });
    },
  };
}
