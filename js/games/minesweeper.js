// Biohazard Sweeper. The rules at the top have no page code, so they can be
// tested; the view below draws them with buttons.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const LEVELS = {
    easy: { rows: 9, cols: 9, germs: 10, label: '9×9' },
    medium: { rows: 16, cols: 16, germs: 40, label: '16×16' }
  };

  function newBoard(level) {
    const { rows, cols, germs } = LEVELS[level];
    const cells = Array.from({ length: rows * cols }, (_, i) => ({ i, germ: false, open: false, flag: false, near: 0 }));
    return { rows, cols, germs, cells, started: false, over: false, won: false };
  }

  function neighbours(board, i) {
    const r = Math.floor(i / board.cols);
    const c = i % board.cols;
    const list = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const y = r + dr;
        const x = c + dc;
        if ((dr || dc) && y >= 0 && y < board.rows && x >= 0 && x < board.cols) list.push(board.cells[y * board.cols + x]);
      }
    }
    return list;
  }

  // Germs are placed after the first move, away from it.
  function seed(board, first) {
    const safe = new Set([first, ...neighbours(board, first).map(n => n.i)]);
    const open = board.cells.filter(c => !safe.has(c.i));
    for (let k = 0; k < board.germs; k++) {
      open.splice(Math.floor(Math.random() * open.length), 1)[0].germ = true;
    }
    for (const cell of board.cells) cell.near = neighbours(board, cell.i).filter(n => n.germ).length;
    board.started = true;
  }

  function flood(board, start) {
    const todo = [start];
    while (todo.length) {
      const cell = todo.pop();
      if (cell.open || cell.flag) continue;
      cell.open = true;
      if (cell.germ) board.over = true;
      else if (!cell.near) todo.push(...neighbours(board, cell.i));
    }
  }

  // Opens a square, or its neighbours when an open number has enough flags.
  function reveal(board, i) {
    const cell = board.cells[i];
    if (board.over || cell.flag) return;
    if (!board.started) seed(board, i);
    if (!cell.open) {
      flood(board, cell);
    } else if (cell.near && neighbours(board, i).filter(n => n.flag).length === cell.near) {
      neighbours(board, i).forEach(n => flood(board, n));
    }
    if (!board.over && board.cells.every(c => c.open || c.germ)) {
      board.over = true;
      board.won = true;
    }
  }

  function toggleFlag(board, i) {
    const cell = board.cells[i];
    if (!board.over && !cell.open) cell.flag = !cell.flag;
  }

  function view(box, env) {
    box.innerHTML = `
      <div class="mines">
        <div class="mines-top">
          <output class="lcd" aria-label="Germs left"></output>
          <button type="button" class="face" aria-label="New game"></button>
          <output class="lcd" aria-label="Seconds"></output>
        </div>
        <div class="mines-tools" role="group" aria-label="Options">
          <button type="button" class="btn" data-level="easy">${LEVELS.easy.label}</button>
          <button type="button" class="btn" data-level="medium">${LEVELS.medium.label}</button>
          <button type="button" class="btn" data-flag aria-pressed="false">Flag mode</button>
        </div>
        <div class="mines-grid"></div>
      </div>`;
    const [count, clock] = box.querySelectorAll('.lcd');
    const face = box.querySelector('.face');
    const grid = box.querySelector('.mines-grid');
    const flagButton = box.querySelector('[data-flag]');
    flagButton.prepend(A.icon('flag', 16));

    let level = 'easy';
    let flagging = false;
    let board;
    let elapsed;

    const left = () => board.germs - board.cells.filter(c => c.flag).length;
    const lcd = n => String(Math.max(-99, Math.min(999, n))).padStart(3, '0');

    function paint() {
      board.cells.forEach((cell, i) => {
        const el = grid.children[i];
        const shown = board.over && cell.germ;
        const art = cell.flag && !(shown && !board.won) ? 'flag' : shown ? (board.won ? 'flag' : 'coccus') : '';
        const text = cell.open && !cell.germ && cell.near ? String(cell.near) : '';
        el.className = `cell${cell.open ? ' is-open' : ''}${cell.open && cell.germ ? ' is-hit' : ''}${text ? ` n${cell.near}` : ''}`;
        if (el.dataset.show !== art + text) {
          el.dataset.show = art + text;
          el.replaceChildren(art ? A.icon(art, 18) : text);
        }
      });
      face.replaceChildren(A.icon(!board.over ? 'faceHappy' : board.won ? 'faceCool' : 'faceSick', 26));
      count.textContent = lcd(left());
    }

    function reset() {
      board = newBoard(level);
      elapsed = 0;
      grid.style.setProperty('--cols', board.cols);
      grid.replaceChildren(...board.cells.map(cell => {
        const el = document.createElement('button');
        el.type = 'button';
        el.dataset.i = cell.i;
        el.dataset.show = '';
        el.setAttribute('aria-label', `Row ${Math.floor(cell.i / board.cols) + 1}, column ${(cell.i % board.cols) + 1}`);
        return el;
      }));
      box.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
      clock.textContent = lcd(0);
      paint();
    }

    function act(i, flag) {
      if (board.over) return;
      if (flag) {
        toggleFlag(board, i);
        A.sfx('good');
      } else {
        reveal(board, i);
        if (board.over) {
          A.sfx(board.won ? 'win' : 'lose');
          if (board.won) env.win();
        } else {
          A.sfx('hit');
        }
      }
      paint();
    }

    grid.addEventListener('click', e => {
      const el = e.target.closest('[data-i]');
      if (el) act(Number(el.dataset.i), flagging && !board.cells[el.dataset.i].open);
    });
    grid.addEventListener('contextmenu', e => {
      const el = e.target.closest('[data-i]');
      e.preventDefault();
      if (el) act(Number(el.dataset.i), true);
    });
    face.addEventListener('click', reset);
    box.querySelectorAll('[data-level]').forEach(b => b.addEventListener('click', () => {
      level = b.dataset.level;
      reset();
    }));
    flagButton.addEventListener('click', () => {
      flagging = !flagging;
      flagButton.setAttribute('aria-pressed', String(flagging));
    });

    reset();
    return {
      restart: reset,
      pause() {},
      // The clock only runs while this window is in front.
      update(dt) {
        if (!board.started || board.over) return;
        elapsed += dt;
        clock.textContent = lcd(Math.floor(elapsed));
      },
      hud: () => `Germs ${left()}   Time ${Math.floor(elapsed)} s`
    };
  }

  A.games.minesweeper = {
    id: 'minesweeper',
    title: 'Biohazard Sweeper',
    icon: 'faceSick',
    hint: 'Click to open. Right click or use flag mode to mark a germ.',
    view,
    // Rules exposed for tests
    LEVELS, newBoard, neighbours, reveal, toggleFlag
  };
})(typeof window !== 'undefined' ? window : globalThis);
