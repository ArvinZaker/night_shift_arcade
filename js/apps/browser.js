// Browser: opens the hospital website in a new tab. Sites like this one often
// refuse to show inside another page, so the browser opens them in their own tab.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  // The hospital website address goes here, for example 'https://www.example-hospital.ca/'.
  // Left empty until it is given, so the browser never opens a made-up site.
  const HOME = '';

  function view(box) {
    const bar = document.createElement('div');
    bar.className = 'row browser-bar';
    const address = document.createElement('input');
    address.type = 'url';
    address.readOnly = true;
    address.value = HOME || 'No website set yet';
    address.setAttribute('aria-label', 'Address');
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'btn primary';
    go.textContent = 'Open';
    go.disabled = !HOME;
    go.addEventListener('click', () => root.open(HOME, '_blank', 'noopener'));
    bar.append(address, go);

    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = HOME
      ? 'Opens in a new browser tab.'
      : 'The hospital website will appear here once its address is added.';

    const pad = document.createElement('div');
    pad.className = 'browser';
    pad.append(bar, note);
    box.append(pad);
    return { pause() {}, update() {} };
  }

  A.apps.browser = { id: 'browser', title: 'Browser', icon: 'browser', app: true, view };
})(window);
