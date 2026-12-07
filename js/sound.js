// Tiny synthesised sound effects. Each effect is a list of notes:
// [pitch, seconds, wave, volume, slide-to pitch, delay]
(() => {
  'use strict';

  const EFFECTS = {
    hit: [[540, 0.06, 'square', 0.05, 720]],
    clear: [[680, 0.07, 'square', 0.06, 960]],
    good: [[520, 0.07, 'triangle', 0.08, 860]],
    pop: [[320, 0.07, 'triangle', 0.05, 90]],
    shoot: [[880, 0.05, 'triangle', 0.02, 440]],
    build: [[220, 0.08, 'square', 0.06, 440], [440, 0.08, 'square', 0.05, 660, 0.07]],
    power: [[523, 0.07, 'square', 0.06], [659, 0.07, 'square', 0.06, null, 0.065], [784, 0.11, 'square', 0.06, null, 0.13]],
    win: [[523, 0.12, 'triangle', 0.08], [659, 0.12, 'triangle', 0.08, null, 0.09], [784, 0.12, 'triangle', 0.08, null, 0.18], [1046, 0.2, 'triangle', 0.08, null, 0.27]],
    lose: [[300, 0.16, 'sawtooth', 0.06, 180], [180, 0.28, 'sawtooth', 0.06, 70, 0.15]]
  };

  let audio = null;
  let enabled = true;
  try { enabled = localStorage.getItem('night_shift_arcade_sound') !== 'off'; } catch {}

  function note([pitch, seconds, wave, volume, slideTo, delay = 0]) {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(pitch, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }

  window.ArcadeSound = {
    play(name) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!enabled || !AudioCtx || !EFFECTS[name]) return;
      audio = audio || new AudioCtx();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      EFFECTS[name].forEach(note);
    },
    isEnabled: () => enabled,
    setEnabled(value) {
      enabled = Boolean(value);
      try { localStorage.setItem('night_shift_arcade_sound', enabled ? 'on' : 'off'); } catch {}
    }
  };
})();
