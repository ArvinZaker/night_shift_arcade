// Browser: opens the hospital website in a new tab. Sites like this one often
// refuse to show inside another page, so the browser opens them in their own tab.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  // The hospital website address goes here, for example 'https://www.example-hospital.ca/'.
  // Left empty until it is given, so the browser never opens a made-up site.
  const HOME = '';

  const line = (tag, text, className = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  };

  // The home page until a real hospital website is given.
  function intranet(env) {
    const page = line('div', '', 'intranet');
    const notes = document.createElement('ul');
    notes.append(...[
      'Cafeteria: closed. The vending machine still believes in you.',
      'Lost and found: one left clog, three pens, nobody\u2019s stethoscope.',
      'Reminder: drink some water between coffees.'
    ].map(text => line('li', text)));
    const games = line('div', '', 'row');
    for (const id of ['pagers', 'dash', 'ecg']) {
      const go = line('button', A.games[id].title, 'btn');
      go.type = 'button';
      go.addEventListener('click', () => env.open(id));
      games.append(go);
    }
    page.append(line('h3', 'Night Shift Intranet'), notes, games);
    return page;
  }

  function view(box, env) {
    const bar = document.createElement('div');
    bar.className = 'row browser-bar';
    const address = document.createElement('input');
    address.type = 'url';
    address.readOnly = true;
    address.value = HOME || 'intranet://night-shift/home';
    address.setAttribute('aria-label', 'Address');
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'btn primary';
    go.textContent = 'Open';
    go.disabled = !HOME;
    go.addEventListener('click', () => root.open(HOME, '_blank', 'noopener'));
    bar.append(address, go);

    const pad = document.createElement('div');
    pad.className = 'browser';
    pad.append(bar, HOME ? line('p', 'Opens in a new browser tab.', 'note') : intranet(env));
    box.append(pad);
    return { pause() {}, update() {} };
  }

  A.apps.browser = { id: 'browser', title: 'Browser', icon: 'browser', app: true, view };
})(window);
