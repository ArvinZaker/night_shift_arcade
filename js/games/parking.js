// Find Hospital Parking: a parkade in fog at 18:45 and a shift at 19:00. Hold
// an arrow to drive, bump into whatever is solid, and drive into an empty stall
// the sign allows before the other cars do.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const ROWS = [80, 184, 288];
  // The aisles that cross the rows: both ends and one through the middle.
  const SIDES = [36, 240, 444];
  const COLS = [75, 108, 141, 174, 207, 273, 306, 339, 372, 405];
  const STALL_W = 33;
  // Slow enough to react to; GAS doubles it and turns a bump into a crash.
  const SPEED = 62;
  const FAST = 125;
  const SIGHT = 160;
  const SIGHT_FAST = 110;
  // Half the width of a car, for collisions.
  const HALF = 10;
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
  const limit = s => Math.max(60, 95 - 5 * (s.night - 1));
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
      car: { x: SIDES[0], y: ROWS[2], face: [1, 0] },
      held: [], gas: false, stun: 0, touching: false, moving: false, inside: 0, ticketed: null, walker: null, nextWalker: 3, done: 0, note: null,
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

  const ACTIVE = r => r.wait <= 0;

  // Aisles and empty stalls are open floor. Everything else is solid.
  function floorAt(s, x, y) {
    return ROWS.some(row => y >= row - 18 && y <= row + 18 && x >= 19 && x <= 461)
      || SIDES.some(side => x >= side - 17 && x <= side + 17 && y >= ROWS[0] - 18 && y <= ROWS[2] + 18)
      || s.stalls.some(p => !p.car && Math.abs(x - p.x) <= STALL_W / 2 && Math.abs(y - p.y) <= 16);
  }

  const fits = (s, x, y) => [-HALF, 0, HALF].every(dx => [-HALF, 0, HALF].every(dy => floorAt(s, x + dx, y + dy)));
  // Another car in the way: overlapping it and getting closer.
  const blocker = (s, x, y) => s.rivals.find(r => ACTIVE(r) && Math.abs(x - r.x) < 19 && Math.abs(y - r.y) < 19
    && Math.hypot(x - r.x, y - r.y) < Math.hypot(s.car.x - r.x, s.car.y - r.y));
  const free = (s, x, y) => fits(s, x, y) && !blocker(s, x, y);

  function crash(s, why) {
    s.crashes += 1;
    s.stun = 1.5;
    s.gas = false;
    say(s, `CRASH. ${why}`, '#ff8a80');
    A.burst(s.bits, s.car.x, s.car.y, '#ff9a3c', 24, 130);
    A.sfx('lose');
  }

  // Runs into something: a knock at normal speed, a crash with the gas down.
  function bump(s, [dx, dy]) {
    if (s.touching) return;
    s.touching = true;
    const c = s.car;
    const nose = [c.x + dx * (HALF + 3), c.y + dy * (HALF + 3)];
    const other = blocker(s, c.x + dx * 2, c.y + dy * 2);
    const hidden = s.stalls.find(p => p.car && p.tiny && Math.abs(nose[0] - p.x) <= STALL_W / 2 && Math.abs(nose[1] - p.y) <= 16);
    if (hidden) {
      hidden.memory = hidden.car;
      say(s, 'A tiny car was hiding in there', '#ffb3a8');
    }
    A.burst(s.bits, ...nose, '#ffe08a', 7, 55);
    if (s.gas) crash(s, other ? 'You hit another car' : 'You hit something');
    else A.sfx('error');
  }

  // Moves a pixel at a time. A corner only just missed is slid around.
  function drive(s, dt) {
    s.moving = false;
    if (s.stun > 0) {
      s.stun -= dt;
      return;
    }
    const dir = DIRS[s.held[s.held.length - 1]];
    if (!dir) return;
    const c = s.car;
    const [dx, dy] = dir;
    c.face = dir;
    let left = (s.gas ? FAST : SPEED) * dt;
    while (left > 0) {
      const step = Math.min(1, left);
      left -= step;
      if (free(s, c.x + dx * step, c.y + dy * step)) {
        c.x += dx * step;
        c.y += dy * step;
        s.moving = true;
        s.touching = false;
        continue;
      }
      let slid = false;
      for (let off = 1; off <= 15 && !slid; off++) {
        for (const way of [1, -1]) {
          const side = [Math.abs(dy) * way, Math.abs(dx) * way];
          if (!free(s, c.x + dx + side[0] * off, c.y + dy + side[1] * off) || !free(s, c.x + side[0] * step, c.y + side[1] * step)) continue;
          c.x += side[0] * step;
          c.y += side[1] * step;
          s.moving = true;
          slid = true;
          break;
        }
      }
      if (!slid) {
        bump(s, dir);
        return;
      }
    }
  }

  // The car is parked once it has sat well inside a stall for a moment.
  function settle(s, dt) {
    const stall = s.stalls.find(p => !p.car && Math.abs(s.car.x - p.x) <= 7 && Math.abs(s.car.y - p.y) <= 7);
    if (!stall) {
      s.inside = 0;
      s.ticketed = null;
      return;
    }
    s.inside += dt;
    if (s.inside < 0.5 || s.ticketed === stall) return;
    if (legal(s, stall)) {
      s.made += 1;
      s.done = 2.2;
      s.held = [];
      stall.car = '#ffd028';
      stall.memory = stall.car;
      s.car.parked = stall;
      A.burst(s.bits, stall.x, stall.y, '#ffd447', 18);
      A.sfx('win');
    } else {
      s.tickets += 1;
      s.ticketed = stall;
      say(s, stall.type === 'access' ? 'TICKET. That stall is accessible parking' : `TICKET. Not allowed at ${clock(s)}`, '#ff8a80');
      A.sfx('lose');
    }
  }

  const waiting = (s, stall) => Math.hypot(s.car.x - stall.x, s.car.y - ROWS[stall.row]) <= 45;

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
      w.x = Math.min(w.stall.x, w.x + 40 * dt);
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
    const speed = Math.min(48, 30 + 5 * s.night);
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
      const near = o => {
        const along = (o.x - r.x) * r.dir[0] + (o.y - r.y) * r.dir[1];
        return along > 0 && along < 26 && Math.abs((o.x - r.x) * r.dir[1] - (o.y - r.y) * r.dir[0]) < 18;
      };
      if (near(s.car) || s.rivals.some(o => o !== r && ACTIVE(o) && near(o))) {
        r.dir = [-r.dir[0], -r.dir[1]];
        r.face = r.dir;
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
    });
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
    settle(s, dt);
    if (s.done > 0) return;
    others(s, dt);
    look(s);
    if (s.time >= limit(s)) {
      s.late = true;
      A.sfx('lose');
    }
  }

  const DIRS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const LETTERS = { a: 'ArrowLeft', d: 'ArrowRight', w: 'ArrowUp', s: 'ArrowDown' };

  // Arrows are held. The last one pressed wins.
  function key(s, name) {
    const k = LETTERS[name] || name;
    if (k === 'Shift') s.gas = true;
    else if (DIRS[k]) s.held = [...s.held.filter(h => h !== k), k];
  }

  function lift(s, name) {
    if (name === 'all') {
      s.held = [];
      s.gas = false;
    } else if (name === 'Shift') {
      s.gas = false;
    } else {
      const k = LETTERS[name.toLowerCase()] || name;
      s.held = s.held.filter(h => h !== k);
    }
  }

  function buttons() {
    const pad = (id, label, title, area) => ({ id, label, title, area, hold: true });
    return [
      pad('ArrowUp', '', 'Up', 'up'),
      pad('ArrowLeft', '', 'Left', 'left'),
      pad('ArrowRight', '', 'Right', 'right'),
      pad('ArrowDown', '', 'Down', 'down'),
      pad('Shift', 'GAS', 'Hold to go faster', 'gas')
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
    ctx.scale(small ? 0.45 : 0.82, small ? 0.65 : 0.94);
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
      if (s.gas && s.moving) {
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
      if (s.inside > 0 && !s.ticketed) {
        ctx.strokeStyle = '#7dff9b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, s.inside / 0.5));
        ctx.stroke();
      }
      if (s.stun > 0) A.text(ctx, '✷', c.x, c.y - 18, 22, '#ff9a3c');
    }

    // The first night points at the stalls to drive into.
    if (s.night === 1 && !c.parked) {
      for (const p of s.stalls) {
        if (p.car || !legal(s, p) || p.memory === undefined) continue;
        ctx.strokeStyle = '#7dff9b';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = -s.time * 14;
        ctx.strokeRect(p.x - 14, p.y - 14, 28, 28);
        ctx.setLineDash([]);
        A.text(ctx, 'P', p.x, p.y, 16, '#7dff9b');
      }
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
    hint: TOUCH ? 'Hold an arrow to drive. Drive into an empty stall to park. Hold GAS to go faster.' : 'Hold an arrow to drive. Drive into an empty stall to park. Hold Shift to go faster.',
    intro: ['Hold an arrow to drive. Drive into a stall to park', `Read the green sign. Hold ${TOUCH ? 'GAS' : 'Shift'} to go faster`],
    holds: true,
    create,
    update,
    draw,
    key,
    lift,
    button: key,
    buttons: TOUCH ? buttons : undefined,
    isOver: s => s.late || s.tickets >= 3 || s.crashes >= 3,
    score: s => s.made,
    hud: s => `Night ${s.night}   ${clock(s)}   Tickets ${s.tickets}/3   Crashes ${s.crashes}/3`,
    overTitle: s => (s.late ? 'LATE FOR SHIFT' : s.crashes >= 3 ? 'WRECKED' : 'TOWED'),
    overLine: s => `Nights on time ${s.made}`,
    ROWS,
    SIDES,
    fits,
    legal
  };
})(typeof window !== 'undefined' ? window : globalThis);
