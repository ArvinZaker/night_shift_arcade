// Find Hospital Parking: a dark parkade at 18:45 and a shift at 19:00. The sign
// changes each night, day staff lead the way out and a rival wants the stall.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const ROWS = [80, 184, 288];
  const SIDES = [36, 444];
  const COLS = 11;
  const STALL_W = 33;
  const FIRST_X = 75;
  const SPEED = 125;
  const TYPES = {
    staff: { paint: '#35b85a', mark: 'S' },
    visitor: { paint: '#e8ecf5', mark: 'V' },
    reserved: { paint: '#e0463c', mark: 'DR' },
    ev: { paint: '#f0bd26', mark: 'EV' },
    access: { paint: '#3f86ee', mark: '♿' }
  };
  // How often each kind of stall turns up on the floor.
  const MIX = ['staff', 'staff', 'staff', 'staff', 'visitor', 'visitor', 'reserved', 'ev', 'access'];
  // `m` is the minute past 18:00. Blue accessible stalls are never allowed.
  const RULES = [
    { sign: 'GREEN staff stalls only', ok: t => t === 'staff' },
    { sign: 'GREEN staff. WHITE visitor from 18:50', ok: (t, m) => t === 'staff' || (t === 'visitor' && m >= 50) },
    { sign: 'GREEN staff. RED doctor from 18:53', ok: (t, m) => t === 'staff' || (t === 'reserved' && m >= 53) },
    { sign: 'Green is being painted. WHITE only', ok: t => t === 'visitor' },
    { sign: 'YELLOW chargers open. GREEN from 18:52', ok: (t, m) => t === 'ev' || (t === 'staff' && m >= 52) }
  ];
  const CARS = ['#8b2f3f', '#2d5f8a', '#5b6472', '#b8bcc6', '#25303f', '#3f6b4f', '#a8672c'];

  const pick = list => list[Math.floor(Math.random() * list.length)];
  const rule = s => RULES[(s.night - 1) % RULES.length];
  const limit = s => Math.max(38, 62 - 4 * (s.night - 1));
  const minute = s => 45 + Math.min(15, Math.floor((s.time / limit(s)) * 15));
  const clock = s => (minute(s) >= 60 ? '19:00' : `18:${minute(s)}`);
  const legal = (s, stall) => rule(s).ok(stall.type, minute(s));

  // Takes up to `count` random stalls that pass the test out of the pool.
  function draws(pool, count, test) {
    const got = [];
    while (got.length < count) {
      const fits = pool.filter(test);
      if (!fits.length) break;
      const one = pick(fits);
      pool.splice(pool.indexOf(one), 1);
      got.push(one);
    }
    return got;
  }

  // A full floor, with a few empty stalls and a few tiny cars that look empty.
  function night(s) {
    s.stalls = [];
    ROWS.forEach((y, row) => {
      for (const side of [-1, 1]) {
        for (let col = 0; col < COLS; col++) {
          s.stalls.push({ row, side, col, x: FIRST_X + col * STALL_W, y: y + side * 34, type: pick(MIX), car: pick(CARS), tiny: false, leaving: 0 });
        }
      }
    });
    Object.assign(s, { time: 0, car: { x: SIDES[0], y: ROWS[2], face: [1, 0] }, path: [], want: null, walker: null, rival: null, nextWalker: 3, done: 0, note: null });
    const pool = [...s.stalls];
    const open = s.night === 1 ? 2 : s.night === 2 ? 1 : 0;
    draws(pool, open, p => legal(s, p)).forEach(p => { p.car = null; });
    draws(pool, 3, p => !legal(s, p)).forEach(p => { p.car = null; });
    draws(pool, Math.min(4, s.night), p => legal(s, p)).forEach(p => { p.tiny = true; });
  }

  function create() {
    const s = { night: 1, made: 0, tickets: 0, late: false, bits: [] };
    night(s);
    return s;
  }

  function say(s, text, color = '#fff') {
    s.note = { text, color, life: 2.4 };
  }

  // The way along the aisles to a point on a row.
  function route(s, x, y) {
    const c = s.car;
    if (c.y === y) return [[x, y]];
    if (SIDES.includes(c.x)) return [[c.x, y], [x, y]];
    const side = SIDES.reduce((a, b) => (Math.abs(c.x - a) + Math.abs(x - a) <= Math.abs(c.x - b) + Math.abs(x - b) ? a : b));
    return [[side, c.y], [side, y], [x, y]];
  }

  function go(s, x, y, want = null) {
    s.path = route(s, x, y);
    s.want = want;
  }

  function park(s, stall) {
    if (stall.car) {
      say(s, stall.tiny ? 'A tiny car was hiding in there' : 'That stall is taken', '#ffb3a8');
      A.sfx('error');
    } else if (!legal(s, stall)) {
      s.tickets += 1;
      say(s, stall.type === 'access' ? 'TICKET. That stall is accessible parking' : `TICKET. Not allowed at ${clock(s)}`, '#ff8a80');
      A.sfx('lose');
    } else {
      s.made += 1;
      s.done = 2.2;
      s.path = [];
      stall.car = '#ffd447';
      s.car.parked = stall;
      A.burst(s.bits, stall.x, stall.y, '#ffd447', 18);
      A.sfx('win');
    }
  }

  const beside = (s, stall) => s.car.y === ROWS[stall.row] && Math.abs(s.car.x - stall.x) <= STALL_W / 2;

  function drive(s, dt) {
    const c = s.car;
    let left = SPEED * dt;
    while (left > 0 && s.path.length) {
      const [x, y] = s.path[0];
      const dx = x - c.x;
      const dy = y - c.y;
      const far = Math.abs(dx) + Math.abs(dy);
      if (far) c.face = [Math.sign(dx), Math.sign(dy)];
      if (far <= left) {
        c.x = x;
        c.y = y;
        s.path.shift();
        left -= far;
      } else {
        c.x += c.face[0] * left;
        c.y += c.face[1] * left;
        left = 0;
      }
    }
    if (!s.path.length && s.want) {
      const stall = s.want;
      s.want = null;
      park(s, stall);
    }
  }

  // Someone from the day shift comes in at the door and walks to their car.
  function walk(s, dt) {
    const w = s.walker;
    if (!w) {
      s.nextWalker -= dt;
      if (s.nextWalker > 0) return;
      const free = s.stalls.filter(p => p.car && !p.tiny && legal(s, p));
      if (free.length) s.walker = { stall: pick(free), x: SIDES[0], wait: 1.2 };
      s.nextWalker = 10;
      return;
    }
    if (w.x < w.stall.x) {
      w.x = Math.min(w.stall.x, w.x + 46 * dt);
    } else if (w.wait > 0) {
      w.wait -= dt;
    } else {
      w.stall.leaving += dt;
      if (w.stall.leaving < 0.8) return;
      w.stall.car = null;
      w.stall.leaving = 0;
      s.walker = null;
      if (s.night > 1) s.rival = { stall: w.stall, t: 0, eta: Math.max(2, 4 - 0.4 * (s.night - 2)) };
    }
  }

  function race(s, dt) {
    const r = s.rival;
    if (!r) return;
    r.t += dt;
    if (r.t < r.eta) return;
    s.rival = null;
    if (Math.hypot(s.car.x - r.stall.x, s.car.y - ROWS[r.stall.row]) <= 45) {
      say(s, 'You waited with your blinker on. It drives off', '#9ff0b0');
      A.sfx('good');
    } else if (!r.stall.car) {
      r.stall.car = '#9aa0a8';
      say(s, 'The grey sedan stole your stall', '#ffb3a8');
      A.sfx('error');
    }
  }

  function update(s, dt) {
    A.moveParticles(s.bits, dt);
    if (s.note && (s.note.life -= dt) <= 0) s.note = null;
    if (s.done > 0) {
      s.done -= dt;
      if (s.done <= 0) {
        s.night += 1;
        night(s);
      }
      return;
    }
    s.time += dt;
    walk(s, dt);
    race(s, dt);
    drive(s, dt);
    if (!s.done && s.time >= limit(s)) {
      s.late = true;
      A.sfx('lose');
    }
  }

  function key(s, name) {
    if (s.done > 0) return;
    const c = s.car;
    const onRow = ROWS.includes(c.y);
    const nearRow = ROWS.reduce((a, b) => (Math.abs(b - c.y) < Math.abs(a - c.y) ? b : a));
    const k = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' }[name] || name;
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      const end = SIDES[k === 'ArrowLeft' ? 0 : 1];
      go(s, end, onRow ? c.y : nearRow);
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      const up = k === 'ArrowUp';
      const next = up ? [...ROWS].reverse().find(y => y < c.y) : ROWS.find(y => y > c.y);
      if (next === undefined) return;
      const side = SIDES.includes(c.x) ? c.x : SIDES[c.x < A.W / 2 ? 0 : 1];
      go(s, side, next);
    } else if (k === ' ') {
      if (s.path.length) {
        s.path = [];
        s.want = null;
      } else {
        const here = s.stalls.filter(p => beside(s, p));
        const stall = here.find(p => !p.car) || here[0];
        if (stall) park(s, stall);
      }
    }
  }

  function tap(s, x, y) {
    if (s.done > 0) return;
    const stall = s.stalls.find(p => Math.abs(x - p.x) <= STALL_W / 2 && Math.abs(y - p.y) <= 16);
    if (stall) {
      go(s, stall.x, ROWS[stall.row], stall);
      return;
    }
    const row = ROWS.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
    go(s, x < 56 ? SIDES[0] : x > 424 ? SIDES[1] : x, row);
  }

  // Headlights and the few ceiling lamps that still work.
  function lit(s, p) {
    const dx = p.x - s.car.x;
    const dy = p.y - s.car.y;
    const [fx, fy] = s.car.face;
    const ahead = dx * fx + dy * fy;
    const off = Math.abs(dx * fy - dy * fx);
    return Math.hypot(dx, dy) < 62 || (ahead > 0 && ahead < 180 && off < 30 + ahead * 0.25) || (p.col === 5 && p.side < 0);
  }

  function car(ctx, x, y, color, [fx, fy], small) {
    const long = small ? 13 : 28;
    const wide = small ? 12 : 20;
    const w = fx ? long : wide;
    const h = fx ? wide : long;
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#10182c';
    ctx.fillRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 4, y - h / 4, w / 2, h / 2);
    ctx.fillStyle = '#fff6c0';
    for (const side of [-1, 1]) {
      ctx.fillRect(x + fx * (w / 2 - 2) + fy * side * (w / 2 - 4) - 2, y + fy * (h / 2 - 2) + fx * side * (h / 2 - 4) - 2, 4, 4);
    }
  }

  function draw(ctx, s) {
    ctx.fillStyle = '#141a2c';
    ctx.fillRect(0, 0, A.W, A.H);
    ctx.fillStyle = '#2a3148';
    for (const y of ROWS) ctx.fillRect(19, y - 17, 442, 34);
    for (const x of SIDES) ctx.fillRect(x - 17, ROWS[0], 34, ROWS[2] - ROWS[0]);

    for (const p of s.stalls) {
      const seen = lit(s, p);
      const type = TYPES[p.type];
      ctx.fillStyle = seen ? '#46506e' : '#1b2238';
      ctx.fillRect(p.x - 15, p.y - 16, 30, 32);
      // The painted kerb is at the back of the stall and shows even in the dark.
      ctx.fillStyle = type.paint;
      ctx.fillRect(p.x - 15, p.y + p.side * 16 - (p.side > 0 ? 3 : 0), 30, 3);
      A.text(ctx, type.mark, p.x, p.y, 10, type.paint);
      if (!p.car || !seen) continue;
      const out = p.leaving ? -p.side * p.leaving * 40 : 0;
      if (p.tiny) {
        // Only seen from close by, tucked against the back.
        if (Math.abs(p.x - s.car.x) < 40 && Math.abs(p.y - s.car.y) < 50) car(ctx, p.x, p.y + p.side * 7, p.car, [0, -p.side], true);
      } else {
        car(ctx, p.x, p.y + out, p.car, [0, -p.side]);
      }
    }

    const c = s.car;
    const [fx, fy] = c.face;
    if (!c.parked) {
      ctx.fillStyle = 'rgba(255, 246, 192, 0.16)';
      ctx.beginPath();
      ctx.moveTo(c.x + fx * 12, c.y + fy * 12);
      ctx.lineTo(c.x + fx * 130 + fy * 42, c.y + fy * 130 + fx * 42);
      ctx.lineTo(c.x + fx * 130 - fy * 42, c.y + fy * 130 - fx * 42);
      ctx.fill();
      car(ctx, c.x, c.y, '#ffd447', c.face);
    }

    const w = s.walker;
    if (w) {
      const y = ROWS[w.stall.row] + w.stall.side * 10;
      const step = Math.floor(s.time * 8) % 2 ? 2 : -2;
      ctx.fillStyle = '#5fd0c4';
      ctx.fillRect(w.x - 4, y - 4, 8, 9);
      ctx.fillStyle = '#f0c7a0';
      ctx.fillRect(w.x - 3, y - 10, 6, 6);
      ctx.fillStyle = '#c9d2ea';
      ctx.fillRect(w.x - 3 + step, y + 5, 2, 4);
      ctx.fillRect(w.x + 1 - step, y + 5, 2, 4);
      // Their key fob flashes the lights as they get there.
      if (w.x >= w.stall.x && Math.floor(s.time * 6) % 2) {
        ctx.fillStyle = '#ffb020';
        ctx.fillRect(w.stall.x - 12, w.stall.y - 3, 5, 6);
        ctx.fillRect(w.stall.x + 7, w.stall.y - 3, 5, 6);
      }
    }
    const r = s.rival;
    if (r) {
      const x = SIDES[1] + (r.stall.x - SIDES[1]) * Math.min(1, r.t / r.eta);
      car(ctx, x, ROWS[r.stall.row], '#9aa0a8', [r.stall.x < SIDES[1] ? -1 : 1, 0]);
    }

    // The entrance sign.
    A.bevel(ctx, 40, 2, 400, 24, '#14532d');
    A.text(ctx, rule(s).sign, A.W / 2, 14, 13);
    A.text(ctx, clock(s), A.W - 20, 14, 10, minute(s) >= 55 ? '#ff8a80' : '#ffd447');
    A.text(ctx, `N${s.night}`, 20, 14, 12, '#c9d2ea');

    if (s.note) A.text(ctx, s.note.text, A.W / 2, 346, 13, s.note.color);
    if (s.done > 0) {
      ctx.fillStyle = 'rgba(8, 14, 34, 0.86)';
      ctx.fillRect(0, 144, A.W, 72);
      A.text(ctx, `PARKED AT ${clock(s)}`, A.W / 2, 170, 22, '#9ff0b0');
      A.text(ctx, 'Now the walk to the ward', A.W / 2, 198, 13);
    }
    A.drawParticles(ctx, s.bits);
  }

  A.games.parking = {
    id: 'parking',
    title: 'Find Hospital Parking',
    icon: 'parking',
    hint: 'Tap a stall to pull in. Arrows drive, space stops or parks.',
    intro: ['Read the sign. Park before 19:00', 'Follow day staff to their cars'],
    create,
    update,
    draw,
    key,
    tap,
    isOver: s => s.late || s.tickets >= 3,
    score: s => s.made,
    hud: s => `Night ${s.night}   ${clock(s)}   Tickets ${s.tickets}/3`,
    overTitle: s => (s.late ? 'LATE FOR SHIFT' : 'TOWED'),
    overLine: s => `Nights on time ${s.made}`,
    ROWS,
    legal
  };
})(typeof window !== 'undefined' ? window : globalThis);
