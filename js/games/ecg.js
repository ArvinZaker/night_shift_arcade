// ECG Rhythm: press as each R wave crosses the gate. The heart turns slow, fast
// or into torsades as you play.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const GATE = 96;
  const BASE = A.H * 0.64;
  const PERFECT = 12;
  const GOOD = 30;
  const AMP = 130;
  // The P, Q, R, S and T waves as bumps: [offset from R, height, width]
  const WAVES = [[-30, 14, 6], [-8, -12, 2.6], [0, AMP, 3], [8, -28, 2.8], [34, 30, 9]];

  function height(dx) {
    let h = 0;
    for (const [at, size, width] of WAVES) h += size * Math.exp(-(((dx - at) / width) ** 2));
    return h;
  }

  // How each stretch changes the gap between beats, and how long it lasts.
  const PHASES = {
    sinus: { name: 'SINUS', gap: 1, beats: [7, 11] },
    brady: { name: 'BRADY', gap: 1.7, beats: [4, 6] },
    tachy: { name: 'TACHY', gap: 0.62, beats: [8, 12] },
    torsades: { name: 'TORSADES x2', gap: 0.55, beats: [10, 14] }
  };

  const between = ([low, high]) => low + Math.floor(Math.random() * (high - low + 1));

  function create() {
    return {
      score: 0, streak: 0, leads: 5, beats: [], bits: [], wait: 0.3, pace: 1.05, speed: 150, note: null,
      phase: 'sinus', left: 8, count: 0
    };
  }

  // Sinus, then slow or fast. A fast run can twist into torsades.
  function turn(s) {
    if (s.phase === 'tachy' && s.count > 20 && Math.random() < 0.7) s.phase = 'torsades';
    else if (s.phase !== 'sinus') s.phase = 'sinus';
    else s.phase = Math.random() < 0.4 ? 'brady' : 'tachy';
    s.left = between(PHASES[s.phase].beats);
  }

  function spawn(s) {
    if (s.left <= 0) turn(s);
    const phase = PHASES[s.phase];
    const beat = { x: A.W + 44, done: false, phase: s.phase };
    // Torsades spikes grow, shrink and flip.
    if (s.phase === 'torsades') {
      const wind = Math.sin(((s.left % 12) + 0.5) * Math.PI / 6);
      beat.size = Math.sign(wind) * (0.35 + 0.65 * Math.abs(wind));
    }
    const gap = Math.max(0.36, s.pace * phase.gap);
    beat.bpm = Math.round(60 / gap);
    s.beats.push(beat);
    s.wait = gap;
    s.left -= 1;
    s.count += 1;
  }

  // The beat the player is dealing with now.
  const next = s => s.beats.find(b => !b.done);

  function say(s, text, color) {
    s.note = { text, color, life: 0.7 };
  }

  function slip(s, text) {
    s.streak = 0;
    s.leads -= 1;
    say(s, text, '#ff8ac4');
    A.sfx('lose');
  }

  function pulse(s) {
    let best = null;
    for (const b of s.beats) {
      if (!b.done && (!best || Math.abs(b.x - GATE) < Math.abs(best.x - GATE))) best = b;
    }
    const off = best ? Math.abs(best.x - GATE) : Infinity;
    if (off > GOOD) {
      slip(s, 'OFF BEAT');
      return;
    }
    best.done = true;
    s.streak += 1;
    const perfect = off <= PERFECT;
    const points = (perfect ? 100 + s.streak * 10 : 50 + s.streak * 5) * (best.phase === 'torsades' ? 2 : 1);
    s.score += points;
    say(s, `${perfect ? 'PERFECT' : 'GOOD'} +${points}`, perfect ? '#7fe3ff' : '#4cd679');
    A.burst(s.bits, GATE, BASE - AMP, perfect ? '#7fe3ff' : '#4cd679', perfect ? 14 : 8);
    A.sfx(perfect ? 'power' : 'good');
    s.speed = Math.min(300, s.speed + 3);
    s.pace = Math.max(0.5, s.pace - 0.009);
  }

  function update(s, dt) {
    if (s.note) s.note.life -= dt;
    s.wait -= dt;
    if (s.wait <= 0) spawn(s);
    for (let i = s.beats.length - 1; i >= 0; i--) {
      const b = s.beats[i];
      b.x -= s.speed * dt;
      if (!b.done && b.x < GATE - GOOD) {
        b.done = true;
        slip(s, 'MISSED');
      }
      if (b.x < -60) s.beats.splice(i, 1);
    }
    A.moveParticles(s.bits, dt);
  }

  // Sample points along the trace. Every R peak is included exactly, so the
  // spike keeps the same height while it scrolls.
  function trace(beats) {
    const xs = [];
    for (let x = 0; x <= A.W; x += 2) xs.push(x);
    for (const b of beats) if (b.x >= 0 && b.x <= A.W) xs.push(b.x);
    xs.sort((a, b) => a - b);
    return xs.map(x => {
      let h = 0;
      for (const beat of beats) {
        const dx = x - beat.x;
        if (Math.abs(dx) >= 60) continue;
        // A torsades beat is one wide swing in place of P, QRS and T.
        if (beat.size) h += AMP * beat.size * (Math.exp(-((dx / 9) ** 2)) - 0.55 * Math.exp(-(((dx - 22) / 11) ** 2)));
        else h += height(dx);
      }
      return [x, BASE - h];
    });
  }

  function heart(ctx, x, y, r) {
    ctx.fillStyle = '#e00000';
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.2, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.7, y - r * 0.1, x, y + r);
    ctx.fill();
  }

  // Windows XP program look: grey frame, sunk black monitor, red counter.
  function draw(ctx, s) {
    const now = next(s) || { phase: 'sinus', bpm: Math.round(60 / s.pace) };
    ctx.fillStyle = '#ece9d8';
    ctx.fillRect(0, 0, A.W, A.H);
    A.bevel(ctx, 4, 44, A.W - 8, A.H - 48, now.phase === 'torsades' ? '#3d0000' : '#000000', true);

    ctx.save();
    ctx.beginPath();
    ctx.rect(7, 47, A.W - 14, A.H - 54);
    ctx.clip();
    ctx.fillStyle = '#0f3d1f';
    for (let x = 7; x < A.W; x += 20) ctx.fillRect(x, 47, 1, A.H);
    for (let y = 47; y < A.H; y += 20) ctx.fillRect(7, y, A.W, 1);

    ctx.fillStyle = 'rgba(255, 230, 0, 0.14)';
    ctx.fillRect(GATE - GOOD, 47, GOOD * 2, A.H);
    ctx.fillStyle = 'rgba(255, 230, 0, 0.24)';
    ctx.fillRect(GATE - PERFECT, 47, PERFECT * 2, A.H);
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(GATE - 1, 47, 2, A.H);

    ctx.strokeStyle = s.streak >= 8 ? '#ffe600' : '#00ff66';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trace(s.beats).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    A.drawParticles(ctx, s.bits);
    if (s.note && s.note.life > 0) A.text(ctx, s.note.text, A.W / 2, 68, 20, s.note.color);
    ctx.restore();

    // Rhythm name, a heart that swells as a spike reaches the line, rate.
    A.bevel(ctx, 4, 4, 270, 34, '#ffffff', true);
    A.text(ctx, PHASES[now.phase].name, 16, 22, 17, now.phase === 'sinus' ? '#000000' : '#c00000', 'left');
    A.bevel(ctx, 282, 4, 48, 34, '#ece9d8', false);
    const near = Math.min(...s.beats.map(b => Math.abs(b.x - GATE)), 60);
    heart(ctx, 305, 21, 8 + (60 - near) * 0.06);
    A.bevel(ctx, 338, 4, A.W - 342, 34, '#000000', true);
    A.text(ctx, `${now.bpm} BPM`, A.W - 16, 22, 20, '#ff2020', 'right');
  }

  A.games.ecg = {
    id: 'ecg',
    title: 'ECG Rhythm',
    icon: 'beat',
    hint: 'Tap or press space as each tall spike crosses the line.',
    intro: ['Tap as each spike', 'crosses the line'],
    PHASES,
    create,
    update,
    draw,
    key(s, key) {
      if (key === ' ' || key === 'ArrowUp') pulse(s);
    },
    tap: s => pulse(s),
    isOver: s => s.leads <= 0,
    score: s => s.score,
    hud: s => `Score ${s.score}   Streak ${s.streak}   Leads ${Math.max(0, s.leads)}/5`,
    overTitle: () => 'LEADS FELL OFF',
    overLine: s => `Final score ${s.score}`,
    GATE,
    BASE,
    AMP,
    trace
  };
})(typeof window !== 'undefined' ? window : globalThis);
