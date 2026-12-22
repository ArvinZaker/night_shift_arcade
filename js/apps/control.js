// Control Panel: Display, Sounds, and About.
(function (root) {
  'use strict';

  const A = root.Arcade;
  A.apps = A.apps || {};

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const group = (title, ...children) => el('fieldset', {}, el('legend', { textContent: title }), ...children);

  function choice(label, options, value, onChange) {
    const select = el('select', {}, ...Object.entries(options).map(([key, text]) => el('option', { value: key, textContent: text })));
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));
    return el('label', { className: 'field' }, el('span', { textContent: label }), select);
  }

  function slider(label, value, onChange) {
    const input = el('input', { type: 'range', min: 0, max: 100, value });
    const shown = el('output', { textContent: `${value}%` });
    input.addEventListener('input', () => { shown.textContent = `${input.value}%`; });
    input.addEventListener('change', () => onChange(Number(input.value)));
    return el('label', { className: 'field' }, el('span', { textContent: label }), input, shown);
  }

  function check(label, value, onChange) {
    const input = el('input', { type: 'checkbox', checked: value });
    input.addEventListener('change', () => onChange(input.checked));
    return el('label', { className: 'field check' }, input, el('span', { textContent: label }));
  }

  function display(env) {
    const settings = env.settings;
    const now = settings.get();
    const picker = el('input', { type: 'file', accept: 'image/*', hidden: true });
    const note = el('p', { className: 'note' });
    const wallpaper = choice('Background', settings.WALLPAPERS, now.wallpaper, value => settings.set({ wallpaper: value }));
    const browse = el('button', { type: 'button', className: 'btn', textContent: 'Browse for a picture…' });
    browse.addEventListener('click', () => picker.click());
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      if (!file) return;
      try {
        await A.drive.start();
        const folder = (await A.drive.list('C:')).find(n => n.type === 'folder' && n.name === 'My Pictures');
        const saved = await A.drive.add({ parent: folder ? folder.id : 'C:', name: file.name, mime: file.type, data: file });
        await settings.set({ wallpaper: 'custom', picture: saved.id });
        wallpaper.querySelector('select').value = 'custom';
        note.textContent = `Saved to ${folder ? 'C:\\My Pictures' : 'C:'} and set as your background.`;
      } catch (error) {
        A.sfx('error');
        note.textContent = error.message || 'That picture could not be saved.';
      }
      picker.value = '';
    });
    const colour = el('input', { type: 'color', value: now.colour });
    colour.addEventListener('input', () => settings.set({ colour: colour.value, wallpaper: 'plain' }));
    colour.addEventListener('change', () => { wallpaper.querySelector('select').value = 'plain'; });

    return [
      group('Desktop',
        wallpaper,
        el('label', { className: 'field' }, el('span', { textContent: 'Plain colour' }), colour),
        choice('Picture position', settings.FITS, now.fit, value => settings.set({ fit: value })),
        browse, picker, note),
      group('Night shift clock',
        choice('A shift lasts', settings.SHIFTS, settings.get().shift, value => settings.set({ shift: Number(value) })),
        el('p', { className: 'note', textContent: 'The clock runs from 19:00 to 07:00 while you play.' })),
      group('Appearance',
        choice('Colour scheme', { light: 'Blue', dark: 'Night' }, now.theme, value => settings.set({ theme: value })))
    ];
  }

  function saver(env) {
    const settings = env.settings;
    const preview = el('button', { type: 'button', className: 'btn primary', textContent: 'Preview' });
    preview.addEventListener('click', () => A.screensaver.start());
    return [group('Bubbles',
      choice('Start', settings.SAVERS, settings.get().saver, value => { settings.set({ saver: Number(value) }); A.screensaver.arm(); }),
      preview)];
  }

  function sounds() {
    const sound = root.ArcadeSound;
    const now = sound.get();
    const rows = Object.entries(sound.EVENTS).map(([event, effects]) => {
      const play = el('button', { type: 'button', className: 'btn', textContent: '▶' });
      play.setAttribute('aria-label', `Play ${event}`);
      play.addEventListener('click', () => sound.play(effects[0]));
      const on = check(event, !now.off.includes(event), value => {
        const off = sound.get().off.filter(name => name !== event);
        sound.set({ off: value ? off : [...off, event] });
      });
      return el('div', { className: 'event' }, on, play);
    });
    return [
      group('Volume',
        slider('Device volume', now.volume, value => sound.set({ volume: value })),
        check('Mute', now.muted, value => sound.set({ muted: value }))),
      group('Sound scheme', choice('Scheme', sound.SCHEMES, now.scheme, value => sound.set({ scheme: value }))),
      group('Program events', ...rows)
    ];
  }

  function about(env) {
    const list = items => el('ul', {}, ...items.map(text => el('li', { textContent: text })));
    const reset = el('button', { type: 'button', className: 'btn', textContent: 'Reset high scores' });
    reset.addEventListener('click', () => {
      if (root.confirm('Erase all high scores on this device?')) env.resetScores();
    });
    return [
      group('Night Shift Arcade',
        el('img', { src: 'assets/logo.svg?v=2', alt: 'Night Shift Arcade logo', width: 96, height: 96 }),
        el('p', { textContent: 'Made by Arvin Zaker.' }),
        el('p', {}, el('a', { href: 'https://github.com/ArvinZaker/night_shift_arcade', target: '_blank', rel: 'noopener', textContent: 'Source code on GitHub' }))),
      group('Inspiration', list([
        'The Windows XP desktop',
        'Minesweeper',
        'Tower defense and browser portal games',
        'Hospital night shifts'
      ]), el('p', { className: 'note', textContent: 'Not affiliated with or endorsed by Microsoft.' })),
      group('Assets used', list([
        'JetBrains Mono font, SIL Open Font License 1.1 (assets/fonts/OFL.txt)',
        'Desktop icons from the Tango Icon Library, public domain',
        'CRT effect: crt-lottes by Timothy Lottes, public domain',
        'Pixel art and game icons drawn for this arcade',
        'Call room cat: the classic Neko sprites, from oneko.js by adryd (assets/cat-LICENSE.txt)',
        'Sounds, including the navigation click, made in your browser with the Web Audio API',
        'Wallpapers drawn for this arcade in CSS and SVG'
      ])),
      group('Your data',
        el('p', { textContent: 'Scores, settings and the C: and D: drives stay in this browser. Nothing is sent anywhere.' }),
        reset)
    ];
  }

  const PAGES = {
    display: { title: 'Display', text: 'Background and colours', icon: 'display', build: display },
    saver: { title: 'Screen saver', text: 'Bubbles after a quiet spell', icon: 'picture', build: saver },
    sounds: { title: 'Sounds', text: 'Volume and sound effects', icon: 'speaker', build: sounds },
    about: { title: 'About', text: 'Credits and your data', icon: 'info', build: about }
  };

  function view(box, env) {
    const panel = el('div', { className: 'panel' });
    box.append(panel);

    function home() {
      A.sfx('nav');
      panel.replaceChildren(el('h3', { textContent: 'Pick a category' }), el('div', { className: 'cards' }, ...Object.entries(PAGES).map(([id, page]) => {
        const b = el('button', { type: 'button', className: 'card' }, A.icon(page.icon, 48),
          el('span', {}, el('strong', { textContent: page.title }), el('small', { textContent: page.text })));
        b.addEventListener('click', () => show(id));
        return b;
      })));
    }

    function show(id) {
      if (!PAGES[id]) return home();
      A.sfx('nav');
      const back = el('button', { type: 'button', className: 'btn', textContent: 'Back' });
      back.addEventListener('click', home);
      panel.replaceChildren(el('div', { className: 'row panel-head' }, back, el('h3', { textContent: PAGES[id].title })), ...PAGES[id].build(env));
    }

    show(env.page);
    return { pause() {}, update() {}, show };
  }

  A.apps.control = { id: 'control', title: 'Control Panel', icon: 'panel', app: true, view };
})(window);
