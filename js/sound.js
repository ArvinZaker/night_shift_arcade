(() => {
  'use strict';

  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function beep(freq, dur = 0.08, type = 'square', vol = 0.08, slideTo = null) {
    const audio = getCtx();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  window.ArcadeSound = {
    setEnabled(val) {
      enabled = Boolean(val);
    },
    isEnabled() {
      return enabled;
    },
    hit() { beep(540, 0.06, 'square', 0.06, 720); },
    brick() { beep(680, 0.07, 'square', 0.07, 960); },
    pew() { beep(880, 0.09, 'sawtooth', 0.05, 220); },
    boom() { beep(150, 0.18, 'sawtooth', 0.09, 45); },
    eat() { beep(520, 0.07, 'triangle', 0.09, 860); },
    power() {
      beep(523, 0.07, 'square', 0.07);
      setTimeout(() => beep(659, 0.07, 'square', 0.07), 65);
      setTimeout(() => beep(784, 0.11, 'square', 0.07), 130);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => beep(f, 0.12, 'triangle', 0.08), idx * 90);
      });
    },
    lose() {
      beep(300, 0.16, 'sawtooth', 0.08, 180);
      setTimeout(() => beep(180, 0.28, 'sawtooth', 0.08, 70), 150);
    }
  };
})();
