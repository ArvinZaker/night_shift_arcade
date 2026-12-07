// Night Hallway Dash: obstacles arrive in rows that block up to three of the
// four lanes. There is always a way through; rows get closer and faster.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const LANES = [86, 158, 230, 302];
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
      s.items.push({ lane, x, kind: Math.random() < 0.6 ? 'cart' : 'wetsign' });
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

  function draw(ctx, s) {
    ctx.fillStyle = '#1b2347';
    ctx.fillRect(0, 0, A.W, A.H);
    // Wall with night windows
    const scroll = (s.distance * 14) % 120;
    for (let x = -scroll; x < A.W; x += 120) {
      ctx.fillStyle = '#2b3768';
      ctx.fillRect(x + 20, 12, 56, 30);
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(x + 30, 20, 4, 4);
      ctx.fillRect(x + 58, 28, 4, 4);
    }
    LANES.forEach((y, i) => {
      ctx.fillStyle = i % 2 ? '#c4d3e8' : '#d3e0f2';
      ctx.fillRect(0, y - 36, A.W, 72);
    });
    ctx.fillStyle = '#9fb3d1';
    for (let x = -((s.distance * 14) % 60); x < A.W; x += 60) ctx.fillRect(x, 50, 3, 288);

    for (const it of s.items) {
      const bob = it.kind === 'coffee' ? Math.sin(s.time * 6 + it.lane) * 3 : 0;
      A.sprite(ctx, it.kind, it.x, LANES[it.lane] + bob, it.kind === 'coffee' ? 42 : 54);
    }
    const y = LANES[s.lane];
    const frame = Math.floor(s.time * 10) % 2 ? 'runnerA' : 'runnerB';
    if (s.boost > 0) {
      ctx.fillStyle = 'rgba(255, 212, 71, 0.55)';
      for (let i = 1; i <= 3; i++) ctx.fillRect(PX - 30 - i * 14, y - 12 + i * 6, 14, 4);
    }
    A.sprite(ctx, frame, PX, y, 56);
    A.drawParticles(ctx, s.bits);
  }

  A.games.dash = {
    id: 'dash',
    title: 'Night Hallway Dash',
    icon: 'runnerA',
    hint: 'Up and down arrows, or tap a lane. Space for a burst of speed.',
    intro: ['Slip between the carts', 'Coffee gives you a boost'],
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
    overTitle: () => 'BUMPED THE CART',
    overLine: s => `You ran ${Math.floor(s.distance)} m`,
    LANES,
    PX
  };
})(typeof window !== 'undefined' ? window : globalThis);
