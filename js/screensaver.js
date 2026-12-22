// Bubble screen saver: after a quiet spell, soap bubbles drift over the desktop.
// Any key, click, touch or mouse move clears them.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];
  let timer = 0;
  let show = null;

  const wait = () => Number(A.settings.get().saver);

  function arm() {
    root.clearTimeout(timer);
    if (wait() > 0) timer = root.setTimeout(start, wait() * 1000);
  }

  function bubble(ctx, b) {
    const { x, y, r, hue } = b;
    const skin = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    skin.addColorStop(0, 'rgba(255,255,255,0.02)');
    skin.addColorStop(0.78, `hsla(${hue}, 90%, 75%, 0.2)`);
    skin.addColorStop(0.93, `hsla(${hue + 90}, 95%, 72%, 0.45)`);
    skin.addColorStop(1, 'rgba(255,255,255,0.75)');
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.36, y - r * 0.46, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.82, 0.35, 1.25);
    ctx.stroke();
  }

  // Moves every bubble and bounces them off the edges and each other.
  function step(list, w, h, dt) {
    for (const b of list) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.hue += dt * 14;
      if (b.x < b.r) b.vx = Math.abs(b.vx);
      if (b.x > w - b.r) b.vx = -Math.abs(b.vx);
      // New bubbles rise from below before the floor holds them.
      if (b.y < b.r) b.vy = Math.abs(b.vy);
      if (b.y > h - b.r && b.inside) b.vy = -Math.abs(b.vy);
      if (b.y < h - b.r) b.inside = true;
    }
    for (let i = 0; i < list.length; i++) {
      for (let k = i + 1; k < list.length; k++) {
        const a = list[i];
        const b = list[k];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (!d || d >= a.r + b.r || !a.inside || !b.inside) continue;
        const push = ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) / (d * d);
        if (push <= 0) continue;
        a.vx -= push * dx;
        a.vy -= push * dy;
        b.vx += push * dx;
        b.vy += push * dy;
      }
    }
  }

  function start() {
    if (show || document.hidden) return arm();
    const canvas = document.createElement('canvas');
    canvas.className = 'saver';
    canvas.setAttribute('aria-label', 'Screen saver');
    document.body.append(canvas);
    const w = canvas.width = root.innerWidth;
    const h = canvas.height = root.innerHeight;
    const count = Math.max(8, Math.min(22, Math.round((w * h) / 60000)));
    const list = Array.from({ length: count }, (_, i) => {
      const r = 26 + Math.random() * Math.min(60, w / 12);
      return { r, x: r + Math.random() * (w - 2 * r), y: h + r + i * 60, vx: (Math.random() - 0.5) * 130, vy: -50 - Math.random() * 60, hue: Math.random() * 360, inside: false };
    });
    const ctx = canvas.getContext('2d');
    let last = 0;
    show = { canvas, since: Date.now() };
    const frame = now => {
      if (!show) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      step(list, w, h, dt);
      ctx.clearRect(0, 0, w, h);
      list.forEach(b => bubble(ctx, b));
      root.requestAnimationFrame(frame);
    };
    root.requestAnimationFrame(frame);
    // The game in front waits while the bubbles are up.
    A.pauseFront();
  }

  function stop(e) {
    // The click that asked for a preview must not end it.
    if (show && Date.now() - show.since < 600) return;
    if (show) {
      show.canvas.remove();
      show = null;
      // The waking press does nothing else.
      if (e && e.type !== 'pointermove' && e.cancelable) e.preventDefault();
      if (e) e.stopPropagation();
    }
    arm();
  }

  EVENTS.forEach(name => root.addEventListener(name, stop, { capture: true, passive: false }));
  A.screensaver = { start, arm };
  arm();
})(window);
