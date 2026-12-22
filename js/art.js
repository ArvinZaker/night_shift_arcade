// Glossy vector art, drawn in code as SVG. A name found here is used in place
// of the pixel art of the same name (js/sprites.js).
(function (root) {
  'use strict';

  const A = root.Arcade;
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const shine = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#fff" opacity=".45"/>`;
  const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="192" height="192"><defs>${defs}</defs>${body}</svg>`;
  const shadow = '<ellipse cx="48" cy="88" rx="36" ry="6" fill="#06122c" opacity=".25"/>';
  const wheel = x => `<circle cx="${x}" cy="80" r="8" fill="#223"/><circle cx="${x}" cy="80" r="3" fill="#cfd8e6"/>`;

  A.art = {
    cart: svg(grad('a', '#ffffff', '#b9c8dd') + grad('b', '#63b7ff', '#1458c9'),
      `${shadow}<path d="M20 20v18M20 22h12" stroke="#8796ad" stroke-width="4" fill="none"/><rect x="26" y="20" width="14" height="20" rx="5" fill="url(#b)"/>
       <rect x="12" y="38" width="72" height="14" rx="6" fill="url(#a)" stroke="#6f7f99" stroke-width="2"/><rect x="16" y="52" width="64" height="22" rx="5" fill="url(#b)" stroke="#0d3f94" stroke-width="2"/>
       <rect x="38" y="58" width="20" height="4" rx="2" fill="#fff"/>${shine(20, 54, 56, 8, 4)}${wheel(24)}${wheel(72)}`),
    wetsign: svg(grad('a', '#fff27a', '#f4a900'),
      `${shadow}<path d="M58 14l20 70h-9L54 22z" fill="#b57d00" stroke="#8a5b00" stroke-width="2" stroke-linejoin="round"/>
       <path d="M30 10h28q4 0 5 4l12 70H63l-3-9H28l-3 9H13l12-70q1-4 5-4z" fill="url(#a)" stroke="#8a5b00" stroke-width="3" stroke-linejoin="round"/>
       <rect x="36" y="16" width="16" height="5" rx="2.5" fill="#8a5b00"/>
       <text x="44" y="37" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle" fill="#3b2a00">WET</text>
       <circle cx="54" cy="47" r="4.5" fill="#3b2a00"/><path d="M51 53 40 60l-10-4M45 57l6 8 9 2M40 60l-7 9" stroke="#3b2a00" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="M26 72h36" stroke="#3b2a00" stroke-width="3" stroke-linecap="round"/>`),
    wheelchair: svg(grad('a', '#7be0c2', '#10825f'),
      `${shadow}<path d="M24 16h12v36h30l12 26" stroke="#5d6b82" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
       <rect x="30" y="26" width="10" height="28" rx="4" fill="url(#a)"/><rect x="30" y="44" width="38" height="12" rx="5" fill="url(#a)"/>
       <circle cx="36" cy="66" r="22" fill="none" stroke="#223" stroke-width="6"/><circle cx="36" cy="66" r="14" fill="none" stroke="#aebbd0" stroke-width="3"/><circle cx="36" cy="66" r="4" fill="#223"/><circle cx="76" cy="82" r="6" fill="#223"/>`),
    linen: svg(grad('a', '#d7e6ff', '#7fa2dd') + grad('b', '#ffffff', '#c6d4ea'),
      `${shadow}<path d="M18 36h60l-7 40H25z" fill="url(#a)" stroke="#3c5f9e" stroke-width="3" stroke-linejoin="round"/>
       <path d="M20 36q2-18 18-13 8-15 22-4 17-4 16 17z" fill="url(#b)" stroke="#8ea4c6" stroke-width="2"/>${shine(24, 40, 48, 8, 4)}${wheel(30)}${wheel(66)}`),
    coffee: svg(grad('a', '#ffffff', '#c9d6ea') + grad('b', '#ff7a6b', '#c22d20'),
      `${shadow}<path d="M34 8q-8 8 0 14t0 12M52 6q-8 8 0 14t0 12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>
       <path d="M66 46h6q14 2 8 16-4 9-18 9" fill="none" stroke="#aebbd0" stroke-width="7"/><path d="M18 40h50v28q0 18-18 18H36q-18 0-18-18z" fill="url(#a)" stroke="#8796ad" stroke-width="2"/>
       <ellipse cx="43" cy="40" rx="25" ry="7" fill="#6b3b18" stroke="#eef4ff" stroke-width="3"/><rect x="20" y="54" width="46" height="14" fill="url(#b)"/>${shine(24, 47, 8, 32, 4)}`),
    pager: svg(grad('a', '#7d8aa6', '#1d2438') + grad('b', '#d6ffd9', '#5fd08a'),
      `<rect x="62" y="6" width="8" height="24" rx="4" fill="#2b344c"/><rect x="8" y="24" width="80" height="58" rx="14" fill="url(#a)" stroke="#0d1222" stroke-width="3"/>
       <rect x="17" y="33" width="62" height="28" rx="6" fill="url(#b)"/><path d="M24 43h34M24 52h24" stroke="#135c33" stroke-width="4" stroke-linecap="round"/>
       <circle cx="26" cy="71" r="5" fill="#ff6b6b"/><rect x="42" y="67" width="16" height="8" rx="4" fill="#d5dcea"/><rect x="64" y="67" width="14" height="8" rx="4" fill="#d5dcea"/>${shine(14, 27, 68, 10, 6)}`)
  };

  const images = {};
  A.artURL = name => `data:image/svg+xml,${encodeURIComponent(A.art[name])}`;
  A.artImage = name => {
    if (!images[name]) {
      images[name] = new root.Image();
      images[name].src = A.artURL(name);
    }
    return images[name];
  };
  Object.keys(A.art).forEach(A.artImage);
})(window);
