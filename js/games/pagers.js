(() => {
  'use strict';

  const W = 600;
  const H = 440;
  const LANES = [
    { name: 'ER', color: '#ff44a6' },
    { name: 'ICU', color: '#ffd447' },
    { name: 'SURG', color: '#00f0ff' },
    { name: 'LAB', color: '#38e57d' }
  ];
  const CONSULTS = ['STAT CT', 'CONSULT', 'ABG LAB', 'MED REC', 'DISCHARGE', 'CODE EKG'];

  window.ArcadePagers = function createPagers(api) {
    let state = 'ready'; // ready | playing | over
    let score = 0;
    let streak = 0;
    let missed = 0;
    let lane = 1;
    let pages = [];
    let flashes = [];
    let spawnTimer = 0;
    let elapsed = 0;
    let slowTimer = 0;

    function resetAll() {
      state = 'ready';
      score = 0;
      streak = 0;
      missed = 0;
      lane = 1;
      pages = [];
      flashes = [];
      spawnTimer = 0.4;
      elapsed = 0;
      slowTimer = 0;
      syncHud();
    }

    function syncHud() {
      const mult = 1 + Math.floor(streak / 5);
      api.setHud(`CONSULTS: ${score}`, `STREAK: ${streak} (${mult}x)  MISSED: ${missed}/3`, 'pagers', score);
    }

    function spawnPage() {
      const l = Math.floor(Math.random() * 4);
      const isCoffee = Math.random() < 0.12;
      const isStat = !isCoffee && Math.random() < 0.30;
      const label = isCoffee ? 'ESPRESSO' : CONSULTS[Math.floor(Math.random() * CONSULTS.length)];
      const baseSpeed = 62 + Math.min(95, elapsed * 2.1) + (isStat ? 28 : 0);
      pages.push({
        lane: l,
        y: 34,
        speed: baseSpeed,
        label,
        isStat,
        isCoffee
      });
    }

    function answerLane(targetLane) {
      lane = targetLane;
      if (state === 'ready' || state === 'over') {
        if (state === 'over') resetAll();
        state = 'playing';
        window.ArcadeSound.hit();
        return;
      }

      // Find the lowest (most urgent) page in the selected lane
      let bestIdx = -1;
      let bestY = -1;
      for (let i = 0; i < pages.length; i++) {
        if (pages[i].lane === lane && pages[i].y > bestY) {
          bestY = pages[i].y;
          bestIdx = i;
        }
      }

      const lx = lane * 150 + 75;
      if (bestIdx >= 0) {
        const p = pages[bestIdx];
        pages.splice(bestIdx, 1);
        if (p.isCoffee) {
          slowTimer = 5.0;
          score += 50;
          flashes.push({ x: lx, y: p.y, text: 'CAFFEINE BOOST!', color: '#ffd447', life: 0.7 });
          window.ArcadeSound.power();
        } else {
          streak += 1;
          const mult = 1 + Math.floor(streak / 5);
          const pts = (p.isStat ? 40 : 20) * mult;
          score += pts;
          flashes.push({ x: lx, y: p.y, text: `CLEARED +${pts}`, color: LANES[lane].color, life: 0.6 });
          window.ArcadeSound.brick();
        }
      } else {
        streak = 0;
        flashes.push({ x: lx, y: H - 82, text: 'NO PAGE', color: '#9eb3d6', life: 0.4 });
        window.ArcadeSound.hit();
      }
      syncHud();
    }

    function update(dt) {
      for (let i = flashes.length - 1; i >= 0; i--) {
        flashes[i].y -= 26 * dt;
        flashes[i].life -= dt;
        if (flashes[i].life <= 0) flashes.splice(i, 1);
      }
      if (state !== 'playing') return;

      elapsed += dt;
      if (slowTimer > 0) slowTimer -= dt;
      const speedMul = slowTimer > 0 ? 0.52 : 1.0;

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnPage();
        spawnTimer = Math.max(0.55, 1.45 - elapsed * 0.018);
      }

      for (let i = pages.length - 1; i >= 0; i--) {
        const p = pages[i];
        p.y += p.speed * speedMul * dt;
        if (p.y >= H - 64) {
          pages.splice(i, 1);
          if (!p.isCoffee) {
            missed += 1;
            streak = 0;
            flashes.push({ x: p.lane * 150 + 75, y: H - 72, text: 'OVERDUE!', color: '#ff44a6', life: 0.8 });
            window.ArcadeSound.lose();
            if (missed >= 3) state = 'over';
            syncHud();
          }
        }
      }
    }

    function render(ctx) {
      ctx.fillStyle = '#070a17';
      ctx.fillRect(0, 0, W, H);

      // 4 Hospital Ward Lanes
      for (let i = 0; i < 4; i++) {
        const x = i * 150;
        ctx.fillStyle = i === lane ? 'rgba(0, 240, 255, 0.07)' : 'rgba(255, 255, 255, 0.015)';
        ctx.fillRect(x + 2, 0, 146, H);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
        ctx.strokeRect(x + 2, 2, 146, H - 4);

        // Ward Header
        ctx.fillStyle = '#11172a';
        ctx.fillRect(x + 6, 6, 138, 24);
        ctx.fillStyle = LANES[i].color;
        ctx.font = 'bold 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`[${i + 1}] ${LANES[i].name}`, x + 75, 23);
      }

      // Danger Desk Line
      ctx.fillStyle = '#ff44a6';
      ctx.fillRect(0, H - 62, W, 2);

      // Dropping Consult Pagers
      for (const p of pages) {
        const cx = p.lane * 150 + 75;
        const w = 122;
        const h = 34;
        ctx.fillStyle = p.isCoffee ? '#3b2812' : p.isStat ? '#4a1026' : '#16213c';
        ctx.fillRect(cx - w / 2, p.y - h / 2, w, h);
        ctx.strokeStyle = p.isCoffee ? '#ffd447' : p.isStat ? '#ff44a6' : LANES[p.lane].color;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - w / 2, p.y - h / 2, w, h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, cx, p.y + 4);
      }

      // On-Call Resident Desk Cursor
      const rx = lane * 150 + 75;
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(rx - 44, H - 50, 88, 34);
      ctx.fillStyle = '#070a17';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ANSWER', rx, H - 29);

      // Floating Feedback
      for (const f of flashes) {
        ctx.fillStyle = f.color;
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }

      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(7, 10, 23, 0.84)';
        ctx.fillRect(0, H / 2 - 48, W, 96);
        ctx.textAlign = 'center';
        ctx.fillStyle = state === 'over' ? '#ff44a6' : '#00f0ff';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText(state === 'over' ? 'PAGER OVERLOAD' : 'PAGER RUSH', W / 2, H / 2 - 6);
        ctx.fillStyle = '#f3f7ff';
        ctx.font = '13px "JetBrains Mono", monospace';
        ctx.fillText('PRESS 1-4, ARROWS + SPACE, OR CLICK A LANE TO CLEAR CONSULTS', W / 2, H / 2 + 22);
      }
    }

    return {
      title: 'Pager Rush',
      controlsText: 'Select Ward: ← / → or 1–4. Answer Consult: Space or Click Lane.',
      start() { resetAll(); },
      stop() {},
      restart() { resetAll(); },
      update,
      render,
      onKeyDown(key) {
        if (key === '1' || key === '2' || key === '3' || key === '4') {
          answerLane(Number(key) - 1);
        } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
          lane = Math.max(0, lane - 1);
        } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
          lane = Math.min(3, lane + 1);
        } else if (key === ' ') {
          answerLane(lane);
        }
      },
      onKeyUp() {},
      onPointerMove(x) {
        lane = Math.max(0, Math.min(3, Math.floor(x / 150)));
      },
      onPointerDown(x) {
        answerLane(Math.max(0, Math.min(3, Math.floor(x / 150))));
      }
    };
  };
})();
