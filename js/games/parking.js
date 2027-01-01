// Find Hospital Parking: a parkade in fog at 18:45 and a shift at 19:00. Drive
// the aisles maze style, mind your speed, and beat the other cars to a stall the
// sign allows.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const ROWS = [80, 184, 288];
  // The aisles that cross the rows: both ends and one through the middle.
  const SIDES = [36, 240, 444];
  const COLS = [75, 108, 141, 174, 207, 273, 306, 339, 372, 405];
  const STALL_W = 33;
  // Normal speed and floored. Floored crashes on a turn, a wall or another car
  // and the headlights reach less far.
  const SPEED = 110;
  const FAST = 220;
  const SIGHT = 175;
  const SIGHT_FAST = 110;
  // Phones get a pad under the screen; a keyboard needs none.
  const TOUCH = Boolean(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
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
  const limit = s => Math.max(45, 72 - 4 * (s.night - 1));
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
        for (const x of COLS) {
          s.stalls.push({ row, side, x, y: y + side * 34, type: pick(MIX), car: pick(CARS), tiny: false, leaving: 0, memory: undefined });
        }
      }
    });
    Object.assign(s, {
      time: 0,
      car: { x: SIDES[0], y: ROWS[2], dir: [0, 0], face: [1, 0], want: null },
      gas: false, swipe: null, stun: 0, walker: null, nextWalker: 3, done: 0, note: null,
      rivals: Array.from({ length: Math.min(4, s.night + 1) }, (_, i) => rival(s, i))
    });
    const pool = [...s.stalls];
    draws(pool, s.night === 1 ? 4 : s.night === 2 ? 2 : 1, p => legal(s, p)).forEach(p => { p.car = null; });
    draws(pool, 3, p => !legal(s, p)).forEach(p => { p.car = null; });
    draws(pool, Math.min(4, s.night), p => legal(s, p)).forEach(p => { p.tiny = true; });
  }

  function create() {
    const s = { night: 1, made: 0, tickets: 0, crashes: 0, late: false, time: 0, bits: [] };
    night(s);
    return s;
  }

  function say(s, text, color = '#fff') {
    s.note = { text, color, life: 2.4 };
  }

  // Other night staff enter from the far end, one after another.
  function rival(s, i) {
    return { x: SIDES[2], y: ROWS[i % 2], dir: [-1, 0], face: [-1, 0], want: null, wait: 2 + i * 2.5, claim: null, color: CARS[i % CARS.length] };
  }

  // Can a car at this spot drive that way along the aisles?
  function open(c, [dx, dy]) {
    if (dx) return ROWS.includes(c.y) && (dx > 0 ? c.x < SIDES[2] : c.x > SIDES[0]);
    return SIDES.includes(c.x) && (dy > 0 ? c.y < ROWS[2] : c.y > ROWS[0]);
  }

  // Distance to the next junction in the way the car is going.
  function ahead(c) {
    const [dx, dy] = c.dir;
    const [at, sign, stops] = dx ? [c.x, dx, SIDES] : [c.y, dy, ROWS];
    const next = (sign > 0 ? stops : [...stops].reverse()).find(v => (v - at) * sign > 0.001);
    return next === undefined ? 0 : Math.abs(next - at);
  }

  // Moves along the aisle and lands exactly on a junction, never a hair short.
  function advance(c, step) {
    c.x += c.dir[0] * step;
    c.y += c.dir[1] * step;
    c.x = SIDES.find(v => Math.abs(v - c.x) < 0.01) ?? c.x;
    c.y = ROWS.find(v => Math.abs(v - c.y) < 0.01) ?? c.y;
  }

  // Maze driving: the car keeps going, and a turn asked for early is taken at
  // the next junction. `turned` and `blocked` report what happened.
  function roll(c, distance, turned, blocked) {
    let left = distance;
    for (let n = 0; n < 8 && left > 0; n++) {
      const w = c.want;
      if (w && open(c, w)) {
        const corner = w[0] !== c.dir[0] && w[1] !== c.dir[1] && (c.dir[0] || c.dir[1]);
        c.dir = w;
        c.face = w;
        c.want = null;
        if (corner && turned()) return;
      }
      if (!c.dir[0] && !c.dir[1]) return;
      if (!open(c, c.dir)) {
        blocked();
        return;
      }
      const step = Math.min(left, ahead(c));
      advance(c, step);
      left -= step;
    }
  }

  function crash(s, why) {
    const c = s.car;
    s.crashes += 1;
    s.stun = 2.2;
    s.gas = false;
    c.dir = [0, 0];
    c.want = null;
    say(s, `CRASH. ${why}`, '#ff8a80');
    A.burst(s.bits, c.x, c.y, '#ff9a3c', 24, 130);
    A.sfx('lose');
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
      stall.car = '#ffd447';
      s.car.parked = stall;
      A.burst(s.bits, stall.x, stall.y, '#ffd447', 18);
      A.sfx('win');
    }
  }

  const beside = (c, stall) => c.y === ROWS[stall.row] && Math.abs(c.x - stall.x) <= STALL_W / 2;
  const waiting = (s, stall) => Math.hypot(s.car.x - stall.x, s.car.y - ROWS[stall.row]) <= 45;

  function drive(s, dt) {
    if (s.stun > 0) {
      s.stun -= dt;
      return;
    }
    const c = s.car;
    roll(c, (s.gas ? FAST : SPEED) * dt, () => {
      if (!s.gas) return false;
      crash(s, 'Too fast for that corner');
      return true;
    }, () => {
      if (s.gas) crash(s, 'You hit the wall');
      c.dir = [0, 0];
    });
  }

  // Someone from the day shift comes in at the door and walks to their car.
  function walk(s, dt) {
    const w = s.walker;
    if (!w) {
      s.nextWalker -= dt;
      if (s.nextWalker > 0) return;
      const free = s.stalls.filter(p => p.car && !p.tiny && legal(s, p));
      if (free.length) s.walker = { stall: pick(free), x: SIDES[0], wait: 1.2 };
      s.nextWalker = 5;
      return;
    }
    if (w.x < w.stall.x) {
      w.x = Math.min(w.stall.x, w.x + 55 * dt);
    } else if (w.wait > 0) {
      w.wait -= dt;
    } else {
      w.stall.leaving += dt;
      if (w.stall.leaving < 0.8) return;
      w.stall.car = null;
      w.stall.leaving = 0;
      s.walker = null;
    }
  }

  // A rival turns toward an open stall it can see, and otherwise cruises.
  function steer(s, r) {
    const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => open(r, d));
    const onward = ways.filter(d => d[0] !== -r.dir[0] || d[1] !== -r.dir[1]);
    const goal = s.stalls.find(p => !p.car && legal(s, p) && Math.hypot(p.x - r.x, p.y - r.y) < 130);
    const far = d => Math.hypot(goal.x - (r.x + d[0] * 40), ROWS[goal.row] - (r.y + d[1] * 40));
    const way = goal ? (onward.length ? onward : ways).sort((a, b) => far(a) - far(b))[0] : pick(onward.length ? onward : ways);
    r.dir = way;
    r.face = way;
  }

  function others(s, dt) {
    const speed = Math.min(85, 50 + 7 * s.night);
    s.rivals.forEach((r, i) => {
      if (r.wait > 0) {
        r.wait -= dt;
        return;
      }
      if (r.claim) {
        r.claim.t += dt;
        const stall = r.claim.stall;
        if (stall.car || waiting(s, stall)) {
          if (waiting(s, stall)) say(s, 'You got your blinker on first', '#9ff0b0');
          r.claim = null;
        } else if (r.claim.t > 1.1) {
          stall.car = r.color;
          say(s, 'Another car took a stall', '#ffb3a8');
          s.rivals[i] = rival(s, i);
          s.rivals[i].wait = 6;
        }
        return;
      }
      const was = r.x;
      let left = speed * dt;
      for (let n = 0; n < 8 && left > 0; n++) {
        if (!open(r, r.dir) || (SIDES.includes(r.x) && ROWS.includes(r.y))) steer(s, r);
        const step = Math.min(left, ahead(r));
        advance(r, step);
        left -= step;
      }
      const found = r.dir[0] && s.stalls.find(p => !p.car && legal(s, p) && ROWS[p.row] === r.y && (p.x - was) * (p.x - r.x) <= 0 && !waiting(s, p));
      if (found) {
        r.x = found.x;
        r.claim = { stall: found, t: 0 };
      }
      bump(s, r);
    });
  }

  function bump(s, r) {
    const c = s.car;
    const dx = r.x - c.x;
    const dy = r.y - c.y;
    if (Math.abs(dx) + Math.abs(dy) > 22 || s.stun > 0) return;
    const mine = c.dir[0] * dx + c.dir[1] * dy > 0;
    const theirs = r.dir[0] * -dx + r.dir[1] * -dy > 0;
    if (mine && s.gas) crash(s, 'You hit another car');
    else if (mine) c.dir = [0, 0];
    if (mine || theirs) {
      r.dir = [-r.dir[0], -r.dir[1]];
      r.face = r.dir;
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
    drive(s, dt);
    others(s, dt);
    look(s);
    if (s.time >= limit(s)) {
      s.late = true;
      A.sfx('lose');
    }
  }

  const stopped = c => !c.dir[0] && !c.dir[1];

  // Moving, an arrow steers. Stopped beside a stall, up or down pulls into it.
  function turn(s, dir) {
    const c = s.car;
    if (s.stun > 0) return;
    if (stopped(c) && dir[1]) {
      const stall = s.stalls.find(p => beside(c, p) && p.side === dir[1]);
      if (stall) {
        park(s, stall);
        return;
      }
    }
    c.want = dir;
    // Stopped part way along an aisle: pull away and turn at the junction.
    if (stopped(c) && !open(c, dir)) {
      c.dir = open(c, c.face) ? c.face : [-c.face[0], -c.face[1]];
      c.face = c.dir;
    }
  }

  function brake(s) {
    s.car.dir = [0, 0];
    s.car.want = null;
  }

  const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const LETTERS = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' };

  function key(s, name) {
    if (s.done > 0 || s.stun > 0) return;
    const k = LETTERS[name] || name;
    if (DIRS[k]) turn(s, DIRS[k]);
    else if (k === 'Shift') s.gas = true;
    else if (k === ' ') brake(s);
  }

  function lift(s, name) {
    if (name === 'Shift') s.gas = false;
  }

  function tap(s, x, y) {
    if (s.done > 0 || s.stun > 0 || s.gas) return;
    const stall = s.stalls.find(p => Math.abs(x - p.x) <= STALL_W / 2 && Math.abs(y - p.y) <= 16);
    if (stall && beside(s.car, stall)) {
      brake(s);
      park(s, stall);
    }
  }

  // Swiping anywhere on the screen steers, one turn for each stroke.
  function grab(s, x, y) {
    s.swipe = { x, y };
    return true;
  }

  function carry(s, x, y) {
    if (!s.swipe || s.done > 0) return;
    const dx = x - s.swipe.x;
    const dy = y - s.swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    turn(s, Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    s.swipe = { x, y };
  }

  function release(s) {
    s.swipe = null;
  }

  function buttons() {
    const pad = (id, label, title, area) => ({ id, label, title, area, instant: true });
    return [
      pad('ArrowUp', '\u25B2', 'Up', 'up'),
      pad('ArrowLeft', '\u25C0', 'Left', 'left'),
      pad(' ', 'STOP', 'Brake', 'brake'),
      pad('ArrowRight', '\u25B6', 'Right', 'right'),
      pad('ArrowDown', '\u25BC', 'Down', 'down'),
      { id: 'Shift', label: 'GAS', title: 'Hold to go fast', area: 'gas', hold: true }
    ];
  }

  const sight = s => (s.gas ? SIGHT_FAST : SIGHT);

  // What the headlights reach; the rest of the parkade is fog.
  function lit(s, p) {
    const dx = p.x - s.car.x;
    const dy = p.y - s.car.y;
    const [fx, fy] = s.car.face;
    const far = dx * fx + dy * fy;
    const off = Math.abs(dx * fy - dy * fx);
    return Math.hypot(dx, dy) < 55 || (far > 0 && far < sight(s) && off < 34 + far * 0.3);
  }

  // Remember what was in each stall the last time the headlights were on it.
  function look(s) {
    for (const p of s.stalls) {
      if (!lit(s, p)) continue;
      const near = Math.abs(p.x - s.car.x) < 40 && Math.abs(p.y - s.car.y) < 50;
      // A tiny car only shows from close by.
      if (!p.tiny || near) p.memory = p.car;
      else if (p.memory === undefined) p.memory = null;
    }
  }

  function box(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  // A car seen from above, drawn nose to the right and then turned.
  function car(ctx, x, y, color, [fx, fy], small) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(fy, fx));
    if (small) ctx.scale(0.5, 0.7);
    box(ctx, -14, -8, 30, 19, 7, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = '#14161c';
    for (const wx of [-10, 6]) for (const wy of [-11, 7]) ctx.fillRect(wx, wy, 7, 4);
    box(ctx, -15, -10, 30, 20, 7, color);
    box(ctx, -9, -8, 18, 16, 5, '#1c2740');
    box(ctx, -5, -7, 9, 14, 3, color);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-4, -6, 7, 3);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(12, -8, 3, 4);
    ctx.fillRect(12, 4, 3, 4);
    ctx.fillStyle = '#ff4438';
    ctx.fillRect(-15, -8, 2, 4);
    ctx.fillRect(-15, 4, 2, 4);
    ctx.restore();
  }

  // The concrete, lanes and painted stalls, as they would look with lights on.
  function floor(ctx, s) {
    ctx.fillStyle = '#6d6f76';
    ctx.fillRect(0, 0, A.W, A.H);
    ctx.fillStyle = '#4b4e57';
    for (const y of ROWS) ctx.fillRect(19, y - 18, 442, 36);
    for (const x of SIDES) ctx.fillRect(x - 17, ROWS[0], 34, ROWS[2] - ROWS[0]);
    ctx.strokeStyle = '#d9b43a';
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 9]);
    ctx.beginPath();
    for (const y of ROWS) { ctx.moveTo(SIDES[0], y); ctx.lineTo(SIDES[2], y); }
    for (const x of SIDES) { ctx.moveTo(x, ROWS[0]); ctx.lineTo(x, ROWS[2]); }
    ctx.stroke();
    ctx.setLineDash([]);

    for (const p of s.stalls) {
      const type = TYPES[p.type];
      ctx.fillStyle = '#555963';
      ctx.fillRect(p.x - 16.5, p.y - 16, 33, 32);
      ctx.fillStyle = '#e9e9e4';
      ctx.fillRect(p.x - 16.5, p.y - 16, 1.5, 32);
      ctx.fillRect(p.x + 15, p.y - 16, 1.5, 32);
      // The stall's colour, painted where you drive in.
      ctx.fillStyle = type.paint;
      ctx.fillRect(p.x - 15, p.y - p.side * 16 - (p.side < 0 ? 5 : 0), 30, 5);
      A.text(ctx, type.mark, p.x, p.y, 13, type.paint);
    }
    // Pillars where the aisles cross.
    for (const x of [56, 223, 257, 424]) {
      for (const y of [132, 236]) {
        box(ctx, x - 5, y - 6, 10, 12, 2, '#9a9ca3');
        ctx.fillStyle = '#e2b93b';
        ctx.fillRect(x - 5, y + 2, 10, 3);
      }
    }
  }

  function parked(ctx, s) {
    for (const p of s.stalls) {
      if (p.memory === undefined) continue;
      const now = lit(s, p);
      const color = now && !p.tiny ? p.car : p.memory;
      const small = p.tiny && p.memory;
      if (!color) continue;
      const out = p.leaving ? -p.side * p.leaving * 40 : 0;
      car(ctx, p.x, small ? p.y + p.side * 8 : p.y + out, color, [0, -p.side], small);
    }
  }

  let shade = null;

  // Darkness with holes: the headlights, a glow round the car, and a faint
  // trace of every stall already seen.
  function fog(ctx, s) {
    if (!shade) {
      shade = document.createElement('canvas');
      shade.width = A.W * 2;
      shade.height = A.H * 2;
    }
    const g = shade.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, A.W, A.H);
    g.fillStyle = 'rgba(6, 9, 22, 0.86)';
    g.fillRect(0, 0, A.W, A.H);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0, 0, 0, 0.5)';
    for (const p of s.stalls) if (p.memory !== undefined) g.fillRect(p.x - 16.5, p.y - 16, 33, 32);

    const { x, y, face: [fx, fy] } = s.car;
    const halo = g.createRadialGradient(x, y, 12, x, y, 62);
    halo.addColorStop(0, '#000');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = halo;
    g.fillRect(x - 62, y - 62, 124, 124);

    const reach = sight(s) + 12;
    const wide = 34 + reach * 0.3;
    const beam = g.createLinearGradient(x, y, x + fx * reach, y + fy * reach);
    beam.addColorStop(0, '#000');
    beam.addColorStop(0.75, 'rgba(0, 0, 0, 0.9)');
    beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + fx * reach + fy * wide, y + fy * reach + fx * wide);
    g.lineTo(x + fx * reach - fy * wide, y + fy * reach - fx * wide);
    g.fill();
    ctx.drawImage(shade, 0, 0, A.W, A.H);
  }

  function glow(ctx, x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // Someone in teal scrubs, lit by their own phone.
  function person(ctx, s, w) {
    const y = ROWS[w.stall.row] + w.stall.side * 10;
    const step = Math.floor(s.time * 8) % 2 ? 2 : -2;
    glow(ctx, w.x, y, 20, 'rgba(190, 235, 255, 0.45)');
    box(ctx, w.x - 5, y - 4, 10, 10, 3, '#3fc2b4');
    box(ctx, w.x - 4, y - 12, 8, 8, 4, '#f0c7a0');
    ctx.fillStyle = '#e8ecf5';
    ctx.fillRect(w.x - 4 + step, y + 6, 3, 4);
    ctx.fillRect(w.x + 1 - step, y + 6, 3, 4);
    // Their key fob flashes the lights as they get there.
    if (w.x >= w.stall.x && Math.floor(s.time * 6) % 2) {
      for (const dx of [-10, 10]) glow(ctx, w.stall.x + dx, w.stall.y, 10, 'rgba(255, 176, 32, 0.9)');
    }
  }

  function draw(ctx, s) {
    floor(ctx, s);
    parked(ctx, s);
    for (const r of s.rivals) if (r.wait <= 0 && lit(s, r)) car(ctx, r.x, r.y, r.color, r.face);

    const c = s.car;
    const [fx, fy] = c.face;
    if (!c.parked) {
      if (s.gas && !stopped(c)) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        for (let i = 1; i <= 3; i++) ctx.fillRect(c.x - fx * (16 + i * 9) + fy * (i - 2) * 6 - 3, c.y - fy * (16 + i * 9) + fx * (i - 2) * 6 - 1, 7, 2);
      }
      car(ctx, c.x, c.y, '#ffd028', c.face);
    }
    fog(ctx, s);

    // Lights that show through the dark.
    for (const r of s.rivals) {
      if (r.wait > 0) continue;
      for (const side of [-1, 1]) glow(ctx, r.x + r.face[0] * 14 + r.face[1] * side * 6, r.y + r.face[1] * 14 + r.face[0] * side * 6, 7, 'rgba(255, 246, 192, 0.9)');
      if (r.claim && Math.floor(s.time * 6) % 2) A.text(ctx, '!', r.x, r.y - 16, 16, '#ffb020');
    }
    if (s.walker) person(ctx, s, s.walker);
    if (!c.parked) {
      glow(ctx, c.x + fx * 15, c.y + fy * 15, 14, 'rgba(255, 244, 180, 0.6)');
      if (stopped(c) && s.stun <= 0 && s.stalls.some(p => beside(c, p))) {
        // Stopped beside stalls: show which way pulls in.
        for (const p of s.stalls.filter(q => beside(c, q) && !(lit(s, q) && q.car))) {
          ctx.strokeStyle = '#ffd028';
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x - 15, p.y - 15, 30, 30);
        }
      }
      if (s.stun > 0) A.text(ctx, '✷', c.x, c.y - 18, 22, '#ff9a3c');
    }

    // The entrance sign and the clock.
    box(ctx, 4, 2, 396, 25, 4, '#e9f2ea');
    box(ctx, 6, 4, 392, 21, 3, '#12613a');
    A.text(ctx, rule(s).sign, 202, 15, 14);
    box(ctx, 406, 2, 70, 25, 4, '#0b0e16');
    A.text(ctx, clock(s), 441, 15, 16, minute(s) >= 55 ? '#ff6a5e' : '#7dff9b');

    if (s.note) {
      box(ctx, 60, 338, 360, 20, 10, 'rgba(6, 9, 22, 0.9)');
      A.text(ctx, s.note.text, A.W / 2, 349, 13, s.note.color);
    }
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
    hint: TOUCH ? 'Swipe or use the pad. Hold GAS to go fast. STOP, then up or down to park.' : 'Arrows drive. Hold Shift to go fast. Space stops, then up or down parks.',
    intro: TOUCH
      ? ['Swipe to steer. Hold GAS to go fast', 'STOP by a stall, then up or down']
      : ['Arrows drive. Hold Shift to go fast', 'Space by a stall, then up or down'],
    create,
    update,
    draw,
    key,
    tap,
    lift,
    grab,
    carry,
    release,
    button: key,
    buttons: TOUCH ? buttons : undefined,
    isOver: s => s.late || s.tickets >= 3 || s.crashes >= 3,
    score: s => s.made,
    hud: s => `Night ${s.night}   ${clock(s)}   Tickets ${s.tickets}/3   Crashes ${s.crashes}/3`,
    overTitle: s => (s.late ? 'LATE FOR SHIFT' : s.crashes >= 3 ? 'WRECKED' : 'TOWED'),
    overLine: s => `Nights on time ${s.made}`,
    ROWS,
    SIDES,
    legal
  };
})(typeof window !== 'undefined' ? window : globalThis);
