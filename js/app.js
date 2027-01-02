// The desktop: icons, one window per game or app, the taskbar and the main
// loop. Only the window in front runs; the others pause and keep their state.
(() => {
  'use strict';

  const A = window.Arcade;
  const SCORES = 'night_shift_arcade_v2';
  const GAMES = ['pagers', 'ecg', 'simulator', 'dash', 'defense', 'minesweeper', 'consult', 'parking'];
  const ORDER = ['computer', 'notepad', 'browser', ...GAMES, 'control', 'bin'];
  const FOLDERS = ['My Documents', 'My Pictures', 'Call Room'];
  const WIFI = 'eduroam';
  const find = id => A.games[id] || A.apps[id];
  // Phones and short screens: windows fill the screen and cannot be moved.
  const compact = () => Boolean(window.matchMedia && window.matchMedia('(max-width: 699px), (max-height: 520px)').matches);
  const BEST_LABEL = { pagers: 'Best', ecg: 'Best', reader: 'Best', dash: 'Best', defense: 'Best wave', minesweeper: 'Wins', parking: 'Most shifts' };

  const $ = selector => document.querySelector(selector);
  const desktop = $('#desktop');
  const tabs = $('#tabs');
  const startButton = $('#start');
  const startMenu = $('#start-menu');
  const windows = new Map();
  let active = null;
  let layer = 1;
  let scores = {};

  try { scores = JSON.parse(localStorage.getItem(SCORES)) || {}; } catch {}
  // Minesweeper wins were stored under "mines".
  scores.minesweeper = scores.minesweeper || scores.mines || 0;

  function save() {
    try { localStorage.setItem(SCORES, JSON.stringify(scores)); } catch {}
  }

  function record(id, value) {
    if (value > (scores[id] || 0)) {
      scores[id] = value;
      save();
    }
  }

  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function launcher(game, className, size) {
    const button = element('button', className);
    button.type = 'button';
    button.append(A.icon(game.icon, size), element('span', '', game.title));
    button.addEventListener('click', () => open(game.id));
    return button;
  }

  // ---- Windows ----

  function build(game, page) {
    const el = element('section', `window window-${game.id}${game.app ? ' window-app' : ''}`);
    el.setAttribute('aria-label', game.title);
    el.innerHTML = `
      <header class="titlebar">
        <h2></h2>
        <button type="button" class="tb tb-info" title="How to play" aria-label="How to play">i</button>
        <button type="button" class="tb tb-restart" title="Restart" aria-label="Restart">↻</button>
        <button type="button" class="tb tb-min" title="Minimize" aria-label="Minimize">_</button>
        <button type="button" class="tb tb-max" title="Maximize" aria-label="Maximize" aria-pressed="false">□</button>
        <button type="button" class="tb tb-close" title="Close" aria-label="Close">×</button>
      </header>
      <div class="status"><span class="hud"></span><span class="best"></span></div>
      <div class="body"></div>
      <div class="actions" hidden>
        <div class="row groups"></div>
        <div class="row shop"></div>
        <div class="row inspect"><p aria-live="polite"></p><span></span></div>
        <div class="row controls"></div>
        <label class="row dial" hidden><span></span><input type="range" min="0" step="1"><output></output></label>
      </div>
      <div class="grip" title="Drag to resize" aria-hidden="true"></div>
      <div class="edge edge-right" aria-hidden="true"></div>
      <div class="edge edge-bottom" aria-hidden="true"></div>`;
    el.querySelector('h2').append(A.icon(game.icon, 18), game.title);
    // Apps have no score, restart button or hint line.
    if (game.app) el.querySelectorAll('.status, .tb-restart, .tb-info').forEach(part => { part.hidden = true; });

    const view = {
      game, el, tab: element('button', 'task'),
      hud: el.querySelector('.hud'),
      best: el.querySelector('.best'),
      actions: el.querySelector('.actions'),
      body: el.querySelector('.body'),
      shown: ''
    };
    view.tab.type = 'button';
    view.tab.append(A.icon(game.icon, 16), element('span', '', game.title));
    view.tab.addEventListener('click', () => (active === view ? minimize(view) : open(game.id)));
    tabs.append(view.tab);

    if (game.view) {
      view.play = game.view(view.body, {
        page,
        settings: A.settings,
        resetScores,
        open,
        win: () => { scores[game.id] = (scores[game.id] || 0) + 1; save(); }
      });
    } else {
      canvasView(view);
    }

    el.querySelector('.tb-restart').addEventListener('click', () => {
      view.play.restart();
      focus(view);
      if (view.canvas) view.canvas.focus({ preventScroll: true });
    });
    el.querySelector('.tb-info').addEventListener('click', () => guide(view));
    el.querySelector('.tb-min').addEventListener('click', () => minimize(view));
    el.querySelector('.tb-max').addEventListener('click', () => maximize(view));
    el.querySelector('.titlebar').addEventListener('dblclick', e => {
      if (!e.target.closest('button') && !compact()) maximize(view);
    });
    for (const handle of el.querySelectorAll('.grip, .edge')) resizer(view, handle);
    el.querySelector('.tb-close').addEventListener('click', () => close(view));
    el.addEventListener('pointerdown', e => {
      if (!e.target.closest('.tb-min, .tb-close')) focus(view);
    });
    drag(view, el.querySelector('.titlebar'));
    desktop.append(el);
    // Start each new window a little lower and to the right of the last one.
    el.style.setProperty('--step', windows.size % 5);
    windows.set(game.id, view);
    return view;
  }

  // The game waits while its guide is open.
  function guide(view) {
    focus(view);
    view.play.pause();
    A.guide.open(view.el, view.game.id, () => {
      if (view.canvas && view.game.autoStart) view.play.resume();
      if (view.canvas) view.canvas.focus({ preventScroll: true });
    });
  }

  function canvasView(view) {
    const canvas = element('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', `${view.game.title} screen`);
    view.canvas = canvas;
    view.body.append(canvas);
    view.ctx = canvas.getContext('2d');
    view.play = A.session(view.game, value => record(view.game.id, value));

    const point = e => {
      const box = canvas.getBoundingClientRect();
      let u = (e.clientX - box.left) / box.width;
      let v = (e.clientY - box.top) / box.height;
      // On the curved tube, find where this spot is in the flat picture.
      if (view.tube) [u, v] = A.crt.warp(u, v, A.settings.get().crtStrength);
      const x = u * A.W;
      const y = v * A.H;
      return { x, y, inside: x >= 0 && x <= A.W && y >= 0 && y <= A.H };
    };
    view.point = point;
    // In games with something to select, right click lets go of it.
    canvas.addEventListener('contextmenu', e => {
      if (!view.game.buttons || !view.game.grab) return;
      e.preventDefault();
      view.play.key('Escape');
    });
    canvas.addEventListener('pointerdown', e => {
      canvas.focus({ preventScroll: true });
      // A click that only brings the window forward does not also play.
      if (active !== view || e.button > 0) return;
      const p = point(e);
      if (view.play.grab(p.x, p.y)) dragPiece(view, e, p);
      else view.play.tap(p.x, p.y);
    });
    canvas.addEventListener('pointermove', e => {
      const p = point(e);
      view.play.hover(p.x, p.y);
    });
    canvas.addEventListener('pointerleave', () => view.play.hover(null, null));
  }

  // Buttons a game asks for, such as the tool shop. Rebuilt only on change.
  function actions(view) {
    if (!view.game.buttons) return;
    const list = view.game.buttons(view.play.state);
    const shape = list.map(b => `${b.id}:${b.label}:${b.price}`).join('|');
    if (shape !== view.shown) {
      view.shown = shape;
      view.actions.hidden = false;
      view.buttons = list.map(spec => actionButton(view, spec));
      const row = name => view.buttons.filter((_, i) => (list[i].row || 'controls') === name);
      view.actions.querySelector('.groups').replaceChildren(...row('groups'));
      view.actions.querySelector('.shop').replaceChildren(...row('shop'));
      view.actions.querySelector('.inspect span').replaceChildren(...row('info'));
      view.actions.querySelector('.controls').replaceChildren(...row('controls'));
    }
    const text = view.game.info ? view.game.info(view.play.state) : '';
    const info = view.actions.querySelector('.inspect p');
    if (info.textContent !== text) info.textContent = text;
    slider(view);
    list.forEach((spec, i) => {
      const button = view.buttons[i];
      button.classList.toggle('is-off', Boolean(spec.disabled));
      button.setAttribute('aria-disabled', String(Boolean(spec.disabled)));
      if (spec.pressed !== undefined) button.setAttribute('aria-pressed', String(spec.pressed));
    });
  }

  // A game's slider, such as a conduction ratio or a potassium level.
  function slider(view) {
    if (!view.game.slider) return;
    const spec = view.game.slider(view.play.state);
    const row = view.actions.querySelector('.dial');
    row.hidden = !spec;
    if (!spec) return;
    const input = row.querySelector('input');
    if (!input.oninput) {
      input.oninput = () => view.play.slide(Number(input.value));
    }
    const shape = `${spec.label}|${spec.names.join()}|${spec.at}`;
    if (row.dataset.shape === shape) return;
    row.dataset.shape = shape;
    row.querySelector('span').textContent = spec.label;
    row.querySelector('output').textContent = spec.names[spec.at];
    input.max = spec.names.length - 1;
    input.value = spec.at;
  }

  function actionButton(view, spec) {
    const button = element('button', `btn${spec.primary ? ' primary' : ''}${spec.drag ? ' draggable' : ''}${spec.row === 'shop' ? ' tool' : ''}`);
    button.type = 'button';
    if (spec.title) button.title = spec.title;
    if (spec.icon) button.append(A.icon(spec.icon, 32));
    button.append(element('span', '', spec.label));
    if (spec.keys) button.append(element('small', 'keys', spec.keys));
    if (spec.price !== undefined) {
      const price = element('span', 'price');
      price.append(A.icon('coin', 13), String(spec.price));
      button.append(price);
    }
    if (spec.area) {
      button.style.gridArea = spec.area;
      button.dataset.area = spec.area;
    }
    // A pedal works for as long as it is held down.
    if (spec.hold) {
      button.addEventListener('pointerdown', () => view.play.button(spec.id));
      for (const end of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(end, () => view.play.lift(spec.id));
      button.addEventListener('contextmenu', e => e.preventDefault());
      return button;
    }
    button.addEventListener('click', e => {
      // Timed buttons already fired on the way down. Keyboard clicks have no detail.
      if (!spec.instant || !e.detail) view.play.button(spec.id);
      // After a mouse or touch press, give the keys back to the game.
      if (e.detail) view.canvas.focus({ preventScroll: true });
    });
    if (spec.instant) {
      button.addEventListener('pointerdown', e => {
        if (!e.button) view.play.button(spec.id);
      });
    }
    if (spec.drag) button.addEventListener('pointerdown', e => dragTool(view, spec.id, e));
    return button;
  }

  // Drag a tool from its button onto the playing field.
  // A short press is left to the click handler.
  function dragTool(view, id, from) {
    let moved = false;
    const move = e => {
      if (!moved && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < 8) return;
      if (!moved) view.play.button(`drag:${id}`);
      moved = true;
      const p = view.point(e);
      view.play.hover(p.inside ? p.x : null, p.inside ? p.y : null);
    };
    const end = e => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      const p = view.point(e);
      if (moved && p.inside && e.type === 'pointerup') view.play.tap(p.x, p.y);
      else view.play.hover(null, null);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  }

  // Follows the pointer until it is let go.
  function track(move, done) {
    const end = e => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      if (done) done(e);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  }

  // Something on the playing field is being dragged. Without movement it is a tap.
  function dragPiece(view, from, start) {
    let moved = false;
    track(e => {
      if (!moved && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < 8) return;
      moved = true;
      const p = view.point(e);
      view.play.carry(p.x, p.y);
    }, e => {
      const p = view.point(e);
      const dropped = moved && e.type === 'pointerup' && p.inside;
      view.play.release(dropped ? p.x : null, dropped ? p.y : null);
      if (!moved && e.type === 'pointerup') view.play.tap(start.x, start.y);
    });
  }

  function drag(view, handle) {
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || compact() || view.max) return;
      const box = view.el.getBoundingClientRect();
      const dx = e.clientX - box.left;
      const dy = e.clientY - box.top;
      track(m => {
        view.el.style.left = `${Math.max(0, Math.min(window.innerWidth - 80, m.clientX - dx))}px`;
        view.el.style.top = `${Math.max(0, Math.min(window.innerHeight - 80, m.clientY - dy))}px`;
      });
    });
  }

  // The space windows may use: above the taskbar, inside the monitor frame.
  function room() {
    const bar = $('.taskbar').getBoundingClientRect();
    return { left: bar.left, top: bar.left, width: bar.width, height: bar.top - bar.left };
  }

  const SIDE = 260; // button column when a window is wide

  // Games keep their 4:3 screen, so only the width is chosen; apps take both.
  // A game with buttons moves them beside the screen to let it grow further.
  function resize(view, width, height) {
    const space = room();
    let widest = space.width - 12;
    view.el.classList.remove('is-wide');
    if (view.canvas) {
      const around = view.el.scrollHeight - view.body.offsetHeight;
      widest = Math.min(widest, ((space.height - around - 12) * 4) / 3);
      if (!view.actions.hidden && width > widest) {
        const bars = view.el.querySelector('.titlebar').offsetHeight + view.el.querySelector('.status').offsetHeight + 48;
        const beside = Math.min(space.width - SIDE - 12, ((space.height - bars) * 4) / 3);
        if (beside > widest) {
          widest = beside;
          view.el.classList.add('is-wide');
        }
      }
    }
    const screen = Math.round(Math.max(280, Math.min(widest, width)));
    view.el.style.setProperty('--screen', `${screen}px`);
    const grid = view.body.querySelector('.mines-grid');
    if (grid) {
      const cols = Number(grid.style.getPropertyValue('--cols')) || 9;
      view.el.style.setProperty('--cell-size', `${Math.floor(Math.min((screen - 40) / cols, (space.height - 260) / cols))}px`);
    }
    if (!view.canvas && height) {
      view.el.style.setProperty('--app-height', `${Math.round(Math.max(200, Math.min(space.height - 44, height)))}px`);
    }
    if (view !== active) render(view);
  }

  function resizer(view, handle) {
    handle.addEventListener('pointerdown', e => {
      if (compact() || view.max) return;
      e.preventDefault();
      const box = view.el.getBoundingClientRect();
      const width = view.body.offsetWidth;
      const height = view.body.offsetHeight;
      const sideways = !handle.classList.contains('edge-bottom');
      const downward = !handle.classList.contains('edge-right');
      view.el.style.left = `${box.left}px`;
      view.el.style.top = `${box.top}px`;
      track(m => {
        const dx = sideways ? m.clientX - e.clientX : 0;
        const dy = downward ? m.clientY - e.clientY : 0;
        // A game grows with whichever way the pointer moved most.
        const grow = Math.abs(dx) > Math.abs((dy * 4) / 3) ? dx : (dy * 4) / 3;
        resize(view, width + (view.canvas ? grow : dx), height + dy);
        // Keep the whole window on screen.
        const space = room();
        const now = view.el.getBoundingClientRect();
        view.el.style.left = `${Math.max(0, Math.min(box.left, space.left + space.width - now.width))}px`;
        view.el.style.top = `${Math.max(0, Math.min(box.top, space.top + space.height - now.height))}px`;
      });
    });
  }

  function fill(view) {
    const space = room();
    view.el.style.top = `${space.top}px`;
    resize(view, space.width, space.height);
    view.el.style.left = `${space.left + Math.max(0, (space.width - view.el.offsetWidth) / 2)}px`;
  }

  function maximize(view) {
    const button = view.el.querySelector('.tb-max');
    if (view.max !== undefined && view.max !== false) {
      view.el.style.cssText = view.max;
      view.el.classList.toggle('is-wide', view.wasWide);
      view.max = false;
    } else {
      view.max = view.el.style.cssText;
      view.wasWide = view.el.classList.contains('is-wide');
      fill(view);
    }
    focus(view);
    view.el.style.zIndex = ++layer;
    button.setAttribute('aria-pressed', String(view.max !== false));
  }

  window.addEventListener('resize', () => {
    for (const view of windows.values()) if (view.max !== undefined && view.max !== false) fill(view);
  });

  function focus(view) {
    if (active === view) return;
    if (active) {
      active.play.pause();
      render(active);
    }
    active = view;
    if (view) view.el.style.zIndex = ++layer;
    for (const other of windows.values()) {
      other.el.classList.toggle('is-active', other === view);
      other.tab.classList.toggle('is-active', other === view);
    }
  }

  function open(id, page) {
    closePopups();
    let view = windows.get(id);
    const fresh = !view;
    if (!view) {
      view = build(find(id), page);
      A.sfx('open');
    } else if (page && view.play.show) {
      view.play.show(page);
    }
    view.el.hidden = false;
    focus(view);
    render(view);
    if (fresh) widen(view);
    if (view.canvas) view.canvas.focus({ preventScroll: true });
    if (A.guide.isNew(id)) guide(view);
    window.scrollTo(0, 0);
  }

  // On a short screen a tall game puts its buttons beside the picture, so
  // nothing is cut off.
  function widen(view) {
    if (!view.canvas || compact()) return;
    const el = view.el;
    if (el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2) return;
    resize(view, 720);
    el.style.left = `${Math.max(0, (window.innerWidth - el.offsetWidth) / 2)}px`;
  }

  A.pauseFront = () => { if (active) active.play.pause(); };

  function frontmost() {
    return [...windows.values()]
      .filter(v => !v.el.hidden)
      .sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0] || null;
  }

  function minimize(view) {
    view.play.pause();
    view.el.hidden = true;
    view.tab.classList.remove('is-active');
    if (active === view) {
      active = null;
      focus(frontmost());
    }
  }

  // Closing ends that game; the best score is already saved.
  function close(view) {
    minimize(view);
    if (view.play.destroy) view.play.destroy();
    if (view.tube) removeTube(view);
    A.sfx('close');
    view.el.remove();
    view.tab.remove();
    windows.delete(view.game.id);
  }

  // Puts the CRT shader over a game while the setting is on. The flat canvas
  // stays underneath, invisible, and still receives taps.
  function tube(view) {
    const { crtStrength } = A.settings.get();
    // Only needed when the whole desktop cannot go through the shader.
    const crt = A.settings.get().crt && !A.glass.on();
    if (crt && !view.tube && !view.noTube) {
      view.tube = A.crt.screen();
      if (view.tube) {
        view.body.append(view.tube.canvas);
        view.body.classList.add('has-tube');
      }
    } else if (!crt && view.tube) {
      removeTube(view);
    }
    if (view.tube) view.tube.draw(view.canvas, crtStrength);
  }

  function removeTube(view) {
    view.tube.destroy();
    view.tube = null;
    view.body.classList.remove('has-tube');
  }

  // ---- Main loop ----

  function render(view) {
    if (view.game.app) return;
    if (view.canvas) {
      // Draw at the real pixel size so it stays sharp.
      const wanted = Math.max(1, Math.min(3, Math.ceil((view.canvas.clientWidth * window.devicePixelRatio) / A.W)));
      if (view.canvas.width !== A.W * wanted) {
        view.canvas.width = A.W * wanted;
        view.canvas.height = A.H * wanted;
      }
      view.ctx.setTransform(wanted, 0, 0, wanted, 0, 0);
      view.play.draw(view.ctx);
      tube(view);
      actions(view);
    }
    const state = view.play.state;
    const hud = view.canvas ? view.game.hud(state) : view.play.hud();
    const current = view.canvas ? view.game.score(state) : 0;
    const label = BEST_LABEL[view.game.id];
    const best = label ? `${label} ${Math.max(current, scores[view.game.id] || 0)}` : '';
    if (view.hud.textContent !== hud) view.hud.textContent = hud;
    if (view.best.textContent !== best) view.best.textContent = best;
  }

  A.glass.live = () => (active && active.canvas) || null;

  let last = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (active) {
      active.play.update(dt);
      render(active);
    }
    const playing = Boolean(active && !active.game.app && (!active.canvas || active.play.phase === 'playing'));
    A.shift.step(dt, playing && !document.querySelector('.saver'));
    requestAnimationFrame(loop);
  }

  // ---- Keyboard ----

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePopups();
    if (!active || !active.canvas || e.ctrlKey || e.metaKey || e.altKey) return;
    // Keys do not reach a game behind its guide.
    if (active.el.querySelector('.guide')) return;
    // Arrow keys belong to a focused slider.
    if (e.target.closest('input')) return;
    // Let focused buttons keep their own space and enter keys.
    if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const used = [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key);
    if (used) e.preventDefault();
    // Holding a key down counts once.
    if (!e.repeat) active.play.key(key);
  });

  window.addEventListener('keyup', e => {
    if (active && active.canvas) active.play.lift(e.key);
  });
  window.addEventListener('blur', () => {
    if (active && active.canvas) active.play.lift('all');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) active.play.pause();
  });

  // ---- Start menu and tray ----

  const volume = $('#volume');
  const speaker = $('#sound');
  const level = $('#volume-level');
  const mute = $('#volume-mute');

  function closePopups() {
    startMenu.hidden = true;
    startButton.setAttribute('aria-expanded', 'false');
    volume.hidden = true;
    speaker.setAttribute('aria-expanded', 'false');
    wifiPanel.hidden = true;
    wifiButton.setAttribute('aria-expanded', 'false');
  }

  // Wi-Fi: a list of networks. It only shows status. No password is asked for here.
  const wifiButton = $('#wifi');
  const wifiPanel = $('#wifi-panel');
  wifiButton.append(A.icon('wifi', 18));
  wifiButton.addEventListener('click', () => {
    const show = wifiPanel.hidden;
    closePopups();
    wifiPanel.hidden = !show;
    wifiButton.setAttribute('aria-expanded', String(show));
  });
  $('#wifi-eduroam').textContent = WIFI;
  $('#wifi-help').addEventListener('click', () => root.open('https://www.eduroam.org/', '_blank', 'noopener'));
  $('#wifi-browser').addEventListener('click', () => open('browser'));

  function toggle(popup, opener) {
    const show = popup.hidden;
    closePopups();
    popup.hidden = !show;
    opener.setAttribute('aria-expanded', String(show));
  }

  startButton.addEventListener('click', () => toggle(startMenu, startButton));
  speaker.addEventListener('click', () => toggle(volume, speaker));
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#start-menu, #start, #volume, #sound, #wifi, #wifi-panel')) closePopups();
  });

  function showSound() {
    const now = window.ArcadeSound.get();
    speaker.replaceChildren(A.icon(now.muted || !now.volume ? 'soundOff' : 'soundOn', 18));
    level.value = now.volume;
    mute.checked = now.muted;
  }
  level.addEventListener('change', () => {
    window.ArcadeSound.set({ volume: Number(level.value) });
    A.sfx('good');
  });
  mute.addEventListener('change', () => window.ArcadeSound.set({ muted: mute.checked }));
  window.addEventListener('arcade-sound', showSound);
  $('#volume-more').addEventListener('click', () => open('control', 'sounds'));

  function resetScores() {
    scores = {};
    save();
    for (const view of windows.values()) if (view.play.restart) view.play.restart();
  }

  const clock = $('#clock');
  // The tray shows the shift's time while one is under way.
  A.showClock = () => {
    clock.textContent = A.shift.label() || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  function tick() {
    A.showClock();
    setTimeout(tick, 15000);
  }

  function folder(name) {
    const button = element('button', 'shortcut');
    button.type = 'button';
    button.append(A.icon('folder', 48), element('span', '', name));
    button.addEventListener('click', () => open('computer', name));
    return button;
  }

  for (const id of ORDER) {
    const item = find(id);
    const icon = launcher(item, GAMES.includes(id) ? 'shortcut is-link' : 'shortcut', 48);
    $('#icons').append(icon);
    // The folders sit right after My Computer.
    if (id === 'computer') $('#icons').append(...FOLDERS.map(folder));
    $('#start-games').append(launcher(item, 'start-item', 24));
  }

  // The antivirus in the tray, with one reassuring balloon per visit.
  const guard = $('#guard');
  const balloon = $('#balloon');
  guard.append(A.icon('shield', 18));
  guard.addEventListener('click', () => {
    balloon.hidden = true;
    open('guard');
  });
  balloon.addEventListener('click', () => {
    balloon.hidden = true;
  });
  setTimeout(() => {
    balloon.hidden = false;
    setTimeout(() => { balloon.hidden = true; }, 8000);
  }, 25000);

  A.open = open;
  // Opens a game on a fresh round, even if its window was already there.
  A.play = id => {
    open(id);
    windows.get(id).play.restart();
  };
  A.settings.apply();
  showSound();
  tick();
  // Browsers only allow sound after the first press.
  document.addEventListener('pointerdown', () => A.sfx('startup'), { once: true });
  // A link such as index.html#defense opens that game directly.
  const wanted = location.hash.slice(1);
  if (find(wanted)) open(wanted);
  requestAnimationFrame(loop);
})();
