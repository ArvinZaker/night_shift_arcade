// The night shift clock: 19:00 to 07:00 passes while a game is being played,
// the sky goes from night to dawn, and then the shift is over.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };
  const START = 19 * 60;
  const HOURS = 12;
  // How far through the shift, then the sky's colour and strength there.
  const SKY = [[0, 6, 12, 46, 0.72], [0.55, 14, 18, 66, 0.66], [0.75, 72, 42, 110, 0.5], [0.9, 236, 122, 110, 0.32], [1, 255, 190, 120, 0.12]];

  function time(progress) {
    const minutes = (START + Math.floor((Math.min(1, progress) * HOURS * 60) / 10) * 10) % (24 * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  function sky(progress) {
    const p = Math.max(0, Math.min(1, progress));
    const next = Math.max(1, SKY.findIndex(stop => stop[0] >= p));
    const a = SKY[next - 1];
    const b = SKY[next];
    const mix = i => a[i] + (b[i] - a[i]) * ((p - a[0]) / (b[0] - a[0]));
    return `rgba(${Math.round(mix(1))}, ${Math.round(mix(2))}, ${Math.round(mix(3))}, ${mix(4).toFixed(2)})`;
  }

  let elapsed = 0;
  let over = false;
  let shown = '';

  const length = () => Number(A.settings.get().shift);

  function paint() {
    const box = document.getElementById('sky');
    const running = length() > 0 && elapsed > 0;
    const progress = running ? elapsed / length() : 0;
    box.classList.toggle('is-on', running);
    if (!running) {
      if (shown) {
        shown = '';
        A.showClock();
      }
      return;
    }
    const now = time(progress);
    box.style.setProperty('--sky-tint', sky(progress));
    box.style.setProperty('--stars', String(Math.max(0, Math.min(1, (0.8 - progress) * 4))));
    box.style.setProperty('--sun', String(Math.max(0, (progress - 0.7) / 0.3)));
    if (now !== shown) {
      shown = now;
      A.showClock();
    }
  }

  function finish() {
    over = true;
    A.pauseFront();
    const box = document.createElement('div');
    box.className = 'shift-over';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Shift over');
    box.innerHTML = '<h3>07:00. Shift over.</h3><p>You made it to morning. Sign out, drink some water and get some sleep.</p><button type="button" class="btn primary">Good night</button>';
    box.querySelector('button').addEventListener('click', () => {
      box.remove();
      elapsed = 0;
      over = false;
      paint();
    });
    document.body.append(box);
    A.sfx('good');
  }

  // Called every frame; `playing` is true while a game is running in front.
  function step(dt, playing) {
    if (over) return;
    if (length() <= 0) {
      if (elapsed) elapsed = 0;
    } else if (playing) {
      elapsed += dt;
    }
    paint();
    if (length() > 0 && elapsed >= length()) finish();
  }

  A.shift = { step, time, sky, label: () => (shown ? `Shift ${shown}` : '') };
  if (typeof module !== 'undefined') module.exports = A.shift;
})(typeof window !== 'undefined' ? window : globalThis);
