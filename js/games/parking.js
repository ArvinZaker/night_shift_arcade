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
  // Slow, normal, fast. Fast crashes on a turn, a wall or another car.
  const GEARS = [60, 115, 215];
  // Headlights reach less far the faster you go.
  const SIGHT = [185, 145, 95];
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
      gear: 1, stun: 0, walker: null, nextWalker: 3, done: 0, note: null,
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
    s.gear = 0;
    c.dir = [0, 0];
    c.want = null;
    say(s, `CRASH. ${why}`, '#ff8a80');
    A.burst(s.bits, c.x, c.y, '#ff9a3c', 24, 130);
    A.sfx('lose');
  }

  function park(s, stall) {
    if (s.gear === 2) {
      say(s, 'Too fast to pull in', '#ffb3a8');
      return;
    }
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
    const fast = s.gear === 2;
    roll(c, GEARS[s.gear] * dt, () => {
      if (!fast) return false;
      crash(s, 'Too fast for that corner');
      return true;
    }, () => {
      if (fast) crash(s, 'You hit the wall');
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
    if (mine && s.gear === 2) crash(s, 'You hit another car');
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

  function turn(s, dir) {
    const c = s.car;
    if (s.stun > 0) return;
    const back = dir[0] === -c.dir[0] && dir[1] === -c.dir[1] && (dir[0] || dir[1]);
    // Backing the other way takes the speed off.
    if (back && s.gear === 2) s.gear = 1;
    c.want = dir;
    // Stopped part way along an aisle: pull away and turn at the junction.
    if (!c.dir[0] && !c.dir[1] && !open(c, dir)) {
      c.dir = open(c, c.face) ? c.face : [-c.face[0], -c.face[1]];
      c.face = c.dir;
    }
  }

  const shift = (s, by) => { s.gear = Math.max(0, Math.min(2, s.gear + by)); };

  // The brake while moving, and parking in the stall beside you once stopped.
  function halt(s) {
    const c = s.car;
    if (c.dir[0] || c.dir[1]) {
      c.dir = [0, 0];
      c.want = null;
      if (s.gear === 2) s.gear = 1;
      return;
    }
    const here = s.stalls.filter(p => beside(c, p));
    const stall = here.find(p => !p.car) || here[0];
    if (stall) park(s, stall);
  }

  const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function key(s, name) {
    if (s.done > 0) return;
    const k = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' }[name] || name;
    if (DIRS[k]) turn(s, DIRS[k]);
    else if (k === 'x' || k === 'e') shift(s, 1);
    else if (k === 'z' || k === 'q') shift(s, -1);
    else if (k === ' ' && s.stun <= 0) halt(s);
  }

  // A tap on the stall beside you parks. Anywhere else steers toward the tap.
  function tap(s, x, y) {
    if (s.done > 0 || s.stun > 0) return;
    const c = s.car;
    const stall = s.stalls.find(p => Math.abs(x - p.x) <= STALL_W / 2 && Math.abs(y - p.y) <= 16);
    if (stall && beside(c, stall) && s.gear < 2) {
      c.dir = [0, 0];
      c.want = null;
      park(s, stall);
      return;
    }
    const dx = x - c.x;
    const dy = y - c.y;
    turn(s, Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy) || 1]);
  }

  function buttons() {
    const arrow = (id, label, title) => ({ id, label, title, instant: true });
    return [
      arrow('ArrowLeft', '\u25C0', 'Left'),
      arrow('ArrowUp', '\u25B2', 'Up'),
      arrow('ArrowDown', '\u25BC', 'Down'),
      arrow('ArrowRight', '\u25B6', 'Right'),
      arrow('z', 'Slower', 'Slower'),
      arrow('x', 'Faster', 'Faster'),
      arrow(' ', 'Brake / Park', 'Brake, then park')
    ];
  }

  // What the headlights reach; the rest of the parkade is fog.
  function lit(s, p) {
    const dx = p.x - s.car.x;
    const dy = p.y - s.car.y;
    const [fx, fy] = s.car.face;
    const far = dx * fx + dy * fy;
    const off = Math.abs(dx * fy - dy * fx);
    return Math.hypot(dx, dy) < 55 || (far > 0 && far < SIGHT[s.gear] && off < 34 + far * 0.3);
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
    ctx.fillStyle = '#222940';
    for (const y of ROWS) ctx.fillRect(19, y - 17, 442, 34);
    for (const x of SIDES) ctx.fillRect(x - 17, ROWS[0], 34, ROWS[2] - ROWS[0]);

    for (const p of s.stalls) {
      const now = lit(s, p);
      const known = p.memory !== undefined;
      ctx.fillStyle = now ? '#46506e' : known ? '#222a44' : '#181e30';
      ctx.fillRect(p.x - 15, p.y - 16, 30, 32);
      if (!known) continue;
      const type = TYPES[p.type];
      ctx.globalAlpha = now ? 1 : 0.6;
      ctx.fillStyle = type.paint;
      ctx.fillRect(p.x - 15, p.y + p.side * 16 - (p.side > 0 ? 3 : 0), 30, 3);
      A.text(ctx, type.mark, p.x, p.y, 10, type.paint);
      const color = now && !p.tiny ? p.car : p.memory;
      const small = p.tiny && p.memory;
      if (color) {
        const out = p.leaving ? -p.side * p.leaving * 40 : 0;
        car(ctx, p.x, small ? p.y + p.side * 7 : p.y + out, color, [0, -p.side], small);
      }
      ctx.globalAlpha = 1;
    }

    const c = s.car;
    const [fx, fy] = c.face;
    if (!c.parked) {
      const reach = SIGHT[s.gear];
      const wide = 34 + reach * 0.3;
      ctx.fillStyle = 'rgba(255, 246, 192, 0.16)';
      ctx.beginPath();
      ctx.moveTo(c.x + fx * 12, c.y + fy * 12);
      ctx.lineTo(c.x + fx * reach + fy * wide, c.y + fy * reach + fx * wide);
      ctx.lineTo(c.x + fx * reach - fy * wide, c.y + fy * reach - fx * wide);
      ctx.fill();
      car(ctx, c.x, c.y, '#ffd447', c.face);
      if (s.stun > 0) A.text(ctx, '\u2737', c.x, c.y - 18, 18, '#ff9a3c');
    }

    // Out in the fog another car shows only as a pair of headlights.
    for (const r of s.rivals) {
      if (r.wait > 0) continue;
      if (lit(s, r)) {
        car(ctx, r.x, r.y, r.color, r.face);
      } else {
        ctx.fillStyle = 'rgba(255, 246, 192, 0.7)';
        for (const side of [-1, 1]) ctx.fillRect(r.x + r.face[0] * 12 + r.face[1] * side * 6 - 2, r.y + r.face[1] * 12 + r.face[0] * side * 6 - 2, 3, 3);
      }
      if (r.claim && Math.floor(s.time * 6) % 2) A.text(ctx, '!', r.x, r.y - 14, 14, '#ffb020');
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
    // The entrance sign.
    A.bevel(ctx, 40, 2, 400, 24, '#14532d');
    A.text(ctx, rule(s).sign, A.W / 2, 14, 13);
    A.text(ctx, clock(s), A.W - 20, 14, 10, minute(s) >= 55 ? '#ff8a80' : '#ffd447');
    A.text(ctx, `N${s.night}`, 20, 14, 12, '#c9d2ea');

    A.text(ctx, ['SLOW', 'DRIVE', 'FAST'][s.gear], 20, 346, 10, ['#9ff0b0', '#ffd447', '#ff8a80'][s.gear]);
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
    hint: 'Arrows steer. X faster, Z slower. Space brakes, then parks.',
    intro: ['Read the sign and park before 19:00', 'Fast crashes on turns, walls and cars'],
    create,
    update,
    draw,
    key,
    tap,
    button: key,
    buttons,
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
