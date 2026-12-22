// Pager Rush: answer each page once it drops into the answer zone. Calling a
// ward with nothing in the zone jams the pager for a moment.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const WARDS = [
    { name: 'ER', color: '#ff8ac4' },
    { name: 'ICU', color: '#ffd447' },
    { name: 'SURG', color: '#7fe3ff' },
    { name: 'LAB', color: '#4cd679' }
  ];
  const LABELS = ['CT', 'CONSULT', 'BLOODS', 'MED REC', 'DISCHARGE', 'ECG'];
  const COL = A.W / 4;
  const ZONE_TOP = 168;
  const DESK = 304;
  const JAM = 0.9;
  const LIMIT = 3;
  const LEVEL_TIME = 25; // seconds
  // Each level has a shorter lit zone, down to half of the first.
  const level = s => 1 + Math.floor(s.time / LEVEL_TIME);
  const zone = s => ZONE_TOP + Math.min(66, (level(s) - 1) * 14);

  const laneAt = x => Math.max(0, Math.min(3, Math.floor(x / COL)));

  function create() {
    return { score: 0, streak: 0, missed: 0, lane: 1, pages: [], notes: [], bits: [], wait: 0.4, time: 0, slow: 0, jam: 0, shown: 1 };
  }

  function spawn(s) {
    const coffee = Math.random() < 0.1;
    const stat = !coffee && Math.random() < 0.25;
    s.pages.push({
      lane: Math.floor(Math.random() * 4),
      y: 40,
      speed: 58 + Math.min(90, s.time * 1.3) + Math.min(24, (level(s) - 1) * 6) + (stat ? 24 : 0),
      label: coffee ? 'COFFEE' : LABELS[Math.floor(Math.random() * LABELS.length)],
      coffee,
      stat
    });
  }

  function note(s, lane, y, text, color) {
    s.notes.push({ x: lane * COL + COL / 2, y, text, color, life: 0.7 });
  }

  function answer(s, lane) {
    s.lane = lane;
    if (s.jam > 0) return;
    let best = null;
    for (const p of s.pages) {
      if (p.lane === lane && p.y >= zone(s) && (!best || p.y > best.y)) best = p;
    }
    if (!best) {
      s.jam = JAM;
      s.streak = 0;
      note(s, lane, DESK - 20, 'LINE BUSY', '#c9d3e6');
      A.sfx('lose');
      return;
    }
    s.pages.splice(s.pages.indexOf(best), 1);
    A.burst(s.bits, lane * COL + COL / 2, best.y, WARDS[lane].color);
    if (best.coffee) {
      s.slow = 5;
      s.score += 50;
      note(s, lane, best.y, 'COFFEE!', '#ffd447');
      A.sfx('sip');
      return;
    }
    s.streak += 1;
    const points = (best.stat ? 40 : 20) * (1 + Math.floor(s.streak / 5));
    s.score += points;
    note(s, lane, best.y, `+${points}`, WARDS[lane].color);
    A.sfx('beep');
  }

  function update(s, dt) {
    s.time += dt;
    if (level(s) > s.shown) {
      s.shown = level(s);
      note(s, 1, 120, `LEVEL ${s.shown}`, '#ffd447');
      note(s, 2, 120, 'FASTER', '#ffd447');
      A.sfx('power');
    }
    s.slow -= dt;
    s.jam -= dt;
    s.wait -= dt;
    if (s.wait <= 0) {
      spawn(s);
      s.wait = Math.max(0.55, 1.5 - s.time * 0.012);
      if (s.pages[s.pages.length - 1].stat) A.sfx('urgent');
    }
    const pace = s.slow > 0 ? 0.55 : 1;
    for (let i = s.pages.length - 1; i >= 0; i--) {
      const p = s.pages[i];
      p.y += p.speed * pace * dt;
      if (p.y < DESK) continue;
      s.pages.splice(i, 1);
      if (p.coffee) continue;
      s.missed += 1;
      s.streak = 0;
      note(s, p.lane, DESK - 20, 'OVERDUE', '#ff8ac4');
      A.sfx('lose');
    }
    for (let i = s.notes.length - 1; i >= 0; i--) {
      const n = s.notes[i];
      n.y -= 24 * dt;
      n.life -= dt;
      if (n.life <= 0) s.notes.splice(i, 1);
    }
    A.moveParticles(s.bits, dt);
  }

  const box = (ctx, x, y, w, h, r, fill, stroke) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (!stroke) return;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  const shade = (ctx, y0, y1, ...stops) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    return g;
  };
  // A glossy pill: colour underneath, a bright upper half on top.
  const gel = (ctx, x, y, w, h, r, top, bottom, edge) => {
    box(ctx, x, y, w, h, r, shade(ctx, y, y + h, top, bottom), edge);
    box(ctx, x + 4, y + 2, w - 8, h * 0.4, r * 0.7, 'rgba(255,255,255,0.4)');
  };

  function draw(ctx, s) {
    ctx.fillStyle = shade(ctx, 0, A.H, '#0b57b8', '#35b6e8', '#8fe8d8');
    ctx.fillRect(0, 0, A.W, A.H);
    // Slow bubbles behind the glass
    for (let i = 0; i < 14; i++) {
      const x = (i * 137) % A.W;
      const y = A.H + 30 - ((s.time * (12 + (i % 5) * 4) + i * 71) % (A.H + 60));
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 5 + (i % 4) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const top = zone(s);
    WARDS.forEach((ward, i) => {
      const x = i * COL;
      box(ctx, x + 4, 34, COL - 8, A.H - 40, 12, i === s.lane ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.45)');
      box(ctx, x + 8, top, COL - 16, DESK - top, 10, 'rgba(255,255,255,0.3)', '#ffffff');
      gel(ctx, x + 10, 5, COL - 20, 26, 13, ward.color, ward.color, '#ffffff');
      A.text(ctx, `${i + 1} ${ward.name}`, x + COL / 2, 19, 15, '#0b1c3d');
    });

    for (const p of s.pages) {
      const x = p.lane * COL + COL / 2;
      const ready = p.y >= top;
      if (ready) box(ctx, x - 58, p.y - 22, 116, 44, 16, 'rgba(255,255,255,0.55)');
      const colors = p.coffee ? ['#b9824a', '#5a3214'] : p.stat ? ['#ff6f7d', '#a50f2d'] : ['#56688f', '#19233f'];
      gel(ctx, x - 54, p.y - 18, 108, 36, 12, ...colors, ready ? '#ffffff' : 'rgba(255,255,255,0.5)');
      A.sprite(ctx, p.coffee ? 'coffee' : 'pager', x - 37, p.y, 30);
      A.text(ctx, p.label, x + 14, p.y + 1, 11);
    }

    const rx = s.lane * COL + COL / 2;
    const jammed = s.jam > 0;
    gel(ctx, rx - 48, DESK + 12, 96, 34, 17, jammed ? '#c3cbda' : '#8df08a', jammed ? '#77829a' : '#1f8f3a', '#ffffff');
    A.text(ctx, jammed ? 'BUSY' : 'ANSWER', rx, DESK + 30, 14, '#08210f');

    A.drawParticles(ctx, s.bits);
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 5;
    for (const n of s.notes) A.text(ctx, n.text, n.x, n.y, 15, n.color);
    ctx.shadowBlur = 0;
  }

  A.games.pagers = {
    id: 'pagers',
    title: 'Pager Rush',
    icon: 'pagers',
    hint: 'Tap a ward, or press 1 to 4. Answer only when the page is in the lit zone.',
    intro: ['Answer pages in the lit zone', 'Wrong calls jam your pager'],
    create,
    update,
    draw,
    key(s, key) {
      if (key >= '1' && key <= '4') answer(s, Number(key) - 1);
      else if (key === 'ArrowLeft' || key === 'a') s.lane = Math.max(0, s.lane - 1);
      else if (key === 'ArrowRight' || key === 'd') s.lane = Math.min(3, s.lane + 1);
      else if (key === ' ') answer(s, s.lane);
    },
    tap: (s, x) => answer(s, laneAt(x)),
    isOver: s => s.missed >= LIMIT,
    score: s => s.score,
    hud: s => `Level ${level(s)}   Score ${s.score}   Streak ${s.streak}   Overdue ${s.missed}/${LIMIT}`,
    overTitle: () => 'PAGER OVERLOAD',
    overLine: s => `Final score ${s.score}`,
    ZONE_TOP,
    zone
  };
})(typeof window !== 'undefined' ? window : globalThis);
