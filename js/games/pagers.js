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

  // Windows XP game look: felt table, bevelled grey blocks, no gradients.
  function bevel(ctx, x, y, w, h, face, sunk) {
    const light = sunk ? '#404040' : '#ffffff';
    const dark = sunk ? '#ffffff' : '#404040';
    ctx.fillStyle = dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = light;
    ctx.fillRect(x, y, w - 3, h - 3);
    ctx.fillStyle = face;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  }

  // Page positions squeezed into the table, so a block is never cut off or
  // drawn over the ward buttons and ANSWER. The rules still use y itself.
  const at = y => 56 + ((y - 40) * (287 - 56)) / (DESK - 40);
  const FOOT = DESK + 6; // bottom edge of the table

  function draw(ctx, s) {
    ctx.fillStyle = '#ece9d8';
    ctx.fillRect(0, 0, A.W, A.H);
    bevel(ctx, 4, 36, A.W - 8, FOOT - 36, '#0a7a33', true);
    const top = zone(s);
    WARDS.forEach((ward, i) => {
      const x = i * COL;
      if (i === s.lane) {
        ctx.fillStyle = '#12913f';
        ctx.fillRect(x + 7, 39, COL - 14, FOOT - 45);
      }
      if (i) {
        ctx.fillStyle = '#075c26';
        ctx.fillRect(x - 1, 39, 2, FOOT - 45);
      }
      bevel(ctx, x + 6, 4, COL - 12, 28, i === s.lane ? '#ffffff' : '#ece9d8', false);
      ctx.fillStyle = ward.color;
      ctx.fillRect(x + 14, 11, 14, 14);
      A.text(ctx, `${i + 1} ${ward.name}`, x + COL / 2 + 8, 19, 15, '#000000');
      // Where a page can be answered
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x + 11, at(top), COL - 22, FOOT - 7 - at(top));
      ctx.setLineDash([]);
    });

    for (const p of s.pages) {
      const x = p.lane * COL + COL / 2;
      const y = at(p.y);
      const face = p.coffee ? '#ffe4b0' : p.stat ? '#ffb3b3' : '#ffffff';
      bevel(ctx, x - 50, y - 15, 100, 30, face, false);
      if (p.y >= top) {
        ctx.strokeStyle = '#ffb000';
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 48.5, y - 13.5, 97, 27);
      }
      A.sprite(ctx, p.coffee ? 'coffee' : 'pager', x - 34, y, 22);
      A.text(ctx, p.label, x + 12, y + 1, 11, '#000000');
    }

    const rx = s.lane * COL + COL / 2;
    const jammed = s.jam > 0;
    bevel(ctx, rx - 50, FOOT + 8, 100, 34, '#ece9d8', jammed);
    A.text(ctx, jammed ? 'BUSY' : 'ANSWER', rx, FOOT + 24, 14, jammed ? '#808080' : '#000000');

    A.drawParticles(ctx, s.bits);
    for (const n of s.notes) A.text(ctx, n.text, n.x, n.y, 15, '#ffffff');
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
