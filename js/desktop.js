// Desktop habits: drag a box to select icons, and our own right-click menu.
(() => {
  'use strict';

  const A = window.Arcade;
  const desktop = document.querySelector('#desktop');
  const icons = () => [...document.querySelectorAll('#icons .shortcut')];
  const select = test => icons().forEach(icon => icon.classList.toggle('is-selected', test(icon)));
  const background = target => !target.closest('.shortcut, .window, .taskbar, .start-menu, .volume, .wifi-panel, .balloon, .menu');

  // ---- Selection box ----

  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.pointerType === 'touch' || !background(e.target)) return;
    e.preventDefault();
    const box = document.createElement('div');
    box.className = 'marquee';
    desktop.append(box);
    select(() => false);
    const move = m => {
      const left = Math.min(e.clientX, m.clientX);
      const top = Math.min(e.clientY, m.clientY);
      const right = Math.max(e.clientX, m.clientX);
      const bottom = Math.max(e.clientY, m.clientY);
      Object.assign(box.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      select(icon => {
        const at = icon.getBoundingClientRect();
        return at.left < right && at.right > left && at.top < bottom && at.bottom > top;
      });
    };
    const end = () => {
      box.remove();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  });

  // ---- Right-click menu ----

  let menu = null;
  const close = () => {
    if (menu) menu.remove();
    menu = null;
  };

  function show(x, y, items) {
    close();
    menu = document.createElement('div');
    menu.className = 'menu';
    menu.setAttribute('role', 'menu');
    for (const [label, act] of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'start-item';
      button.setAttribute('role', 'menuitem');
      button.textContent = label;
      button.addEventListener('click', () => {
        close();
        act();
      });
      menu.append(button);
    }
    document.body.append(menu);
    menu.style.left = `${Math.min(x, window.innerWidth - menu.offsetWidth - 4)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - menu.offsetHeight - 4)}px`;
    menu.firstChild.focus({ preventScroll: true });
  }

  function itemsFor(target) {
    const pane = target.closest('.window');
    if (pane) {
      const press = name => () => pane.querySelector(name).click();
      const restart = pane.querySelector('.tb-restart');
      return [
        ...(restart.hidden ? [] : [['Restart', press('.tb-restart')]]),
        [pane.querySelector('.tb-max').getAttribute('aria-pressed') === 'true' ? 'Restore' : 'Maximize', press('.tb-max')],
        ['Minimize', press('.tb-min')],
        ['Close', press('.tb-close')]
      ];
    }
    const icon = target.closest('.shortcut');
    if (icon) {
      if (!icon.classList.contains('is-selected')) select(other => other === icon);
      const chosen = icons().filter(other => other.classList.contains('is-selected'));
      return [['Open', () => chosen.forEach(other => other.click())]];
    }
    return [
      ['New note', () => A.open('notepad', 'new')],
      ['Open My Computer', () => A.open('computer')],
      ['Display settings', () => A.open('control', 'display')],
      ['Sound settings', () => A.open('control', 'sounds')]
    ];
  }

  document.addEventListener('contextmenu', e => {
    // Games that use the right button have already handled it.
    if (e.defaultPrevented) return;
    // Text boxes keep the browser's menu, for copy and paste.
    if (e.target.closest('textarea, input')) return;
    e.preventDefault();
    if (background(e.target)) select(() => false);
    if (!e.target.closest('.menu')) show(e.clientX, e.clientY, itemsFor(e.target));
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.menu')) close();
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
  window.addEventListener('blur', close);
})();
