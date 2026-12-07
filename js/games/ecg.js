(() => {
  'use strict';

  const W = 600;
  const H = 440;
  const GATE_X = 110;

  window.ArcadeECG = function createECG(api) {
    let state = 'ready'; // ready | playing | over
    let score = 0;
    let streak = 0;
    let stability = 5;
    let beats = [];
    let spawnTimer = 0.6;
    let speed = 200;
    let feedback = { text: '', color: '#38e57d', life: 0 };
    let scanPhase = 0;

    function resetAll() {
      state = 'ready';
      score = 0;
      streak = 0;
      stability = 5;
      beats = [];
      spawnTimer = 0.5;
      speed = 200;
      feedback = { text: '', color: '#38e57d', life: 0 };
      syncHud();
    }

    function syncHud() {
      const bpm = Math.round(60 + (speed - 200) * 0.35);
      api.setHud(`SCORE: ${score}`, `STREAK: ${streak}  HR: ${bpm} BPM  STABILITY: ${stability}/5`, 'ecg', score);
    }

    function triggerPulse() {
      if (state === 'ready' || state === 'over') {
        if (state === 'over') resetAll();
        state = 'playing';
        window.ArcadeSound.hit();
        return;
      }

      // Check closest unhit R-wave spike to GATE_X
      let best = null;
      let bestDist = 999;
      for (const b of beats) {
        if (b.hit) continue;
        const d = Math.abs(b.x - GATE_X);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }

      if (best && bestDist <= 38) {
        best.hit = true;
        if (bestDist <= 15) {
          streak += 1;
          const pts = 100 + streak * 10;
          score += pts;
          feedback = { text: `SINUS PERFECT! +${pts}`, color: '#00f0ff', life: 0.7 };
          window.ArcadeSound.power();
        } else {
          streak += 1;
          const pts = 50 + streak * 5;
          score += pts;
          feedback = { text: `GOOD +${pts}`, color: '#38e57d', life: 0.6 };
          window.ArcadeSound.eat();
        }
        speed = Math.min(370, speed + 3.5);
      } else {
        streak = 0;
        stability -= 1;
        feedback = { text: 'EARLY / MISS!', color: '#ff44a6', life: 0.7 };
        window.ArcadeSound.lose();
        if (stability <= 0) state = 'over';
      }
      syncHud();
    }

    function update(dt) {
      scanPhase += dt;
      if (feedback.life > 0) feedback.life -= dt;
      if (state !== 'playing') return;

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        beats.push({ x: W + 24, hit: false, amp: 95 + Math.random() * 25 });
        spawnTimer = Math.max(0.48, 1.05 - (speed - 200) * 0.0028);
      }

      for (let i = beats.length - 1; i >= 0; i--) {
        const b = beats[i];
        b.x -= speed * dt;
        if (!b.hit && b.x < GATE_X - 42) {
          b.hit = true;
          streak = 0;
          stability -= 1;
          feedback = { text: 'MISSED R-WAVE!', color: '#ff44a6', life: 0.7 };
          window.ArcadeSound.lose();
          if (stability <= 0) state = 'over';
          syncHud();
        }
        if (b.x < -50) beats.splice(i, 1);
      }
    }

    function waveY(x) {
      const base = H * 0.58;
      let dy = Math.sin(x * 0.03 + scanPhase * 2) * 3;
      for (const b of beats) {
        const dx = x - b.x;
        if (Math.abs(dx) < 34) {
          // P-Q-R-S-T complex approximation
          if (dx > -26 && dx < -14) dy -= 14 * Math.sin(((dx + 26) / 12) * Math.PI);
          else if (dx >= -14 && dx < -6) dy += 20;
          else if (dx >= -6 && dx <= 6) dy -= b.amp * (1 - Math.abs(dx) / 6);
          else if (dx > 6 && dx <= 14) dy += 26 * (1 - (dx - 6) / 8);
          else if (dx > 14 && dx < 32) dy -= 18 * Math.sin(((dx - 14) / 18) * Math.PI);
        }
      }
      return base + dy;
    }

    function render(ctx) {
      ctx.fillStyle = '#04100d';
      ctx.fillRect(0, 0, W, H);

      // Oscilloscope ECG paper grid
      ctx.strokeStyle = 'rgba(56, 229, 125, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 25) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += 25) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // Target Beat Gate
      ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
      ctx.fillRect(GATE_X - 28, 30, 56, H - 60);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(GATE_X - 28, 30, 56, H - 60);

      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SYNC GATE', GATE_X, 48);

      // Live ECG Waveform
      ctx.strokeStyle = streak >= 8 ? '#00f0ff' : '#38e57d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const y = waveY(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Highlight peaks
      for (const b of beats) {
        ctx.fillStyle = b.hit ? 'rgba(255,255,255,0.2)' : '#ffd447';
        ctx.beginPath();
        ctx.arc(b.x, H * 0.58 - b.amp + 6, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (feedback.life > 0) {
        ctx.fillStyle = feedback.color;
        ctx.font = 'bold 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(feedback.text, W / 2, 86);
      }

      if (state !== 'playing') {
        ctx.fillStyle = 'rgba(4, 16, 13, 0.84)';
        ctx.fillRect(0, H / 2 - 48, W, 96);
        ctx.textAlign = 'center';
        ctx.fillStyle = state === 'over' ? '#ff44a6' : '#38e57d';
        ctx.font = 'bold 24px "JetBrains Mono", monospace';
        ctx.fillText(state === 'over' ? 'ASYSTOLE! SHIFT OVER' : 'ECG RHYTHM MONITOR', W / 2, H / 2 - 6);
        ctx.fillStyle = '#f3f7ff';
        ctx.font = '13px "JetBrains Mono", monospace';
        ctx.fillText('PRESS SPACE OR CLICK WHEN EACH R-WAVE SPIKE CROSSES THE SYNC GATE', W / 2, H / 2 + 22);
      }
    }

    return {
      title: 'ECG Rhythm',
      controlsText: 'Sync Pulse: Space or Click as each R-wave spike enters the cyan gate.',
      start() { resetAll(); },
      stop() {},
      restart() { resetAll(); },
      update,
      render,
      onKeyDown(key) {
        if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown') triggerPulse();
      },
      onKeyUp() {},
      onPointerMove() {},
      onPointerDown() { triggerPulse(); }
    };
  };
})();
