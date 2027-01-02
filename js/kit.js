// Shared pieces every canvas game uses: screen size, text, particles and the
// ready / playing / paused / over cycle. Games only describe their own rules.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };

  A.W = 480;
  A.H = 360;
  const RESTART_DELAY = 0.9; // seconds the final score stays before a key can skip it

  A.sfx = name => {
    if (root.ArcadeSound) root.ArcadeSound.play(name);
  };

  A.text = (ctx, str, x, y, size = 16, color = '#fff', align = 'center') => {
    ctx.font = `bold ${size}px "JetBrains Mono", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  };

  // A raised (or sunk) block with the hard edges of a Windows XP game.
  A.bevel = (ctx, x, y, w, h, face, sunk) => {
    ctx.fillStyle = sunk ? '#ffffff' : '#404040';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = sunk ? '#404040' : '#ffffff';
    ctx.fillRect(x, y, w - 3, h - 3);
    ctx.fillStyle = face;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  };

  A.burst = (list, x, y, color, count = 10, speed = 90) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random();
      const v = speed * (0.4 + Math.random() * 0.6);
      list.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: 0.5, color });
    }
  };

  A.moveParticles = (list, dt) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  };

  A.drawParticles = (ctx, list) => {
    for (const p of list) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  };

  function panel(ctx, title, lines, color) {
    ctx.fillStyle = 'rgba(8, 14, 34, 0.86)';
    ctx.fillRect(0, A.H / 2 - 66, A.W, 132);
    A.text(ctx, title, A.W / 2, A.H / 2 - 34, 24, color);
    lines.forEach((line, i) => A.text(ctx, line, A.W / 2, A.H / 2 + 2 + i * 24, 15, '#f3f7ff'));
  }

  // Wraps a game's rules. `onScore` is called whenever a result should be saved.
  A.session = (game, onScore = () => {}) => {
    let state = game.create();
    let phase = game.autoStart ? 'playing' : 'ready';
    let overFor = 0;

    function restart(play) {
      state = game.create();
      phase = play || game.autoStart ? 'playing' : 'ready';
      overFor = 0;
    }

    // Returns true when the input was used to start, resume or restart.
    function wake() {
      if (phase === 'playing') return false;
      if (phase === 'over') {
        if (overFor >= RESTART_DELAY) restart(true);
      } else {
        phase = 'playing';
      }
      return true;
    }

    return {
      get state() { return state; },
      get phase() { return phase; },
      restart: () => restart(false),
      pause() {
        if (phase !== 'playing') return;
        phase = 'paused';
        if (game.lift) game.lift(state, 'all');
        onScore(game.score(state));
      },
      resume() {
        if (phase === 'paused') phase = 'playing';
      },
      key(name) {
        if ((!wake() || game.holds) && game.key) game.key(state, name);
      },
      // A held key or button was let go.
      lift(name) {
        if (game.lift) game.lift(state, name);
      },
      tap(x, y) {
        if (!wake() && game.tap) game.tap(state, x, y);
      },
      hover(x, y) {
        if (phase === 'playing' && game.hover) game.hover(state, x, y);
      },
      // True when something on the field was picked up to be dragged.
      grab: (x, y) => Boolean(phase === 'playing' && game.grab && game.grab(state, x, y)),
      carry(x, y) {
        game.carry(state, x, y);
      },
      release(x, y) {
        game.release(state, x, y);
      },
      button(id) {
        // Some buttons set up a new game, such as picking a rhythm.
        if (game.choose && game.choose(id)) {
          onScore(game.score(state));
          restart(false);
          return;
        }
        if (phase === 'over') return;
        if (phase !== 'playing') phase = 'playing';
        game.button(state, id);
      },
      // A slider changes the game's setting and starts it afresh.
      slide(value) {
        onScore(game.score(state));
        game.slide(value);
        restart(false);
      },
      update(dt) {
        if (phase === 'over') overFor += dt;
        if (phase !== 'playing') return;
        game.update(state, dt);
        if (game.isOver(state)) {
          phase = 'over';
          onScore(game.score(state));
        }
      },
      draw(ctx) {
        game.draw(ctx, state);
        if (phase === 'ready') {
          panel(ctx, game.title.toUpperCase(), [...game.intro, 'Tap or press space'], '#7fe3ff');
        } else if (phase === 'paused') {
          panel(ctx, 'PAUSED', ['Tap or press space to go on'], '#7fe3ff');
        } else if (phase === 'over') {
          const again = overFor >= RESTART_DELAY ? 'Tap or press space to play again' : '';
          panel(ctx, game.overTitle(state), [game.overLine(state), again], '#ff8ac4');
        }
      }
    };
  };

  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
