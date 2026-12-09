// Arrhythmia Simulator, and the game its Play it button opens.
//
// Wave shapes: the ECGSYN dynamical model, McSharry, Clifford, Tarassenko and
// Smith, IEEE Trans Biomed Eng 2003;50:289-294 (parameter values from
// physionet.org/content/ecgsyn). Each wave is driven on its own clock so that P
// and QRS can come apart, as they do in heart block.
// Fibrillation and flutter waves: the sawtooth model of Stridh and Sornmo 2001,
// as written in the PhysioNet AF simulator by Petrenas and colleagues.
// Rates, intervals, ratios and electrolyte levels: Life in the Fast Lane ECG
// Library. PR, QRS, ST and QT sizes for electrolytes: LITFL and the F1000
// ECGSim-Advanced paper (Bussuri and colleagues 2026).
// The paper is drawn at 25 mm/s and 10 mm/mV: 200 px a second, 80 px a mV.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const GATE = 110;
  const BASE = 214;
  const PERFECT = 10;
  const GOOD = 26;
  const SECOND = 200;
  const MV = 80;
  const F_RATE = 5; // flutter waves a second, 300 a minute
  const MIX_EVERY = 13; // seconds of strip before Mix changes rhythm

  // ---- ECGSYN ----

  // P, Q, R, S, T: angle in degrees, size and width of each.
  const THETA = [-70, -15, 0, 15, 100];
  const SIZE = [1.2, -5, 30, -7.5, 0.75];
  const WIDTH = [0.25, 0.1, 0.1, 0.1, 0.4];

  // One of the five terms for a beat whose R is at `t`, at heart rate `hr`.
  // The model's rate corrections are applied to its angle and width.
  function term(i, t, hr, wide = 1, size = 1) {
    const fact = Math.sqrt(hr / 60);
    const angleFact = [Math.sqrt(fact), fact, 1, fact, Math.sqrt(fact)][i];
    const w = (2 * Math.PI * hr) / 60;
    const qrs = i > 0 && i < 4 ? wide : 1;
    return {
      t: t + (THETA[i] * Math.PI / 180 * angleFact * qrs) / w,
      a: (SIZE[i] * size) / (qrs * qrs),
      b: WIDTH[i] * fact * qrs,
      w
    };
  }
  const reach = e => (6 * e.b) / e.w;

  // The model's z equation: dz/dt = -sum(a * dθ * exp(-dθ²/2b²)) - z
  function slope(events, t, z) {
    let sum = -z;
    for (const e of events) {
      const d = e.w * (t - e.t);
      if (Math.abs(d) < 6 * e.b) sum -= e.a * d * Math.exp(-(d * d) / (2 * e.b * e.b));
    }
    return sum;
  }

  // The model scales its output to 1.6 mV from lowest to highest point.
  const GAIN = (() => {
    const beat = [0, 1, 2, 3, 4].map(i => term(i, 0.5, 60));
    let z = 0;
    let low = 0;
    let high = 0;
    for (let t = 0; t < 1; t += 0.001) {
      z += slope(beat, t, z) * 0.001;
      low = Math.min(low, z);
      high = Math.max(high, z);
    }
    return 1.6 / (high - low);
  })();

  // ---- Fibrillation and flutter waves ----

  // Three harmonics of a sawtooth, size `al` mV.
  function saw(theta, al) {
    let y = 0;
    for (let i = 1; i <= 3; i++) y += (2 / (i * Math.PI)) * al * Math.sin(i * theta);
    return y;
  }

  const BACKGROUND = {
    // Fibrillation: 6 a second, wandering in rate and size.
    afib(t) {
      const theta = 2 * Math.PI * 6 * t + (0.25 / 0.2) * Math.sin(2 * Math.PI * 0.2 * t);
      return -saw(theta, 0.08 + (0.08 / 3) * Math.sin(2 * Math.PI * 0.2 * t));
    },
    // Typical flutter in lead II: quick rise, slow fall.
    flutter: t => saw(2 * Math.PI * F_RATE * t, 0.2)
  };

  // Where the dip of a flutter wave sits within its cycle, in seconds.
  const DIP = (() => {
    let best = 0;
    for (let t = 0; t < 1 / F_RATE; t += 0.001) {
      if (BACKGROUND.flutter(t) < BACKGROUND.flutter(best)) best = t;
    }
    return best;
  })();

  // ---- Rhythms ----

  const wave = (type, t, events, optional) => ({ type, t, events, optional, done: false, hit: false });
  const pWave = (t, pr, hr, optional) => {
    // `t` is the time of the P peak.
    const event = term(0, 0, hr);
    event.t = t;
    return wave('P', t, [event], optional);
  };
  const qrsWave = (t, hr, wide = 1) => wave('QRS', t, [1, 2, 3].map(i => term(i, t, hr, wide)));
  const tWave = (t, hr, size = 1, later = 0) => {
    const event = term(4, t, hr, 1, size);
    event.t += later;
    return wave('T', event.t, [event]);
  };
  // A conducted beat with its R at `r` and `pr` seconds from P to R.
  const beat = (r, pr, hr) => [pWave(r - pr, pr, hr), qrsWave(r, hr), tWave(r, hr)];

  // Each returns the next stretch of strip: seconds long, and its waves.
  const MAKE = {
    sinus(rate) {
      return { length: 60 / rate, waves: beat(0.3, 0.17, rate) };
    },
    first(rate) {
      return { length: 60 / rate, waves: beat(0.45, 0.3, rate) };
    },
    afib(rate) {
      const length = (60 / rate) * (0.65 + Math.random() * 0.7);
      return { length, waves: [qrsWave(0.1, rate), tWave(0.1, rate)] };
    },
    flutter(rate, ratio) {
      const gap = 1 / F_RATE;
      const pulseRate = (60 * F_RATE) / ratio;
      const waves = [];
      for (let i = 0; i < ratio - 1; i++) waves.push(wave('P', DIP + i * gap, []));
      waves.push(qrsWave(DIP + (ratio - 1) * gap, pulseRate));
      return { length: ratio * gap, waves };
    },
    // PR lengthens, most between the first two beats, then one QRS drops.
    mobitz1(rate, prs) {
      const pp = 60 / rate;
      const waves = prs.flatMap((pr, i) => beat(0.15 + i * pp + pr, pr, rate));
      waves.push(pWave(0.15 + prs.length * pp, 0.2, rate));
      return { length: (prs.length + 1) * pp, waves };
    },
    // PR stays the same. `ratio` is [P waves, QRS complexes] in each group.
    mobitz2(rate, [ps, qrs]) {
      const pp = 60 / rate;
      const waves = [];
      for (let i = 0; i < ps; i++) {
        if (i < qrs) waves.push(...beat(0.32 + i * pp, 0.17, rate));
        else waves.push(pWave(0.15 + i * pp, 0.17, rate));
      }
      return { length: ps * pp, waves };
    },
    // Atria at 90, a wide escape rhythm below.
    third(rate) {
      const rr = 60 / rate;
      const length = rr * 4;
      const waves = [];
      for (let i = 0; i < 4; i++) {
        const r = 0.5 + i * rr;
        // The T of a wide beat is broad and points the other way.
        waves.push(qrsWave(r, rate, 2.5), tWave(r, rate, -1, 0.08));
      }
      const pp = 60 / 90;
      for (let t = 0.1 + Math.random() * 0.4; t < length; t += pp) {
        // A P buried in a QRS cannot be seen, so missing it is free.
        const hidden = waves.some(w => w.type === 'QRS' && Math.abs(w.t - t) < 0.12);
        waves.push(pWave(t, 0.17, 90, hidden));
      }
      return { length, waves };
    },
    // Slow sinus beats, a pause over 3 seconds, a junctional run at 140.
    sss() {
      const slow = [0.4, 1.9].flatMap(r => beat(r, 0.18, 40));
      const run = [];
      for (let i = 0; i < 5; i++) {
        const r = 5.5 + (i * 60) / 140;
        run.push(qrsWave(r, 140), tWave(r, 140));
      }
      return { length: 8, waves: [...slow, ...run] };
    },
    // Wide beats at 200 whose size and direction wind around the line.
    torsades() {
      const rr = 60 / 200;
      const waves = [];
      for (let i = 0; i < 12; i++) {
        const turn = Math.sin(((i + 0.5) * Math.PI) / 6);
        const size = Math.sign(turn) * (0.25 + 0.75 * Math.abs(turn));
        const t = 0.1 + i * rr;
        waves.push(wave('QRS', t, [term(2, t, 200, 3, size), term(3, t + 0.05, 200, 3, size * 2)]));
      }
      return { length: 12 * rr, waves };
    }
  };

  // ---- Electrolytes ----

  // A bump given in millivolts and seconds, put into the model's terms.
  function bump(t, mv, sigma, hr) {
    const w = (2 * Math.PI * hr) / 60;
    const b = sigma * w;
    return { t, a: (mv * w) / (GAIN * b * b), b, w };
  }

  // A sinus beat with its parts changed: sizes are multiples of normal, `late`
  // moves the T (seconds), `st` and `u` and `osborn` are in millivolts.
  function altered({ pr = 0.17, p = 1, wide = 1, t = 1, narrow = 1, late = 0, st = 0, u = 0, osborn = 0 }) {
    const hr = 70;
    const r = 0.35;
    const waves = [];
    if (p) {
      const wave = pWave(r - pr, pr, hr);
      wave.events[0].a *= p;
      waves.push(wave);
    }
    const qrs = qrsWave(r, hr, wide);
    if (osborn) qrs.events.push(bump(r + 0.07 * wide, osborn, 0.016, hr));
    waves.push(qrs);
    const wave = tWave(r, hr, t, late);
    const peak = wave.events[0];
    // A narrower T keeps its height, so it looks peaked.
    peak.a /= narrow * narrow;
    peak.b *= narrow;
    if (st) wave.events.push(bump(r + 0.13, -st, 0.045, hr));
    if (u) wave.events.push(bump(peak.t + 0.2, u, 0.045, hr));
    waves.push(wave);
    return { length: 60 / hr, waves };
  }

  // Potassium and calcium. Each level runs from mild to severe.
  const LEVELS = {
    hyperk: [
      ['5.5', { t: 1.4, narrow: 0.85 }, 'T waves a little taller.'],
      ['6.0', { t: 2, narrow: 0.65 }, 'Tall, peaked T waves.'],
      ['6.5', { t: 2.3, narrow: 0.6, pr: 0.24, p: 0.6 }, 'Peaked T. PR longer, P flatter.'],
      ['7.0', { t: 2.3, narrow: 0.65, pr: 0.24, p: 0.35, wide: 1.6 }, 'Wide QRS and a faint P.'],
      ['8.0', { t: 2.2, narrow: 0.75, p: 0, wide: 2.4 }, 'P gone. QRS very wide.'],
      ['9.0', null, 'Sine wave. Arrest is close.']
    ],
    hypok: [
      ['3.4', { t: 0.85 }, 'Little change yet.'],
      ['3.0', { t: 0.6 }, 'T waves lower.'],
      ['2.7', { t: 0.35, u: 0.12, st: 0.05 }, 'Flat T and a U wave.'],
      ['2.4', { t: 0.15, u: 0.22, st: 0.08, pr: 0.22, p: 1.3 }, 'ST depression, large U, taller P, longer PR.'],
      ['1.7', { t: -0.35, u: 0.32, st: 0.12, pr: 0.24, p: 1.4 }, 'T inverted, U dominates.']
    ],
    hyperca: [
      ['2.7', { late: -0.02 }, 'QT slightly short.'],
      ['3.0', { late: -0.05 }, 'Short QT.'],
      ['3.4', { late: -0.09 }, 'Very short ST segment.'],
      ['4.1', { late: -0.12, osborn: 0.25 }, 'Very short QT and Osborn waves.']
    ],
    hypoca: [
      ['2.1', { late: 0.02 }, 'QT near normal.'],
      ['1.9', { late: 0.05 }, 'Long ST segment, normal T.'],
      ['1.6', { late: 0.08 }, 'Longer ST segment and QT.'],
      ['1.4', { late: 0.11 }, 'QT near 500 ms. T unchanged.']
    ]
  };

  for (const id of Object.keys(LEVELS)) {
    MAKE[id] = (rate, [, shape]) => {
      if (shape) return altered(shape);
      // The sine wave has no separate P or T.
      return { length: 1.8, waves: [wave('QRS', 0.225, []), wave('QRS', 1.125, [])] };
    };
  }
  BACKGROUND.sine = t => 0.7 * Math.sin((2 * Math.PI * t) / 0.9);

  // ---- The list ----

  // `step` is what Slower and Faster change. `dial` is what the slider changes.
  const dial = (label, names, values, start) => ({ label, names, values, start });
  const level = (label, id, start) => dial(label, LEVELS[id].map(l => `${l[0]} mmol/L`), LEVELS[id], start);

  const RHYTHMS = {
    sinus: { name: 'Sinus', look: 'Every P is followed by a QRS and a T.', rate: 70, step: [10, 40, 150] },
    afib: { name: 'AFib', look: 'No P waves. QRS comes at irregular times.', rate: 110, step: [10, 50, 170] },
    flutter: {
      name: 'Flutter', look: 'Sawtooth at 300 a minute. The dips before each QRS count as P. T is hidden.',
      dial: dial('Block', ['2:1', '3:1', '4:1'], [2, 3, 4], 1)
    },
    first: { name: '1st degree', look: 'PR over 200 ms, the same on every beat.', rate: 70, step: [10, 40, 120] },
    mobitz1: {
      name: 'Mobitz I', look: 'PR gets longer until one QRS drops.', rate: 70, step: [10, 50, 100],
      dial: dial('P to QRS', ['3:2', '4:3', '5:4'], [[0.2, 0.32], [0.2, 0.3, 0.36], [0.2, 0.29, 0.34, 0.37]], 1)
    },
    mobitz2: {
      name: 'Mobitz II', look: 'PR stays the same, then a QRS drops.', rate: 70, step: [10, 50, 100],
      dial: dial('P to QRS', ['4:3', '3:2', '2:1', '3:1'], [[4, 3], [3, 2], [2, 1], [3, 1]], 0)
    },
    third: { name: '3rd degree', look: 'P and wide QRS run on separate clocks.', rate: 40, step: [5, 25, 60] },
    sss: { name: 'Sick sinus', look: 'Slow beats, a pause over 3 seconds, then a fast run without P waves.' },
    torsades: { name: 'Torsades', look: 'Fast wide QRS twisting around the line.' },
    mix: { name: 'Mix', look: 'The rhythm changes as you go.' },
    hyperk: { name: 'High K', group: 'salts', dial: level('Potassium', 'hyperk', 1) },
    hypok: { name: 'Low K', group: 'salts', dial: level('Potassium', 'hypok', 2) },
    hyperca: { name: 'High Ca', group: 'salts', dial: level('Calcium', 'hyperca', 1) },
    hypoca: { name: 'Low Ca', group: 'salts', dial: level('Calcium', 'hypoca', 1) }
  };
  const GROUPS = { rhythms: 'Arrhythmias', salts: 'Electrolytes' };
  const groupOf = id => RHYTHMS[id].group || 'rhythms';
  const listOf = group => Object.keys(RHYTHMS).filter(id => groupOf(id) === group);

  const chosen = { watch: 'sinus', practice: 'sinus' }; // rhythm picked in each
  const rates = {};
  const dials = {}; // slider position of each rhythm

  const rateOf = id => rates[id] || RHYTHMS[id].rate;
  const dialAt = id => (id in dials ? dials[id] : RHYTHMS[id].dial.start);
  const dialValue = id => (RHYTHMS[id].dial ? RHYTHMS[id].dial.values[dialAt(id)] : undefined);

  // ---- The strip ----

  // Lays out beats past `until` (px), then runs the model up to it.
  function extend(s, until) {
    while (s.end < until + 2 * SECOND) {
      if (s.pick === 'mix' && s.end - s.since > MIX_EVERY * SECOND) {
        const others = listOf('rhythms').filter(id => id !== 'mix' && id !== s.now);
        s.now = others[Math.floor(Math.random() * others.length)];
        s.since = s.end;
      }
      const part = MAKE[s.now](rateOf(s.now), dialValue(s.now));
      // At the highest potassium the whole line is one sine wave.
      const under = s.now === 'hyperk' && !dialValue(s.now)[1] ? 'sine' : s.now;
      const from = s.end / SECOND;
      for (const w of part.waves) {
        w.at = s.end + w.t * SECOND;
        for (const e of w.events) {
          e.t += from;
          s.events.push(e);
        }
        s.waves.push(w);
      }
      s.parts.push({ from: s.end, to: s.end + part.length * SECOND, rhythm: s.now, under });
      s.end += part.length * SECOND;
    }
    let next = s.first + s.samples.length;
    const step = 1 / (SECOND * 5);
    for (; next < until; next++) {
      const t = next / SECOND;
      const near = s.events.filter(e => Math.abs(e.t - t) < reach(e) + 0.01);
      for (let k = 0; k < 5; k++) s.z += slope(near, t + k * step, s.z) * step;
      const part = s.parts.find(p => next >= p.from && next < p.to);
      const under = part && BACKGROUND[part.under];
      s.samples.push(s.z * GAIN + (under ? under(t - part.from / SECOND) : 0));
    }
  }

  // How much strip is on screen: one big row in practice, two small in the simulator.
  const span = s => (s.mode === 'watch' ? A.W * 4 : A.W);

  function create(pick, mode) {
    const now = pick === 'mix' ? 'sinus' : pick;
    // In practice the strip starts flat, so the first wave arrives from the right.
    const lead = mode === 'watch' ? 0 : A.W - 20;
    const s = {
      pick, mode, now, since: lead, score: 0, streak: 0, leads: 5, time: 0, rate: 0.45, frozen: false,
      scrolled: 0, end: lead, waves: [], parts: [], events: [], samples: [], first: 0, z: 0, bits: [], note: null
    };
    extend(s, span(s) + 4);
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
    if (s.mode !== 'practice' || !s.time) return; // the press that starts the game is free
    const off = w => Math.abs(w.at - s.scrolled - GATE);
    const here = s.waves.filter(w => !w.done && off(w) <= GOOD).sort((a, b) => off(a) - off(b));
    const target = here.find(w => w.type === type);
    if (!target) {
      slip(s, here.length ? `THAT IS ${here[0].type}` : `NO ${type} HERE`);
      return;
    }
    target.done = target.hit = true;
    s.streak += 1;
    const perfect = off(target) <= PERFECT;
    const points = perfect ? 60 + s.streak * 4 : 30 + s.streak * 2;
    s.score += points;
    const color = perfect ? '#7fe3ff' : '#4cd679';
    say(s, `${perfect ? 'PERFECT' : 'GOOD'} ${type} +${points}`, color);
    A.burst(s.bits, GATE, 78, color, perfect ? 12 : 7);
    A.sfx(perfect ? 'power' : 'good');
    s.rate = Math.min(0.85, s.rate + 0.003);
  }

  function update(s, dt) {
    if (s.frozen) return;
    s.time += dt;
    if (s.note) s.note.life -= dt;
    // The simulator runs in real time.
    s.scrolled += (s.mode === 'watch' ? 1 : s.rate) * SECOND * dt;
    extend(s, s.scrolled + span(s) + 4);
    if (s.mode === 'practice') {
      for (const w of s.waves) {
        if (!w.done && w.at - s.scrolled < GATE - GOOD) {
          w.done = true;
          if (!w.optional) slip(s, `MISSED ${w.type}`);
        }
      }
    }
    const gone = Math.floor(s.scrolled) - 60 - s.first;
    if (gone > 0) {
      s.samples.splice(0, gone);
      s.first += gone;
    }
    s.waves = s.waves.filter(w => w.at - s.scrolled > -60);
    s.parts = s.parts.filter(p => p.to > s.scrolled - 60);
    s.events = s.events.filter(e => e.t + reach(e) > s.scrolled / SECOND - 0.5);
    A.moveParticles(s.bits, dt);
  }

  // Millivolts at one spot on the strip.
  const volts = (s, u) => s.samples[Math.round(u) - s.first] || 0;

  const rhythmAt = (s, u) => (s.parts.find(p => u >= p.from && u < p.to) || { rhythm: s.now }).rhythm;

  // Beats a minute over the last stretch of the strip.
  function pulse(s) {
    const upTo = s.scrolled + (s.mode === 'watch' ? span(s) : GATE + A.W);
    const times = s.waves.filter(w => w.type === 'QRS' && w.at <= upTo).slice(-8).map(w => w.at);
    if (times.length < 2) return null;
    return Math.round((60 * SECOND * (times.length - 1)) / (times[times.length - 1] - times[0]));
  }

  // ECG paper: a faint line each mm and a stronger one each 5 mm.
  function paper(ctx, mm) {
    ctx.fillStyle = '#04130f';
    ctx.fillRect(0, 0, A.W, A.H);
    for (const [every, alpha] of [[mm, 0.07], [mm * 5, 0.2]]) {
      ctx.fillStyle = `rgba(76, 214, 121, ${alpha})`;
      for (let x = 0; x < A.W; x += every) ctx.fillRect(x, 0, 1, A.H);
      for (let y = 0; y < A.H; y += every) ctx.fillRect(0, y, A.W, 1);
    }
  }

  // One row of trace from strip position `from`, drawn at `zoom`.
  function line(ctx, s, from, base, zoom) {
    ctx.beginPath();
    for (let x = 0; x <= A.W; x++) {
      // When shrunk, keep the sharpest sample under this pixel so R keeps its height.
      const u = from + x / zoom;
      let v = volts(s, u);
      for (let k = 1; k < 1 / zoom; k++) {
        const next = volts(s, u + k);
        if (Math.abs(next) > Math.abs(v)) v = next;
      }
      const y = base - v * MV * zoom;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  function draw(ctx, s) {
    const watch = s.mode === 'watch';
    paper(ctx, watch ? 4 : 8);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.streak >= 12 ? '#7fe3ff' : '#4cd679';

    if (watch) {
      // Two rows of 4.8 seconds each, the lower one newer.
      ctx.lineWidth = 1.8;
      [150, 290].forEach((base, row) => {
        const from = s.scrolled + row * A.W * 2;
        line(ctx, s, from, base, 0.5);
        for (const w of s.waves) {
          const x = (w.at - from) / 2;
          if (!w.optional && x >= 0 && x < A.W) A.text(ctx, w.type, x, base + (w.type === 'P' ? 38 : w.type === 'T' ? 50 : 44), 9, '#7fe3ff');
        }
      });
    } else {
      ctx.fillStyle = 'rgba(127, 227, 255, 0.12)';
      ctx.fillRect(GATE - GOOD, 66, GOOD * 2, A.H - 90);
      ctx.fillStyle = 'rgba(127, 227, 255, 0.18)';
      ctx.fillRect(GATE - PERFECT, 66, PERFECT * 2, A.H - 90);
      ctx.fillStyle = '#7fe3ff';
      ctx.fillRect(GATE - 1, 66, 2, A.H - 90);
      ctx.lineWidth = 2.5;
      line(ctx, s, s.scrolled, BASE, 1);
      // Name each wave once it is answered: green when hit, pink when missed.
      for (const w of s.waves) {
        if (w.done && (w.hit || !w.optional)) {
          A.text(ctx, w.type, w.at - s.scrolled, A.H - 36, 12, w.hit ? '#4cd679' : '#ff8ac4');
        }
      }
    }

    A.drawParticles(ctx, s.bits);
    const id = rhythmAt(s, s.scrolled + (watch ? span(s) - 2 : GATE));
    A.text(ctx, RHYTHMS[id].name.toUpperCase(), 14, 22, 18, '#4cd679', 'left');
    const bpm = pulse(s);
    if (watch && bpm) A.text(ctx, `HR ${bpm}`, A.W - 14, 22, 18, '#4cd679', 'right');
    if (s.note && s.note.life > 0) A.text(ctx, s.note.text, A.W / 2, 50, 18, s.note.color);
  }

  // Three ways to press each wave: A S D, the letters P Q T, or 1 2 3.
  const KEYS = { a: 'P', s: 'QRS', d: 'T', p: 'P', q: 'QRS', t: 'T', 1: 'P', 2: 'QRS', 3: 'T', ' ': 'QRS' };
  const BUTTONS = [['P', 'A P 1'], ['QRS', 'S Q 2'], ['T', 'D T 3']];

  // A group, a rhythm, or Slower and Faster. Each starts a fresh strip.
  function choose(mode, id) {
    if (RHYTHMS[id]) {
      chosen[mode] = id;
    } else if (GROUPS[id]) {
      if (groupOf(chosen[mode]) !== id) chosen[mode] = listOf(id)[0];
    } else if (id === 'slower' || id === 'faster') {
      const rule = RHYTHMS[chosen[mode]].step;
      if (rule) {
        const [step, low, high] = rule;
        const next = rateOf(chosen[mode]) + (id === 'faster' ? step : -step);
        rates[chosen[mode]] = Math.max(low, Math.min(high, next));
      }
    } else {
      return false;
    }
    return true;
  }

  // The slider moved.
  function slide(mode, position) {
    const id = chosen[mode];
    if (RHYTHMS[id].dial) dials[id] = position;
  }

  function slider(s) {
    const rule = RHYTHMS[s.pick].dial;
    return rule ? { label: rule.label, names: rule.names, at: dialAt(s.pick) } : null;
  }

  const picker = s => [
    ...Object.entries(GROUPS).map(([id, label]) => ({ id, label, row: 'groups', pressed: groupOf(s.pick) === id })),
    ...listOf(groupOf(s.pick)).map(id => ({ id, label: RHYTHMS[id].name, icon: `rhythm-${id}`, row: 'shop', pressed: s.pick === id }))
  ];
  const look = s => (groupOf(s.pick) === 'salts' ? dialValue(s.pick)[2] : RHYTHMS[s.pick].look);

  const shared = {
    update,
    draw,
    info: look,
    slider,
    score: s => s.score,
    RHYTHMS,
    GATE,
    PERFECT,
    volts,
    pulse
  };

  A.games.simulator = {
    ...shared,
    id: 'simulator',
    title: 'Arrhythmia Simulator',
    icon: 'simulator',
    hint: 'F freezes. Waves: ECGSYN (McSharry 2003) and Stridh and Sörnmo 2001.',
    autoStart: true,
    create: (pick = chosen.watch) => create(pick, 'watch'),
    key(s, key) {
      if (key === 'f' || key === ' ') s.frozen = !s.frozen;
    },
    buttons: s => [
      ...picker(s),
      { id: 'freeze', label: 'Freeze', icon: 'freeze', pressed: s.frozen },
      { id: 'slower', label: 'Slower', icon: 'slower', disabled: !RHYTHMS[s.pick].step },
      { id: 'faster', label: 'Faster', icon: 'faster', disabled: !RHYTHMS[s.pick].step },
      { id: 'play', label: 'Play it', icon: 'play', primary: true }
    ],
    button(s, id) {
      if (id === 'freeze') s.frozen = !s.frozen;
      // Opens the game on the rhythm being watched.
      if (id === 'play') {
        chosen.practice = s.pick;
        if (A.play) A.play('reader');
      }
    },
    choose: id => choose('watch', id),
    slide: position => slide('watch', position),
    isOver: () => false,
    hud: () => '25 mm/s   10 mm/mV'
  };

  A.games.reader = {
    ...shared,
    id: 'reader',
    title: 'Arrhythmia Game',
    icon: 'simulator',
    hint: 'Keys: A S D, P Q T or 1 2 3 for P, QRS and T.',
    intro: ['Press P, QRS or T as each', 'wave crosses the line'],
    create: (pick = chosen.practice) => create(pick, 'practice'),
    key(s, key) {
      if (KEYS[key]) press(s, KEYS[key]);
    },
    buttons: s => [
      ...picker(s),
      ...BUTTONS.map(([label, keys]) => ({ id: label, label, keys, instant: true }))
    ],
    button: press,
    choose: id => choose('practice', id),
    slide: position => slide('practice', position),
    isOver: s => s.leads <= 0,
    hud: s => `Score ${s.score}   Streak ${s.streak}   Leads ${Math.max(0, s.leads)}/5`,
    overTitle: () => 'LEADS FELL OFF',
    overLine: s => `Final score ${s.score}`
  };
})(typeof window !== 'undefined' ? window : globalThis);
