// ECG Reader: press P, QRS or T as that wave crosses the gate.
// The strip is laid out at 200 px per second of ECG and scrolls slower than that.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const GATE = 110;
  const BASE = 214;
  const PERFECT = 10;
  const GOOD = 26;
  const SECOND = 200;
  const F_GAP = 40; // flutter waves, 300 a minute
  const MIX_EVERY = 13; // seconds of strip before Mix changes rhythm

  const RHYTHMS = {
    sinus: { name: 'Sinus', look: 'Every P is followed by a QRS and a T.' },
    afib: { name: 'AFib', look: 'No P waves. QRS comes at irregular times.' },
    flutter: { name: 'Flutter', look: 'Sawtooth. Press P at the two dips before each QRS. T is hidden.' },
    first: { name: '1st degree', look: 'Long PR, the same on every beat.' },
    mobitz1: { name: 'Mobitz I', look: 'PR gets longer until one QRS drops.' },
    mobitz2: { name: 'Mobitz II', look: 'PR stays the same, then a QRS drops.' },
    third: { name: '3rd degree', look: 'P and wide QRS run on separate clocks.' },
    sss: { name: 'Sick sinus', look: 'Slow beats, fast runs and long pauses.' },
    torsades: { name: 'Torsades', look: 'Fast wide QRS twisting around the line. No P or T.' },
    mix: { name: 'Mix', look: 'The rhythm changes as you play.' }
  };
  const LIST = Object.keys(RHYTHMS);

  // Wave shapes as bumps: [offset, height, width]
  const P = [[0, 15, 6]];
  const QRS = [[-8, -12, 2.6], [0, 120, 3], [8, -28, 2.8]];
  const WIDE = [[-14, -14, 6], [0, 105, 8], [17, -42, 8]];
  const T = [[0, 30, 10]];
  const T_DOWN = [[0, -28, 12]];

  let chosen = 'sinus';

  const wave = (type, at, shape, optional) => ({ type, at, shape, optional, done: false, hit: false });

  // One normal beat around its R wave. `pr` is in seconds.
  const beat = (r, pr) => [wave('P', r - pr * SECOND, P), wave('QRS', r, QRS), wave('T', r + 56, T)];

  // Each returns the next stretch of strip: its length and waves, from 0.
  const MAKE = {
    sinus: () => ({ length: 172, waves: beat(60, 0.17) }),
    first: () => ({ length: 196, waves: beat(90, 0.32) }),
    afib() {
      return { length: 104 + Math.floor(Math.random() * 100), waves: [wave('QRS', 30, QRS), wave('T', 86, T)] };
    },
    flutter: () => ({ length: F_GAP * 3, waves: [wave('P', 20, []), wave('P', 60, []), wave('QRS', 100, QRS)] }),
    mobitz1() {
      const waves = [0.18, 0.28, 0.36].flatMap((pr, i) => beat(26 + i * 170 + pr * SECOND, pr));
      waves.push(wave('P', 26 + 3 * 170, P));
      return { length: 4 * 170, waves };
    },
    mobitz2() {
      const conducted = Math.random() < 0.5 ? 2 : 3;
      const waves = [];
      for (let i = 0; i < conducted; i++) waves.push(...beat(62 + i * 170, 0.18));
      waves.push(wave('P', 26 + conducted * 170, P));
      return { length: (conducted + 1) * 170, waves };
    },
    third() {
      // Seven P waves against three escape beats, so they drift apart.
      const length = 7 * 150;
      const waves = [];
      for (let i = 0; i < 3; i++) {
        const r = 120 + i * length / 3;
        waves.push(wave('QRS', r, WIDE), wave('T', r + 84, T_DOWN));
      }
      const start = 20 + Math.random() * 60;
      for (let i = 0; i < 7; i++) {
        const at = start + i * 150;
        // A P buried in a QRS cannot be seen, so missing it is free.
        const hidden = waves.some(w => w.type === 'QRS' && Math.abs(w.at - at) < 24);
        waves.push(wave('P', at, P, hidden));
      }
      return { length, waves };
    },
    sss() {
      const slow = [62, 322].flatMap(r => beat(r, 0.18));
      const fast = [560, 660, 760, 860].flatMap(r => [wave('P', r - 32, P), wave('QRS', r, QRS), wave('T', r + 46, T)]);
      // A long pause follows the fast run.
      return { length: 1300, waves: [...slow, ...fast] };
    },
    torsades() {
      const waves = [];
      for (let i = 0; i < 12; i++) {
        const turn = Math.sin((i + 0.5) * Math.PI / 6);
        const size = Math.sign(turn) * (30 + 75 * Math.abs(turn));
        waves.push(wave('QRS', 28 + i * 56, [[0, size, 9], [26, -size * 0.6, 11]]));
      }
      return { length: 12 * 56, waves };
    }
  };

  // The wavy line under the waves, `x` px into its stretch.
  const BACKGROUND = {
    afib: x => 3.5 * Math.sin(x * 0.42) + 2.5 * Math.sin(x * 0.27 + 1) + 1.5 * Math.sin(x * 0.9),
    // Sawtooth with its dips at 20, 60 and 100.
    flutter(x) {
      const p = (((x - 20) / F_GAP) % 1 + 1) % 1;
      return p < 0.2 ? -17 + 170 * p : 17 - 42.5 * (p - 0.2);
    }
  };

  function extend(s, until) {
    while (s.end < until) {
      if (s.pick === 'mix' && s.end - s.since > MIX_EVERY * SECOND) {
        const others = LIST.filter(id => id !== 'mix' && id !== s.now);
        s.now = others[Math.floor(Math.random() * others.length)];
        s.since = s.end;
      }
      const part = MAKE[s.now]();
      for (const w of part.waves) {
        w.at += s.end;
        s.waves.push(w);
      }
      s.parts.push({ from: s.end, to: s.end + part.length, rhythm: s.now });
      s.end += part.length;
    }
  }

  function create(pick = chosen) {
    const now = pick === 'mix' ? 'sinus' : pick;
    const s = {
      pick, now, since: 0, score: 0, streak: 0, leads: 5, time: 0, rate: 0.45,
      // The strip starts flat, so the first wave arrives from the right edge.
      scrolled: 0, end: A.W - 20, waves: [], parts: [], bits: [], note: null
    };
    extend(s, A.W * 2);
    return s;
  }

  function say(s, text, color) {
    s.note = { text, color, life: 0.8 };
  }

  function slip(s, text) {
    s.streak = 0;
    s.leads -= 1;
    say(s, text, '#ff8ac4');
    A.sfx('lose');
  }

  function press(s, type) {
    if (!s.time) return; // the press that starts the game is free
    const here = s.waves
      .filter(w => !w.done && Math.abs(w.at - s.scrolled - GATE) <= GOOD)
      .sort((a, b) => Math.abs(a.at - s.scrolled - GATE) - Math.abs(b.at - s.scrolled - GATE));
    const target = here.find(w => w.type === type);
    if (!target) {
      slip(s, here.length ? `THAT IS ${here[0].type}` : `NO ${type} HERE`);
      return;
    }
    target.done = target.hit = true;
    s.streak += 1;
    const perfect = Math.abs(target.at - s.scrolled - GATE) <= PERFECT;
    const points = perfect ? 60 + s.streak * 4 : 30 + s.streak * 2;
    s.score += points;
    const color = perfect ? '#7fe3ff' : '#4cd679';
    say(s, `${perfect ? 'PERFECT' : 'GOOD'} ${type} +${points}`, color);
    A.burst(s.bits, GATE, 78, color, perfect ? 12 : 7);
    A.sfx(perfect ? 'power' : 'good');
    s.rate = Math.min(0.85, s.rate + 0.003);
  }

  function update(s, dt) {
    s.time += dt;
    if (s.note) s.note.life -= dt;
    s.scrolled += s.rate * SECOND * dt;
    extend(s, s.scrolled + A.W + 100);
    for (const w of s.waves) {
      if (!w.done && w.at - s.scrolled < GATE - GOOD) {
        w.done = true;
        if (!w.optional) slip(s, `MISSED ${w.type}`);
      }
    }
    s.waves = s.waves.filter(w => w.at - s.scrolled > -60);
    s.parts = s.parts.filter(p => p.to > s.scrolled);
    A.moveParticles(s.bits, dt);
  }

  // Height of the line at one spot on the strip.
  function height(s, u) {
    const part = s.parts.find(p => u >= p.from && u < p.to);
    let h = part && BACKGROUND[part.rhythm] ? BACKGROUND[part.rhythm](u - part.from) : 0;
    for (const w of s.waves) {
      if (Math.abs(u - w.at) > 60) continue;
      for (const [at, size, width] of w.shape) h += size * Math.exp(-(((u - w.at - at) / width) ** 2));
    }
    return h;
  }

  // The rhythm under the gate, which Mix announces as it arrives.
  function current(s) {
    const part = s.parts.find(p => s.scrolled + GATE >= p.from && s.scrolled + GATE < p.to);
    return part ? part.rhythm : (s.parts[0] || { rhythm: s.now }).rhythm;
  }

  function draw(ctx, s) {
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, A.W, A.H);
    ctx.fillStyle = 'rgba(76, 214, 121, 0.13)';
    for (let x = 0; x < A.W; x += 24) ctx.fillRect(x, 0, 1, A.H);
    for (let y = 0; y < A.H; y += 24) ctx.fillRect(0, y, A.W, 1);

    ctx.fillStyle = 'rgba(127, 227, 255, 0.12)';
    ctx.fillRect(GATE - GOOD, 66, GOOD * 2, A.H - 90);
    ctx.fillStyle = 'rgba(127, 227, 255, 0.18)';
    ctx.fillRect(GATE - PERFECT, 66, PERFECT * 2, A.H - 90);
    ctx.fillStyle = '#7fe3ff';
    ctx.fillRect(GATE - 1, 66, 2, A.H - 90);

    ctx.strokeStyle = s.streak >= 12 ? '#7fe3ff' : '#4cd679';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = 0; x <= A.W; x += 2) {
      const y = BASE - height(s, x + s.scrolled);
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();

    // Name each wave once it is answered: green when hit, pink when missed.
    for (const w of s.waves) {
      if (w.done && (w.hit || !w.optional)) {
        A.text(ctx, w.type, w.at - s.scrolled, A.H - 36, 12, w.hit ? '#4cd679' : '#ff8ac4');
      }
    }

    A.drawParticles(ctx, s.bits);
    A.text(ctx, RHYTHMS[current(s)].name.toUpperCase(), 14, 22, 18, '#4cd679', 'left');
    if (s.note && s.note.life > 0) A.text(ctx, s.note.text, A.W / 2, 50, 18, s.note.color);
  }

  const KEYS = { p: 'P', q: 'QRS', r: 'QRS', ' ': 'QRS', t: 'T' };

  A.games.reader = {
    id: 'reader',
    title: 'ECG Reader',
    icon: 'reader',
    hint: 'Keys: P, Q (or space) and T.',
    intro: ['Press P, QRS or T as each', 'wave crosses the line'],
    create,
    update,
    draw,
    key(s, key) {
      if (KEYS[key]) press(s, KEYS[key]);
    },
    buttons: s => [
      ...LIST.map(id => ({ id, label: RHYTHMS[id].name, row: 'shop', pressed: s.pick === id })),
      ...['P', 'QRS', 'T'].map(label => ({ id: label, label, instant: true }))
    ],
    button: press,
    // Picking a rhythm starts a fresh strip.
    choose(id) {
      if (!RHYTHMS[id]) return false;
      chosen = id;
      return true;
    },
    info: s => RHYTHMS[s.pick].look,
    isOver: s => s.leads <= 0,
    score: s => s.score,
    hud: s => `Score ${s.score}   Streak ${s.streak}   Leads ${Math.max(0, s.leads)}/5`,
    overTitle: () => 'LEADS FELL OFF',
    overLine: s => `Final score ${s.score}`,
    RHYTHMS,
    GATE,
    PERFECT
  };
})(typeof window !== 'undefined' ? window : globalThis);
