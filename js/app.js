(() => {
  'use strict';

  const STORAGE_KEY = 'night_shift_arcade_v2';
  const THEME_KEY = 'night_shift_arcade_theme';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const canvasWrap = document.getElementById('canvas-wrap');
  const minesWrap = document.getElementById('mines-wrap');
  const touchPad = document.getElementById('touch-pad');

  const stageTitle = document.getElementById('stage-title');
  const hudLeft = document.getElementById('hud-left');
  const hudMid = document.getElementById('hud-mid');
  const hudRight = document.getElementById('hud-right');
  const controlsText = document.getElementById('game-controls-text');

  const startBtn = document.getElementById('start-btn');
  const startMenu = document.getElementById('start-menu');
  const crtOverlay = document.getElementById('crt-overlay');
  const soundToggle = document.getElementById('sound-toggle');
  const crtToggle = document.getElementById('crt-toggle');
  const themeToggle = document.getElementById('theme-toggle');
  const trayClock = document.getElementById('tray-clock');

  let scores = { pagers: 0, ecg: 0, dash: 0, mines: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    scores = { ...scores, ...saved };
  } catch {}

  function saveScores() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(scores)); } catch {}
    document.getElementById('stat-pagers').textContent = scores.pagers;
    document.getElementById('stat-ecg').textContent = scores.ecg;
    document.getElementById('stat-dash').textContent = scores.dash;
    document.getElementById('stat-mines').textContent = scores.mines;
  }

  const api = {
    setHud(left, mid, gameKey, currentScore) {
      hudLeft.textContent = left;
      hudMid.textContent = mid;
      if (typeof currentScore === 'number' && gameKey && currentScore > (scores[gameKey] || 0)) {
        scores[gameKey] = currentScore;
        saveScores();
      }
      hudRight.textContent = gameKey === 'mines'
        ? `WINS: ${scores.mines}`
        : `HIGH: ${scores[gameKey] || 0}`;
    },
    incrementMinesWins() {
      scores.mines += 1;
      saveScores();
      hudRight.textContent = `WINS: ${scores.mines}`;
    }
  };

  const games = {
    pagers: window.ArcadePagers(api),
    ecg: window.ArcadeECG(api),
    dash: window.ArcadeDash(api),
    minesweeper: window.ArcadeMinesweeper(api)
  };

  let activeKey = null;
  let activeGame = null;
  let lastTime = 0;

  function selectGame(key) {
    if (!games[key] || activeKey === key) return;
    if (activeGame) activeGame.stop();

    activeKey = key;
    activeGame = games[key];

    stageTitle.textContent = activeGame.title;
    controlsText.textContent = activeGame.controlsText;

    const isDom = Boolean(activeGame.isDom);
    canvasWrap.hidden = isDom;
    minesWrap.hidden = !isDom;
    touchPad.hidden = isDom;

    document.querySelectorAll('[data-game]').forEach(el => {
      const match = el.dataset.game === key;
      el.classList.toggle('is-active', match);
      if (el.hasAttribute('aria-pressed')) {
        el.setAttribute('aria-pressed', String(match));
      }
    });

    activeGame.start();
    if (!isDom) canvas.focus();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    if (activeGame && !activeGame.isDom) {
      activeGame.update(dt);
      activeGame.render(ctx);
    }
    requestAnimationFrame(loop);
  }

  document.querySelectorAll('[data-game]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectGame(btn.dataset.game);
      startMenu.hidden = true;
      startBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    if (activeGame) activeGame.restart();
    if (activeGame && !activeGame.isDom) canvas.focus();
  });

  document.getElementById('reset-scores').addEventListener('click', () => {
    scores = { pagers: 0, ecg: 0, dash: 0, mines: 0 };
    saveScores();
    if (activeGame) activeGame.restart();
    startMenu.hidden = true;
    startBtn.setAttribute('aria-expanded', 'false');
  });

  window.addEventListener('keydown', e => {
    if (!activeGame || activeGame.isDom) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      if (document.activeElement === canvas || document.activeElement === document.body) {
        e.preventDefault();
      }
    }
    activeGame.onKeyDown(e.key);
  });

  window.addEventListener('keyup', e => {
    if (!activeGame || activeGame.isDom) return;
    activeGame.onKeyUp(e.key);
  });

  function canvasCoords(e) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.width,
      y: ((e.clientY - box.top) / box.height) * canvas.height
    };
  }

  canvas.addEventListener('pointermove', e => {
    if (!activeGame || activeGame.isDom) return;
    const p = canvasCoords(e);
    activeGame.onPointerMove(p.x, p.y);
  });

  canvas.addEventListener('pointerdown', e => {
    if (!activeGame || activeGame.isDom) return;
    canvas.focus();
    const p = canvasCoords(e);
    activeGame.onPointerDown(p.x, p.y);
  });

  touchPad.querySelectorAll('button[data-key]').forEach(btn => {
    const k = btn.dataset.key;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (activeGame && !activeGame.isDom) activeGame.onKeyDown(k);
    });
    const up = () => {
      if (activeGame && !activeGame.isDom) activeGame.onKeyUp(k);
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  });

  startBtn.addEventListener('click', () => {
    const open = startMenu.hidden;
    startMenu.hidden = !open;
    startBtn.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', e => {
    if (!startMenu.hidden && !startMenu.contains(e.target) && !startBtn.contains(e.target)) {
      startMenu.hidden = true;
      startBtn.setAttribute('aria-expanded', 'false');
    }
  });

  soundToggle.addEventListener('click', () => {
    const next = !window.ArcadeSound.isEnabled();
    window.ArcadeSound.setEnabled(next);
    soundToggle.setAttribute('aria-pressed', String(next));
    soundToggle.textContent = next ? '🔊 Sound: ON' : '🔇 Sound: OFF';
  });

  crtToggle.addEventListener('click', () => {
    const on = crtOverlay.classList.toggle('is-off') === false;
    crtToggle.setAttribute('aria-pressed', String(on));
    crtToggle.textContent = on ? '📺 CRT Scanlines: ON' : '📺 CRT Scanlines: OFF';
  });

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    themeToggle.setAttribute('aria-pressed', String(isDark));
    themeToggle.textContent = isDark ? '🌙 Dark XP' : '☀ Light XP';
    try { localStorage.setItem(THEME_KEY, theme); } catch {}
  }

  let initialTheme = 'dark';
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') initialTheme = savedTheme;
  } catch {}
  applyTheme(initialTheme);

  themeToggle.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });

  function updateClock() {
    const now = new Date();
    trayClock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  updateClock();
  setInterval(updateClock, 15000);

  saveScores();
  selectGame('pagers');
  requestAnimationFrame(loop);
})();
