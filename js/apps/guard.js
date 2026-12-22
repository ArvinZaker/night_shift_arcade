// NightGuard, the arcade's very serious antivirus (an Easter egg).
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  const FILES = [
    'C:\\Windows\\pager.dll',
    'C:\\CallRoom\\cold_coffee.exe',
    'C:\\My Documents\\sign_out_final_FINAL_v3.txt',
    'C:\\Cafeteria\\open_after_midnight.sys',
    'D:\\Modules\\mandatory_training.scr',
    'C:\\Inbox\\reply_all.vbs',
    'C:\\Locker\\forgotten_banana.bin',
    'D:\\Naps\\scheduled_nap.tmp'
  ];
  const THREATS = [
    ['Win32/Pager.AtThreeAM', 'Cannot be removed. It always comes back.'],
    ['Trojan.Cafeteria.Closed', 'Quarantined with a vending machine.'],
    ['Adware/Mandatory.Module', 'Snoozed until next July.'],
    ['Worm.Reply.All', 'Deleted. Everyone has been told. Sorry.']
  ];
  const GOOD = [
    'One cup of tea, still warm.',
    'A patient who said thank you.',
    'A nurse who saved you the last cookie.',
    'A blanket, straight from the warmer.',
    'A text from home: \u201cproud of you\u201d.',
    'A senior who said \u201cgood question\u201d and meant it.',
    'Ten quiet minutes, unclaimed.',
    'A pen that still works.'
  ];
  const SECONDS = 4;

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  function view(box, env) {
    const status = el('div', { className: 'guard-status' },
      A.icon('shield', 48),
      el('div', {}, el('strong', { textContent: 'Maximum protection' }), el('span', { textContent: 'Virus database: 02:00 AM edition' })));
    const bar = el('progress', { max: SECONDS, value: 0 });
    const line = el('p', { className: 'guard-line', textContent: 'Last scan: before rounds.' });
    const found = el('ul', { className: 'guard-found' });
    const scan = el('button', { type: 'button', className: 'btn primary', textContent: 'Scan computer' });
    const kind = el('ul', { className: 'guard-found guard-good' });
    const cheer = el('p', { className: 'guard-line guard-cheer', textContent: 'All done. Have a great night!', hidden: true });
    box.append(el('div', { className: 'guard' }, status, scan, bar, line, found, kind, cheer));

    let elapsed = null;

    scan.addEventListener('click', () => {
      elapsed = 0;
      found.replaceChildren();
      kind.replaceChildren();
      cheer.hidden = true;
      scan.disabled = true;
    });

    return {
      pause() {},
      // The scan only moves while this window is in front.
      update(dt) {
        if (elapsed === null) return;
        elapsed += dt;
        bar.value = Math.min(SECONDS, elapsed);
        line.textContent = `Scanning ${FILES[Math.floor(elapsed * 5) % FILES.length]}`;
        if (elapsed < SECONDS) return;
        elapsed = null;
        scan.disabled = false;
        cheer.hidden = false;
        line.textContent = `Scan finished. ${THREATS.length} threats found.`;
        found.replaceChildren(...THREATS.map(([name, action]) => el('li', {}, el('strong', { textContent: name }), ` ${action}`)));
        const picks = [...GOOD].sort(() => Math.random() - 0.5).slice(0, 3);
        kind.replaceChildren(el('li', { className: 'guard-title', textContent: 'Also found, and kept safe:' }),
          ...picks.map(text => el('li', { textContent: text })));
        A.sfx('error');
      }
    };
  }

  A.apps.guard = { id: 'guard', title: 'NightGuard Antivirus', icon: 'shield', app: true, view };
})(window);
