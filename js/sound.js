// Tiny synthesised sound effects with a volume, a mute, a sound scheme and a
// switch for each event. Each effect is a list of notes:
// [pitch, seconds, wave, volume, slide-to pitch, delay]
(() => {
  'use strict';

  const EFFECTS = {
    startup: [[392, 0.18, 'triangle', 0.07], [523, 0.18, 'triangle', 0.07, null, 0.14], [784, 0.4, 'triangle', 0.07, null, 0.28]],
    // Our own short click for moving between folders and pages.
    nav: [[1900, 0.012, 'square', 0.035], [520, 0.035, 'triangle', 0.09, 260, 0.008]],
    open: [[440, 0.07, 'triangle', 0.06, 660]],
    close: [[520, 0.07, 'triangle', 0.06, 300]],
    error: [[220, 0.18, 'square', 0.06], [165, 0.22, 'square', 0.06, null, 0.12]],
    hit: [[540, 0.06, 'square', 0.05, 720]],
    clear: [[680, 0.07, 'square', 0.06, 960]],
    good: [[520, 0.07, 'triangle', 0.08, 860]],
    beep: [[1320, 0.06, 'sine', 0.09], [1760, 0.12, 'sine', 0.08, null, 0.06]],
    urgent: [[1180, 0.06, 'square', 0.025], [1180, 0.06, 'square', 0.025, null, 0.1]],
    sip: [[300, 0.1, 'sine', 0.09, 620], [520, 0.16, 'sine', 0.08, 990, 0.1]],
    pop: [[320, 0.07, 'triangle', 0.05, 90]],
    shoot: [[880, 0.05, 'triangle', 0.02, 440]],
    build: [[220, 0.08, 'square', 0.06, 440], [440, 0.08, 'square', 0.05, 660, 0.07]],
    power: [[523, 0.07, 'square', 0.06], [659, 0.07, 'square', 0.06, null, 0.065], [784, 0.11, 'square', 0.06, null, 0.13]],
    win: [[523, 0.12, 'triangle', 0.08], [659, 0.12, 'triangle', 0.08, null, 0.09], [784, 0.12, 'triangle', 0.08, null, 0.18], [1046, 0.2, 'triangle', 0.08, null, 0.27]],
    lose: [[300, 0.16, 'sawtooth', 0.06, 180], [180, 0.28, 'sawtooth', 0.06, 70, 0.15]]
  };

  // The events listed in the Sounds panel, and which effects each one covers.
  const EVENTS = {
    'Start up': ['startup'],
    'Navigation': ['nav'],
    'Open a window': ['open'],
    'Close a window': ['close'],
    'Error': ['error'],
    'Game moves': ['hit', 'clear', 'good', 'build', 'beep', 'urgent', 'sip'],
    'Germ Defense shots and pops': ['shoot', 'pop'],
    'Boost': ['power'],
    'Win': ['win'],
    'Lose or miss': ['lose']
  };

  const SCHEMES = { arcade: 'Arcade', soft: 'Soft (night shift)', none: 'No sounds' };
  const KEY = 'night_shift_arcade_audio';
  let prefs = { volume: 80, muted: false, scheme: 'arcade', off: [] };
  try {
    if (localStorage.getItem('night_shift_arcade_sound') === 'off') prefs.muted = true;
    Object.assign(prefs, JSON.parse(localStorage.getItem(KEY)) || {});
  } catch {}

  let audio = null;

  function note([pitch, seconds, wave, volume, slideTo, delay = 0]) {
    const soft = prefs.scheme === 'soft';
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = soft ? 'sine' : wave;
    osc.frequency.setValueAtTime(soft ? pitch / 2 : pitch, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(soft ? slideTo / 2 : slideTo, start + seconds);
    gain.gain.setValueAtTime(Math.max(0.0001, volume * (prefs.volume / 100)), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }

  const eventOf = name => Object.keys(EVENTS).find(event => EVENTS[event].includes(name));

  function allowed(name) {
    return !prefs.muted && prefs.volume > 0 && prefs.scheme !== 'none' && !prefs.off.includes(eventOf(name));
  }

  window.ArcadeSound = {
    EVENTS,
    SCHEMES,
    allowed,
    play(name) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx || !EFFECTS[name] || !allowed(name)) return;
      audio = audio || new AudioCtx();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      EFFECTS[name].forEach(note);
    },
    get: () => ({ ...prefs, off: [...prefs.off] }),
    set(changes) {
      Object.assign(prefs, changes);
      try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
      window.dispatchEvent(new window.CustomEvent('arcade-sound'));
    }
  };
})();
