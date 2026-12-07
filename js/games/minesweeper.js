(() => {
  'use strict';

  const CONFIGS = {
    easy: { rows: 9, cols: 9, mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 }
  };

  window.ArcadeMinesweeper = function createMinesweeper(api) {
    const gridEl = document.getElementById('mines-grid');
    const countEl = document.getElementById('mines-count');
    const timerEl = document.getElementById('mines-timer');
    const faceEl = document.getElementById('mines-face');
    const diffBtns = document.querySelectorAll('.mines-diff button');

    let diff = 'easy';
    let flagMode = false;
    let board = [];
    let firstClick = true;
    let gameOver = false;
    let elapsed = 0;
    let timerId = null;

    function pad3(n) {
      const clamped = Math.max(-99, Math.min(999, n));
      if (clamped < 0) return '-' + String(Math.abs(clamped)).padStart(2, '0');
      return String(clamped).padStart(3, '0');
    }

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function startTimer() {
      stopTimer();
      timerId = setInterval(() => {
        if (!gameOver && !firstClick) {
          elapsed += 1;
          timerEl.textContent = pad3(elapsed);
        }
      }, 1000);
    }

    function initBoard() {
      stopTimer();
      const { rows, cols, mines } = CONFIGS[diff];
      board = [];
      firstClick = true;
      gameOver = false;
      elapsed = 0;
      faceEl.textContent = '🙂';
      timerEl.textContent = '000';
      countEl.textContent = pad3(mines);

      gridEl.style.gridTemplateColumns = `repeat(${cols}, auto)`;
      gridEl.innerHTML = '';

      for (let r = 0; r < rows; r++) {
        const row = [];
        for (let c = 0; c < cols; c++) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'mine-cell';
          btn.setAttribute('aria-label', `Row ${r + 1} Column ${c + 1}`);
          btn.addEventListener('click', () => onLeftClick(r, c));
          btn.addEventListener('contextmenu', e => {
            e.preventDefault();
            onRightClick(r, c);
          });
          gridEl.appendChild(btn);
          row.push({ r, c, mine: false, open: false, flag: false, adj: 0, el: btn });
        }
        board.push(row);
      }

      api.setHud(`MINES: ${mines}`, `TIME: 0s`, 'mines', null);
    }

    function neighbors(r, c) {
      const { rows, cols } = CONFIGS[diff];
      const list = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) list.push(board[nr][nc]);
        }
      }
      return list;
    }

    function placeMines(safeR, safeC) {
      const { rows, cols, mines } = CONFIGS[diff];
      let placed = 0;
      while (placed < mines) {
        const r = Math.floor(Math.random() * rows);
        const c = Math.floor(Math.random() * cols);
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        if (!board[r][c].mine) {
          board[r][c].mine = true;
          placed += 1;
        }
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!board[r][c].mine) {
            board[r][c].adj = neighbors(r, c).filter(n => n.mine).length;
          }
        }
      }
    }

    function updateCounters() {
      const { mines } = CONFIGS[diff];
      let flagged = 0;
      for (const row of board) {
        for (const cell of row) {
          if (cell.flag) flagged += 1;
        }
      }
      const left = mines - flagged;
      countEl.textContent = pad3(left);
      api.setHud(`MINES: ${left}`, `TIME: ${elapsed}s`, 'mines', null);
    }

    function revealCell(cell) {
      if (cell.open || cell.flag) return;
      cell.open = true;
      cell.el.classList.add('is-open');

      if (cell.mine) {
        cell.el.classList.add('is-boom');
        cell.el.textContent = '💥';
        endGame(false);
        return;
      }

      if (cell.adj > 0) {
        cell.el.textContent = String(cell.adj);
        cell.el.classList.add(`mine-n${cell.adj}`);
      } else {
        for (const n of neighbors(cell.r, cell.c)) {
          if (!n.open && !n.flag) revealCell(n);
        }
      }
    }

    function checkWin() {
      const { rows, cols, mines } = CONFIGS[diff];
      let opened = 0;
      for (const row of board) {
        for (const cell of row) {
          if (cell.open) opened += 1;
        }
      }
      if (opened === rows * cols - mines) {
        endGame(true);
      }
    }

    function endGame(won) {
      gameOver = true;
      stopTimer();
      faceEl.textContent = won ? '😎' : '😵';
      for (const row of board) {
        for (const cell of row) {
          if (cell.mine && !cell.open) {
            cell.el.textContent = won ? '🚩' : '☣️';
          }
        }
      }
      if (won) {
        window.ArcadeSound.win();
        api.incrementMinesWins();
      } else {
        window.ArcadeSound.lose();
      }
    }

    function onLeftClick(r, c) {
      if (gameOver) return;
      if (flagMode) {
        onRightClick(r, c);
        return;
      }
      const cell = board[r][c];
      if (cell.flag) return;

      if (firstClick) {
        firstClick = false;
        placeMines(r, c);
        startTimer();
      }

      if (cell.open && cell.adj > 0) {
        const adjFlags = neighbors(r, c).filter(n => n.flag).length;
        if (adjFlags === cell.adj) {
          for (const n of neighbors(r, c)) {
            if (!n.open && !n.flag) revealCell(n);
          }
          window.ArcadeSound.hit();
          if (!gameOver) checkWin();
        }
        return;
      }

      revealCell(cell);
      window.ArcadeSound.hit();
      if (!gameOver) checkWin();
    }

    function onRightClick(r, c) {
      if (gameOver) return;
      const cell = board[r][c];
      if (cell.open) return;
      cell.flag = !cell.flag;
      cell.el.textContent = cell.flag ? '🚩' : '';
      window.ArcadeSound.eat();
      updateCounters();
    }

    faceEl.addEventListener('click', initBoard);
    diffBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.diff;
        if (mode === 'flag') {
          flagMode = !flagMode;
          btn.textContent = `🚩 Flag Mode: ${flagMode ? 'ON' : 'OFF'}`;
          btn.setAttribute('aria-pressed', String(flagMode));
          return;
        }
        diff = mode;
        diffBtns.forEach(b => {
          if (b.dataset.diff !== 'flag') {
            b.classList.toggle('is-selected', b.dataset.diff === diff);
          }
        });
        initBoard();
      });
    });

    return {
      title: 'Biohazard Sweeper',
      controlsText: 'Left-click: Reveal (click open number to chord). Right-click or Flag Mode: Plant flag.',
      isDom: true,
      start() { initBoard(); },
      stop() { stopTimer(); },
      restart() { initBoard(); }
    };
  };
})();
