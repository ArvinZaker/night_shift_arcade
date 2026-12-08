// The whole desktop behind curved CRT glass. html2canvas (vendor/) takes a
// picture of the page, crt-lottes draws it curved on top, and pointer input is
// moved to the spot that is seen under the finger or mouse.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };

  // Where a screen point lands on the flat page. `area` is the glass on screen.
  function map(x, y, area, strength) {
    const [u, v] = A.crt.warp((x - area.left) / area.width, (y - area.top) / area.height, strength);
    return [area.left + u * area.width, area.top + v * area.height];
  }

  let tube = null;      // the shader screen over the page
  let picture = null;   // last picture of the page
  let frame = null;     // that picture plus the running game
  let failed = false;
  let dirty = true;
  let busy = false;

  const settings = () => A.settings.get();
  const wanted = () => Boolean(!failed && root.html2canvas && A.settings && settings().crt);

  const glass = A.glass = {
    map,
    on: wanted,
    live: () => null    // the desktop sets this to the running game's canvas
  };
  if (typeof module !== 'undefined') module.exports = A;
  if (typeof document === 'undefined') return;

  const shown = () => Boolean(tube && picture && !tube.canvas.hidden);
  const area = () => tube.canvas.getBoundingClientRect();
  const bezel = () => parseFloat(root.getComputedStyle(document.querySelector('.crt-frame')).left) || 0;

  function stop() {
    if (tube) tube.destroy();
    tube = null;
    picture = null;
    dirty = true;
  }

  async function snapshot() {
    busy = true;
    dirty = false;
    const edge = bezel();
    try {
      picture = await root.html2canvas(document.body, {
        x: edge + root.scrollX,
        y: edge + root.scrollY,
        width: root.innerWidth - edge * 2,
        height: root.innerHeight - edge * 2,
        scale: 1,
        logging: false,
        ignoreElements: node => node.matches('.glass, .crt-screen, .crt-frame, .tube, script')
      });
      draw();
    } catch (error) {
      console.warn('CRT glass is off:', error);
      failed = true;
      stop();
    }
    busy = false;
  }

  // The running game moves faster than the page can be photographed, so its
  // canvas is painted onto the picture each frame, unless a popup covers it.
  function draw() {
    if (!tube || !picture) return;
    if (!frame) frame = document.createElement('canvas');
    if (frame.width !== picture.width || frame.height !== picture.height) {
      frame.width = picture.width;
      frame.height = picture.height;
    }
    const ctx = frame.getContext('2d');
    ctx.drawImage(picture, 0, 0);
    tube.canvas.hidden = false;
    const game = glass.live();
    const edge = bezel();
    if (game) {
      const box = game.getBoundingClientRect();
      const covered = [...document.querySelectorAll('#start-menu, #volume, #wifi-panel, #balloon')].some(pop => {
        const p = pop.getBoundingClientRect();
        return !pop.hidden && p.left < box.right && p.right > box.left && p.top < box.bottom && p.bottom > box.top;
      });
      if (!covered) ctx.drawImage(game, box.left - edge, box.top - edge, box.width, box.height);
    }
    const width = root.innerWidth - edge * 2;
    const height = root.innerHeight - edge * 2;
    const ratio = Math.min(2, root.devicePixelRatio || 1);
    tube.draw(frame, settings().crtStrength, {
      width: Math.round(width * ratio),
      height: Math.round(height * ratio),
      lines: [width, height],
      tune: { hardPix: -4, hardScan: -8, bloomAmount: 0.05 }
    });
  }

  function loop() {
    root.requestAnimationFrame(loop);
    if (!wanted()) {
      if (tube) stop();
      return;
    }
    if (!tube) {
      tube = A.crt.screen();
      if (!tube) return;    // shader not loaded yet
      tube.canvas.className = 'glass';
      tube.canvas.hidden = true;
      document.body.append(tube.canvas);
    }
    if (dirty && !busy) snapshot();
    else if (glass.live()) draw();
  }

  // ---- Take a new picture when the page changes ----

  const changed = () => { dirty = true; };
  function watch() {
    // Not the whole body: html2canvas adds its own helpers there while working.
    const observer = new root.MutationObserver(changed);
    const all = { subtree: true, childList: true, attributes: true, characterData: true };
    document.querySelectorAll('#desktop, .taskbar, #balloon, #wifi-panel, #volume, #start-menu')
      .forEach(node => observer.observe(node, all));
    observer.observe(document.documentElement, { attributes: true });
    observer.observe(document.body, { attributes: true });
    for (const type of ['input', 'change', 'scroll', 'focusin', 'pointerup', 'load']) {
      document.addEventListener(type, changed, true);
    }
    root.addEventListener('resize', changed);
  }

  // ---- Pointer input follows the curve ----

  const NATIVE = 'input, textarea, select';

  function redirect(event) {
    if (!event.isTrusted || !shown()) return;
    // A click from the keyboard has no position to correct.
    if (event.type === 'click' && event.detail === 0) return;
    const [x, y] = map(event.clientX, event.clientY, area(), settings().crtStrength);
    const target = document.elementFromPoint(x, y);
    // Text boxes and sliders keep the browser's own handling when the curve
    // does not move the pointer off them.
    if (target === event.target && target.matches(NATIVE)) return;

    event.stopImmediatePropagation();
    if (event.type !== 'pointermove') event.preventDefault();
    if (!target) return;
    if (event.type === 'pointerdown') {
      const focus = target.closest(`${NATIVE}, button, [tabindex]`);
      if (focus) focus.focus({ preventScroll: true });
    }
    const Kind = event.type.startsWith('pointer') ? root.PointerEvent : root.MouseEvent;
    const init = { bubbles: true, cancelable: true, composed: true, view: root, clientX: x, clientY: y };
    for (const key of ['detail', 'button', 'buttons', 'ctrlKey', 'shiftKey', 'altKey', 'metaKey', 'pointerId', 'pointerType', 'isPrimary']) {
      if (event[key] !== undefined) init[key] = event[key];
    }
    target.dispatchEvent(new Kind(event.type, init));
  }

  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'click', 'dblclick', 'contextmenu']) {
    root.addEventListener(type, redirect, true);
  }

  document.addEventListener('DOMContentLoaded', () => {
    watch();
    root.requestAnimationFrame(loop);
  });
})(typeof window !== 'undefined' ? window : globalThis);
