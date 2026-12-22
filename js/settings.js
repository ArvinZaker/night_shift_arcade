// Display settings: theme, wallpaper and the CRT effect.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };
  const KEY = 'night_shift_arcade_settings_2';

  const WALLPAPERS = { hills: 'Green hills', night: 'Night sky', ward: 'Ward tiles', sunset: 'Sunrise', plain: 'Plain colour', custom: 'My picture' };
  const FITS = { cover: 'Fill', contain: 'Fit', stretch: 'Stretch', center: 'Center', tile: 'Tile' };
  const DEFAULTS = { theme: 'light', wallpaper: 'hills', colour: '#3a6ea5', picture: null, fit: 'cover', crt: false, crtStrength: 50, saver: 90, shift: 300 };

  let settings = { ...DEFAULTS };
  try {
    let saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved) {
      // Keep earlier choices, except the theme: the first version defaulted to dark.
      saved = JSON.parse(localStorage.getItem('night_shift_arcade_settings')) || {};
      delete saved.theme;
    }
    Object.assign(settings, saved);
  } catch {}
  settings.crt = false; // The CRT effect is shelved.

  let pictureUrl = null;
  let pictureId = null;

  async function picture() {
    if (pictureId === settings.picture) return pictureUrl;
    if (pictureUrl) root.URL.revokeObjectURL(pictureUrl);
    pictureUrl = null;
    pictureId = settings.picture;
    const node = pictureId ? await A.drive.get(pictureId).catch(() => null) : null;
    if (node && node.data && typeof node.data !== 'string') pictureUrl = root.URL.createObjectURL(node.data);
    return pictureUrl;
  }

  async function apply() {
    const html = document.documentElement;
    html.dataset.theme = settings.theme;
    html.dataset.wallpaper = settings.wallpaper;
    html.style.setProperty('--wall-colour', settings.colour);
    html.classList.toggle('crt', settings.crt);
    html.style.setProperty('--crt', String(settings.crtStrength / 100));
    if (settings.crt && A.crt) await A.crt.load();

    // Size and position only apply to the visitor's own picture; the built-in
    // wallpapers keep what the stylesheet gives them.
    const url = settings.wallpaper === 'custom' ? await picture() : null;
    const tiled = settings.fit === 'tile';
    const sizes = { cover: 'cover', contain: 'contain', stretch: '100% 100%', center: 'auto', tile: 'auto' };
    Object.assign(document.body.style, {
      backgroundImage: url ? `url("${url}")` : '',
      backgroundSize: url ? sizes[settings.fit] : '',
      backgroundRepeat: url ? (tiled ? 'repeat' : 'no-repeat') : '',
      backgroundPosition: url ? (tiled ? '0 0' : 'center') : ''
    });
  }

  function set(changes) {
    Object.assign(settings, changes);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
    return apply();
  }

  const SAVERS = { 0: 'Off', 30: 'After 30 seconds', 90: 'After 90 seconds', 300: 'After 5 minutes' };

  const SHIFTS = { 0: 'Off', 300: '5 minutes', 600: '10 minutes', 900: '15 minutes' };

  A.settings = { get: () => ({ ...settings }), set, apply, WALLPAPERS, FITS, SAVERS, SHIFTS };
})(window);
