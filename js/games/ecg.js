// ECG Rhythm: press as each R wave crosses the gate.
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

  function create() {
    return { score: 0, streak: 0, leads: 5, beats: [], bits: [], wait: 0.3, pace: 1.05, speed: 150, note: null };
  }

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
    const points = perfect ? 100 + s.streak * 10 : 50 + s.streak * 5;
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
    if (s.wait <= 0) {
      s.beats.push({ x: A.W + 44, done: false });
      s.wait = s.pace;
    }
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
      for (const beat of beats) if (Math.abs(x - beat.x) < 60) h += height(x - beat.x);
      return [x, BASE - h];
    });
  }

  function heart(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(255, 79, 129, 0.2)';
    ctx.beginPath();
    ctx.moveTo(x, y + r);
    ctx.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.8, y - r * 1.2, x, y - r * 0.4);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.7, y - r * 0.1, x, y + r);
    ctx.fill();
  }

  function draw(ctx, s) {
    ctx.fillStyle = '#220a24';
    ctx.fillRect(0, 0, A.W, A.H);
    // The heart swells as a spike reaches the line.
    const near = Math.min(...s.beats.map(b => Math.abs(b.x - GATE)), 60);
    heart(ctx, A.W / 2, A.H * 0.4, 62 + (60 - near) * 0.5);

    ctx.fillStyle = 'rgba(255, 209, 102, 0.12)';
    ctx.fillRect(GATE - GOOD, 40, GOOD * 2, A.H - 80);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.2)';
    ctx.fillRect(GATE - PERFECT, 40, PERFECT * 2, A.H - 80);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(GATE - 1, 40, 2, A.H - 80);

    ctx.strokeStyle = s.streak >= 8 ? '#ffd166' : '#ff4f81';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    trace(s.beats).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();

    A.drawParticles(ctx, s.bits);
    if (s.note && s.note.life > 0) A.text(ctx, s.note.text, A.W / 2, 62, 20, s.note.color);
    A.text(ctx, `${Math.round(60 / s.pace)} BPM`, A.W - 14, 22, 18, '#ff9ab5', 'right');
  }

  A.games.ecg = {
    id: 'ecg',
    title: 'ECG Rhythm',
    icon: 'beat',
    hint: 'Tap or press space as each tall spike crosses the line.',
    intro: ['Tap as each spike', 'crosses the line'],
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
