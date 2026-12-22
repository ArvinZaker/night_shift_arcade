// The Recycle Bin: things nobody on nights ever got to.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  const FILES = [
    ['sleep_schedule.xls', 'textfile', 'Column A: bedtime. Column B: what really happened. Column B is much longer.'],
    ['meal_prep_plan.doc', 'textfile', 'Monday: quinoa bowl. Tuesday: quinoa bowl. Wednesday to Sunday: crackers from the ward kitchen.'],
    ['inbox_zero.txt', 'textfile', 'Day 1: 4 unread. Day 2: 212 unread. This file was not opened again.'],
    ['gym_membership.pdf', 'textfile', 'Visits this year: 1. It was to use the shower.'],
    ['one_quiet_night.tmp', 'textfile', 'Do not say the word. You know the word.'],
    ['note_to_self.txt', 'textfile', 'You are doing better than you think. Eat something.']
  ];

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  function view(box) {
    const list = el('div', { className: 'files' });
    const reading = el('p', { className: 'bin-text', textContent: 'Pick a file to read it.' });
    const empty = el('button', { type: 'button', className: 'btn', textContent: 'Empty Recycle Bin' });
    box.append(el('div', { className: 'bin' }, empty, list, reading));

    function fill() {
      list.replaceChildren(...FILES.map(([name, icon, text]) => {
        const file = el('button', { type: 'button', className: 'file' }, A.icon(icon, 36), el('span', { textContent: name }));
        file.addEventListener('click', () => { reading.textContent = text; });
        return file;
      }));
    }

    empty.addEventListener('click', () => {
      list.replaceChildren();
      reading.textContent = 'Emptied. A clean slate.';
      empty.disabled = true;
      // They always come back.
      root.setTimeout(() => {
        fill();
        empty.disabled = false;
        reading.textContent = 'They came back. Some things do.';
      }, 2500);
    });

    fill();
    return { pause() {}, update() {} };
  }

  A.apps.bin = { id: 'bin', title: 'Recycle Bin', icon: 'trash', app: true, view };
})(window);
