(() => {
  'use strict';

  const W = 600;
  const H = 440;
  const LANE_Y = [96, 178, 260, 342];

  window.ArcadeDash = function createDash(api) {
    let state = 'ready'; // ready | playing | over
    let score = 0;
    let coffee = 0;
    let lane = 1;
    let items = [];
    let spawnTimer = 0.6;
    let speed = 220;
    let scrollX = 0;
    let dashTimer = 0;

    function resetAll() {
      state = 'ready';
      score = 0;
      coffee = 0;
      lane = 1;
      items = [];
      spawnTimer = 0.5;
      speed = 220;
      scrollX = 0;
      dashTimer = 0;
      syncHud();
    }

    function syncHud() {
      api.setHud(`DISTANCE: ${Math.floor(score)}m`, `COFFEE: ${coffee}  SPEED: ${Math.round(speed)}`, 'dash', Math.floor(score));
    }

    function moveLane(delta) {
      if (state === 'ready' || state === 'over') {
        if (state === 'over') resetAll();
        state = 'playing';
      }
      lane = Math.max(0, Math.min(3, lane + delta));
      window.ArcadeSound.hit();
    }

    function spawnItem() {
      const l = Math.floor(Math.random() * 4);
      const roll = Math.random();
      let kind = 'stretcher';
      if (roll < 0.28) kind = 'coffee';
      else if (roll < 0.48) kind = 'cone';
      items.push({ lane: l, x: W + 40, kind });
    }

    function update(dt) {
      if (state !== 'playing') return;

      const curSpeed = dashTimer > 0 ? speed * 1.45 : speed;
      if (dashTimer > 0) dashTimer -= dt;

      scrollX = (scrollX + curSpeed * dt) % 80;
      score += (curSpeed * dt) / 14;
      speed = Math.min(430, speed + 4.5 * dt);

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnItem();
        spawnTimer = Math.max(0.36, 0.92 - (speed - 220) * 0.0022);
      }

      const px = 88;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.x -= curSpeed * dt;
        if (it.lane === lane && Math.abs(it.x - px) < 34) {
          if (it.kind === 'coffee') {
            coffee += 1;
            score += 35;
            dashTimer = 1.4;
            items.splice(i, 1);
            window.ArcadeSound.power();
          } else {
            state = 'over';
            window.ArcadeSound.lose();
          }
          syncHud();
          continue;
        }
        if (it.x < -60) items.splice(i, 1);
      }
      syncHud();
    }

    function render(ctx) {
      ctx.fillStyle = '#090e1c';
      ctx.fillRect(0, 0, W, H);

      // Hospital Corridor Lanes
      for (let i = 0; i < 4; i++) {
        const y = LANE_Y[i];
        ctx.fillStyle = i % 2 === 0 ? '#11182c' : '#0d1324';
        ctx.fillRect(0, y - 36, W, 72);
        ctx.fillStyle = 'rgba(0, 240, 255, 0.18)';
        for (let sx = -scrollX; sx < W; sx += 80) {
          ctx.fillRect(sx, y + 34, 42, 2);
        }
      }

      // Items & Obstacles
      for (const it of items) {
        const y = LANE_Y[it.lane];
        if (it.kind === 'coffee') {
          ctx.fillStyle = '#ffd447';
          ctx.fillRect(it.x - 12, y - 14, 24, 28);
          ctx.fillStyle = '#4a2a1b';
          ctx.fillRect(it.x - 9, y - 10, 18, 8);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('☕', it.x, y + 8);
        } else if (it.kind === 'cone') {
          ctx.fillStyle = '#ff7b3b';
          ctx.fillRect(it.x - 14, y - 16, 28, 32);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(it.x - 10, y - 4, 20, 6);
        } else {
          // Rolling Stretcher
          ctx.fillStyle = '#ff44a6';
          ctx.fillRect(it.x - 24, y - 16, 48, 32);
          ctx.fillStyle = '#e8f1ff';
          ctx.fillRect(it.x - 20, y - 12, 40, 20);
        }
      }

      // Scrubs Runner
      const py = LANE_Y[lane];
      ctx.fillStyle = dashTimer > 0 ? '#ffd447' : '#00f0ff';
      ctx.fillRect(70, py - 18, 36, 36);
      ctx.fillStyle = '#070a17';
      ctx.fillRect(80, py - 10, 16, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MD', 88, py + 10);

      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(9, 14, 28, 0.84)';
        ctx.fillRect(0, H / 2 - 48, W, 96);
        ctx.textAlign = 'center';
        ctx.fillStyle = state === 'over' ? '#ff44a6' : '#00f0ff';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText(state === 'over' ? 'TRIPPED ON STRETCHER!' : 'NIGHT HALLWAY DASH', W / 2, H / 2 - 6);
        ctx.fillStyle = '#f3f7ff';
        ctx.font = '13px "JetBrains Mono", monospace';
        ctx.fillText('UP / DOWN TO DODGE STRETCHERS • GRAB COFFEE FOR SPEED', W / 2, H / 2 + 22);
      }
    }

    return {
      title: 'Night Hallway Dash',
      controlsText: 'Switch Lane: ↑ / ↓ or W / S (or tap lane). Sprint: Space.',
      start() { resetAll(); },
      stop() {},
      restart() { resetAll(); },
      update,
      render,
      onKeyDown(key) {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') moveLane(-1);
        else if (key === 'ArrowDown' || key === 's' || key === 'S') moveLane(1);
        else if (key === ' ') {
          if (state !== 'playing') moveLane(0);
          else dashTimer = 0.5;
        }
      },
      onKeyUp() {},
      onPointerMove() {},
      onPointerDown(_x, y) {
        if (state !== 'playing') {
          moveLane(0);
          return;
        }
        let closest = 0;
        let best = 999;
        for (let i = 0; i < 4; i++) {
          const d = Math.abs(y - LANE_Y[i]);
          if (d < best) { best = d; closest = i; }
        }
        lane = closest;
        window.ArcadeSound.hit();
      }
    };
  };
})();
