// Night Hallway Dash: obstacles arrive in rows that block up to three of the
// four lanes. There is always a way through; rows get closer and faster.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const LANES = [146, 200, 254, 308];
  const WALL = 112;
  const PX = 76;
  const REACH = 28;

  function create() {
    return { distance: 0, coffee: 0, lane: 1, free: 1, items: [], bits: [], toNext: 140, speed: 170, boost: 0, time: 0, hit: false };
  }

  // One row: pick the open lane close to the last one, block some of the others,
  // and sometimes leave coffee in a second open lane.
  function row(s) {
    const x = A.W + 30;
    const step = s.speed > 300 ? 2 : 3;
    const near = [0, 1, 2, 3].filter(l => Math.abs(l - s.free) <= step && l !== s.free);
    s.free = near[Math.floor(Math.random() * near.length)];

    const others = [0, 1, 2, 3].filter(l => l !== s.free);
    others.sort(() => Math.random() - 0.5);
    const hard = Math.min(1, s.time / 60);
    const count = 1 + (Math.random() < 0.35 + hard * 0.6 ? 1 : 0) + (Math.random() < hard * 0.7 ? 1 : 0);
    others.slice(0, count).forEach(lane => {
      // `look` only changes the drawing: the rules treat every obstacle alike.
      s.made = (s.made || 0) + 1;
      const kind = Math.random() < 0.6 ? 'cart' : 'wetsign';
      const look = kind === 'wetsign' ? 'wetsign' : ['cart', 'wheelchair', 'linen'][s.made % 3];
      s.items.push({ lane, x, kind, look });
    });
    if (count < 3 && Math.random() < 0.3) s.items.push({ lane: others[count], x, kind: 'coffee' });
  }

  function move(s, lane) {
    const next = Math.max(0, Math.min(3, lane));
    if (next === s.lane) return;
    s.lane = next;
    A.sfx('hit');
  }

  function update(s, dt) {
    s.time += dt;
    s.boost -= dt;
    s.speed = Math.min(440, s.speed + 5 * dt);
    const speed = s.boost > 0 ? s.speed * 1.35 : s.speed;
    s.distance += (speed * dt) / 14;
    s.toNext -= speed * dt;
    if (s.toNext <= 0) {
      row(s);
      // Gap between rows, measured in seconds of reaction time.
      const seconds = Math.max(0.34, 1.05 - s.time * 0.011);
      s.toNext += Math.max(110, s.speed * seconds);
    }
    for (let i = s.items.length - 1; i >= 0; i--) {
      const it = s.items[i];
      it.x -= speed * dt;
      if (it.lane === s.lane && Math.abs(it.x - PX) < REACH) {
        if (it.kind === 'coffee') {
          s.coffee += 1;
          s.distance += 35;
          s.boost = 1.4;
          s.items.splice(i, 1);
          A.burst(s.bits, PX, LANES[s.lane], '#ffd447');
          A.sfx('power');
        } else if (!s.hit) {
          s.hit = true;
          A.sfx('lose');
        }
      } else if (it.x < -40) {
        s.items.splice(i, 1);
      }
    }
    A.moveParticles(s.bits, dt);
  }

  const box = (ctx, x, y, w, h, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  const shade = (ctx, y0, y1, top, bottom) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    return g;
  };

  // The corridor: a lit ceiling, a tall wall with ward doors and night windows,
  // a handrail, then a polished floor.
  function hallway(ctx, gone) {
    ctx.fillStyle = shade(ctx, 0, WALL, '#cdeaf6', '#8cc4df');
    ctx.fillRect(0, 0, A.W, WALL);
    ctx.fillStyle = shade(ctx, 0, 14, '#2b5f8d', '#5b93bb');
    ctx.fillRect(0, 0, A.W, 14);
    const span = 240;
    for (let k = Math.floor(gone / span); k * span - gone < A.W; k++) {
      const x = k * span - gone;
      box(ctx, x + 90, 4, 60, 7, 3, '#ffffff');
      // Night window
      box(ctx, x + 12, 28, 100, 52, 8, '#f4fbff');
      box(ctx, x + 16, 32, 92, 44, 5, shade(ctx, 32, 76, '#08123a', '#2a4f95'));
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath();
      ctx.arc(x + 36, 46, k % 2 ? 7 : 1.6, 0, Math.PI * 2);
      ctx.fill();
      for (const [sx, sy] of [[72, 40], [90, 58]]) box(ctx, x + sx, sy, 2.5, 2.5, 1.2, '#fff6c9');
      for (let i = 0; i < 5; i++) box(ctx, x + 18 + i * 18, 76 - (10 + ((i + k) % 3) * 5), 15, 10 + ((i + k) % 3) * 5, 1, '#0b1434');
      box(ctx, x + 61, 32, 3, 44, 1, '#f4fbff');
      // Ward door with its own window, handle and room number
      box(ctx, x + 146, 22, 66, WALL - 22, [8, 8, 0, 0], '#3d7398');
      box(ctx, x + 150, 26, 58, WALL - 26, [6, 6, 0, 0], shade(ctx, 26, WALL, '#f2fcff', '#8fcbe8'));
      box(ctx, x + 164, 36, 30, 28, 7, shade(ctx, 36, 64, '#ffe9a8', '#e9b95a'));
      box(ctx, x + 154, 29, 8, WALL - 34, 4, 'rgba(255,255,255,0.55)');
      box(ctx, x + 192, 76, 12, 4, 2, '#35607f');
      box(ctx, x + 217, 34, 20, 14, 4, '#1c5f9a');
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(200 + (((k % 40) + 40) % 40)), x + 227, 41);
      // Handrail between doors
      box(ctx, x - 26, 86, 170, 7, 3, shade(ctx, 86, 93, '#ffffff', '#4f8fb8'));
    }
    ctx.fillStyle = '#2f6c93';
    ctx.fillRect(0, WALL - 5, A.W, 7);
    ctx.fillStyle = shade(ctx, WALL + 2, A.H, '#86bfd6', '#eefaff');
    ctx.fillRect(0, WALL + 2, A.W, A.H - WALL - 2);
    // Tile joints, slanted towards the middle so the floor reads as flat ground
    ctx.strokeStyle = 'rgba(35, 100, 140, 0.18)';
    ctx.lineWidth = 2;
    for (let x = -(gone % 80) - 160; x < A.W + 240; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, WALL + 2);
      ctx.lineTo(x + (x - A.W / 2) * 0.55, A.H);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let x = -(gone % 48); x < A.W; x += 48) ctx.fillRect(x, (LANES[i] + LANES[i + 1]) / 2, 22, 2);
    }
    // Door and ceiling light mirrored in the floor
    for (let x = -(gone % span); x < A.W + 120; x += span) {
      ctx.fillStyle = shade(ctx, WALL, WALL + 90, 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)');
      ctx.fillRect(x + 92, WALL + 2, 56, 90);
    }
  }

  // A nurse in scrubs, legs and arms swinging with the stride.
  function runner(ctx, x, y, stride) {
    const swing = Math.sin(stride);
    const lift = Math.abs(Math.cos(stride)) * 3;
    const limb = (fromX, fromY, angle, length, width, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(fromX + Math.sin(angle) * length, fromY + Math.cos(angle) * length);
      ctx.stroke();
    };
    ctx.fillStyle = 'rgba(6, 18, 44, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 26, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const top = y - lift;
    limb(x - 2, top + 8, -swing * 0.9, 20, 9, '#0d6f8f');
    limb(x, top - 6, swing * 1.1, 15, 6, '#e9b08a');
    limb(x + 2, top + 8, swing * 0.9, 20, 9, '#12a0bf');
    box(ctx, x - 10, top - 14, 21, 26, 9, shade(ctx, top - 14, top + 12, '#4fe0ee', '#0c8fb0'));
    box(ctx, x - 6, top - 12, 6, 18, 3, 'rgba(255,255,255,0.45)');
    limb(x + 1, top - 7, -swing * 1.1, 15, 6, '#f5c6a0');
    ctx.fillStyle = '#f5c6a0';
    ctx.beginPath();
    ctx.arc(x + 3, top - 23, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3420';
    ctx.beginPath();
    ctx.arc(x + 1, top - 26, 10.5, Math.PI * 0.8, Math.PI * 1.95);
    ctx.arc(x - 9, top - 22, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22242e';
    ctx.beginPath();
    ctx.arc(x + 8, top - 23, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(ctx, s) {
    const gone = s.distance * 14;
    hallway(ctx, gone);
    // Far lanes first, so nearer things sit in front.
    const things = [...s.items].sort((a, b) => a.lane - b.lane);
    const y = LANES[s.lane];
    let drawn = false;
    const me = () => {
      if (s.boost > 0) {
        for (let i = 1; i <= 3; i++) box(ctx, PX - 26 - i * 16, y - 14 + i * 9, 18, 4, 2, 'rgba(255,255,255,0.8)');
      }
      runner(ctx, PX, y, gone / 16);
      drawn = true;
    };
    for (const it of things) {
      if (!drawn && it.lane > s.lane) me();
      const bob = it.kind === 'coffee' ? Math.sin(s.time * 6 + it.lane) * 3 : 0;
      A.sprite(ctx, it.kind === 'coffee' ? 'coffee' : it.look || it.kind, it.x, LANES[it.lane] + bob, it.kind === 'coffee' ? 40 : 58);
    }
    if (!drawn) me();
    A.drawParticles(ctx, s.bits);
  }

  A.games.dash = {
    id: 'dash',
    title: 'Night Hallway Dash',
    icon: 'dash',
    hint: 'Up and down arrows, or tap a lane. Space for a burst of speed.',
    intro: ['Weave down the hallway', 'Coffee gives you a boost'],
    create,
    update,
    draw,
    key(s, key) {
      if (key === 'ArrowUp' || key === 'w') move(s, s.lane - 1);
      else if (key === 'ArrowDown' || key === 's') move(s, s.lane + 1);
      else if (key === ' ') s.boost = 0.5;
    },
    tap(s, _x, y) {
      let best = 0;
      LANES.forEach((ly, i) => {
        if (Math.abs(y - ly) < Math.abs(y - LANES[best])) best = i;
      });
      move(s, best);
    },
    isOver: s => s.hit,
    score: s => Math.floor(s.distance),
    hud: s => `Distance ${Math.floor(s.distance)} m   Coffee ${s.coffee}`,
    overTitle: () => 'OOPS, A BUMP',
    overLine: s => `You ran ${Math.floor(s.distance)} m`,
    LANES,
    PX
  };
})(typeof window !== 'undefined' ? window : globalThis);
