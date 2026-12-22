// The call room cat: walks along the top of the taskbar, grooms, yawns, naps,
// and likes being petted. Sprite sheet: the classic Neko, 32 px frames.
(() => {
  'use strict';

  // Column and row of each frame in assets/cat.gif.
  const FRAMES = {
    sit: [[3, 3]],
    alert: [[7, 3]],
    groom: [[5, 0], [6, 0], [7, 0]],
    yawn: [[3, 2]],
    sleep: [[2, 0], [2, 1]],
    right: [[3, 0], [3, 1]],
    left: [[4, 2], [4, 3]]
  };
  // What may follow sitting, and how long each thing lasts, in ticks of 0.1 s.
  const LASTS = { sit: 30, alert: 8, groom: 24, yawn: 12, sleep: 150 };

  const cat = document.createElement('button');
  cat.type = 'button';
  cat.className = 'cat';
  cat.title = 'Pet the cat';
  cat.setAttribute('aria-label', 'Pet the call room cat');
  const sprite = document.createElement('span');
  cat.append(sprite);
  document.body.append(cat);

  let x = 120;
  let goal = x;
  let mood = 'sit';
  let ticks = 0;

  function become(next) {
    mood = next;
    ticks = 0;
  }

  // How far right the cat may go: it stops short of the title on the wallpaper.
  function reach() {
    const mark = document.querySelector('.wallmark');
    const box = mark && mark.getBoundingClientRect();
    const low = box && box.bottom > cat.getBoundingClientRect().top;
    return Math.max(0, (low ? box.left : window.innerWidth) - cat.offsetWidth);
  }

  function choose() {
    const roll = Math.random();
    if (mood === 'yawn') return become('sleep');
    if (mood !== 'sit') return become('sit');
    if (roll < 0.45) {
      goal = Math.random() * reach();
      return become(goal > x ? 'right' : 'left');
    }
    if (roll < 0.65) return become('groom');
    if (roll < 0.8) return become('yawn');
    return become('sit');
  }

  function step() {
    if (document.hidden) return;
    ticks += 1;
    if (mood === 'right' || mood === 'left') {
      goal = Math.min(goal, reach());
      const left = goal - x;
      x += Math.sign(left) * Math.min(8, Math.abs(left));
      if (Math.abs(goal - x) < 1) become('sit');
    } else if (ticks > LASTS[mood]) {
      choose();
    }
    x = Math.min(x, reach());
    const frames = FRAMES[mood];
    const pace = mood === 'sleep' ? 8 : 2;
    const [column, row] = frames[Math.floor(ticks / pace) % frames.length];
    sprite.style.backgroundPosition = `${-32 * column}px ${-32 * row}px`;
    cat.style.left = `${x}px`;
  }

  cat.addEventListener('click', () => {
    become('alert');
    const heart = document.createElement('i');
    heart.textContent = '♥';
    cat.append(heart);
    window.setTimeout(() => heart.remove(), 900);
  });

  window.setInterval(step, 100);
  step();
})();
