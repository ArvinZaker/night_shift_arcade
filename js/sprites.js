// All pixel art in the arcade. Each sprite is a list of rows; each letter is a
// colour from PALETTE and "." is empty.
(function (root) {
  'use strict';

  const A = root.Arcade = root.Arcade || { games: {} };

  const PALETTE = {
    k: '#14162b', w: '#ffffff', s: '#c9d3e6', d: '#7a869f',
    r: '#e5484d', p: '#ff8ac4', o: '#ff9f43', y: '#ffd447',
    g: '#4cd679', G: '#1f8a4c', b: '#3b82f6', B: '#1d4ed8',
    c: '#7fe3ff', P: '#c2548a', v: '#a06cf0', V: '#6b3fc4', n: '#8a5a36', f: '#f2c29b'
  };

  const SPRITES = {
    coccus: [
      '....kkkk....', '..kkggggkk..', '.kgggggggGk.', '.kggggggggk.',
      'kggwwggwwggk', 'kggwkggwkggk', 'kggggggggggk', 'kgggkkkkggGk',
      '.kggggggGGk.', '.kGgggGGGGk.', '..kkGGGGkk..', '....kkkk....'
    ],
    rod: [
      '............', '...kkkkkk...', '..kvvvvvvk..', '.kvvvvvvvvk.',
      'kvwwvvwwvvVk', 'kvwkvvwkvvVk', 'kvvvvvvvvvVk', 'kvvvkkkvvVVk',
      '.kvvvvvVVVk.', '..kVVVVVVk..', '...kkkkkk...', '............'
    ],
    spore: [
      '.....kk.....', '.kk.kook.kk.', '.kokooookok.', '..koyoooook.',
      '.kooooooook.', 'kowkoookwook', 'kookkookkook', '.kooooooook.',
      '..koookkook.', '.kokooookok.', '.kk.kook.kk.', '.....kk.....'
    ],
    superbug: [
      '..k..kk..k..', '.krk.krk.krk', '..krrrrrrk..', '.krrrrrrrrk.',
      'krkkrrrrkkrk', 'krrykrrkyrrk', 'krrrrrrrrrrk', 'krkwkwkwkwkk',
      'krkkkkkkkkrk', '.krrrrrrrrk.', '..krkrrkrk..', '..k..kk..k..'
    ],
    sanitizer: [
      '....kkkk....', '....kssskk..', '.....kk.kk..', '...kkkkkk...',
      '..kccccccck.', '..kcwcccccck', '..kcwwwwwcck', '..kcwwgwwcck',
      '..kcwgggwcck', '..kcwwgwwcck', '..kccccccccc', '...kkkkkkkk.'
    ],
    soap: [
      '..kk....kk..', '.kwck..kwck.', '.kcck..kcck.', '..kk.kk.kk..',
      '....kwck....', '....kcck....', '..kkkkkkkk..', '.kppppppppk.',
      'kpwwppppppPk', 'kpppppppppdk', '.kppppppppk.', '..kkkkkkkk..'
    ],
    uvlamp: [
      '...kkkkkk...', '..kvvvvvvk..', '.kvcvvvvvvk.', '.kvcvvvvvvk.',
      '.kvvvvvvvvk.', '..kvvvvvvk..', '...kkkkkk...', '.....kk.....',
      '.....kk.....', '.....kk.....', '...kddddk...', '..kkkkkkkk..'
    ],
    steam: [
      '........ww..', '.......wssw.', '..kkkk..ww..', '..k..kk.w...',
      '..k...kkk...', '.kkkkk.kkk..', 'kooooook....', 'koyyoook....',
      'koooooook...', 'kooooooook..', '.kkkkkkkk...', '.kdk..kdk...'
    ],
    antibiotic: [
      '.....kkkk...', '....kyyyyk..', '...kyywyyk..', '..kyywyyyk..',
      '..kyyyyyk...', '.kkkyyyk....', '.kwwkkk.....', 'kwwwwwk.....',
      'kwswwk......', 'kwwwwk...kk.', '.kkkk...kddk', '..kkkkkkkkk.'
    ],
    virus: [
      '.....rr.....', '..r..kk..r..', '...kkcckk...', '..kccccccck.',
      '.kcwwccwwck.', 'rkcwkccwkckr', 'rkccccccccckr', '.kccckkccck.',
      '..kccccccck.', '...kkcckk...', '..r..kk..r..', '.....rr.....'
    ],
    prion: [
      '..kkk.......', '.kpppk..kk..', 'kpkkppkkppk.', 'kpk.kppppkpk',
      '.k...kkkk.pk', '..kkk....kpk', '.kpwpk..kppk', 'kppkppkkppk.',
      'kpk.kppppk..', 'kpk..kkkk...', '.kpkk.......', '..kk........'
    ],
    bleach: [
      '..kkkk......', '..kbbbkk....', '...kk.......', '...kbbk.....',
      '..kwwwwk....', '.kwwwwwwk...', '.kwbbbbwk...', '.kwbyybwk...',
      '.kwbyybwk...', '.kwbbbbwk...', '.kwwwwwwk...', '..kkkkkk....'
    ],
    coin: [
      '....kkkk....', '..kkyyyykk..', '.kyyyyyyyyk.', '.kyyyoooyyk.',
      'kyyyoyyyyyyk', 'kyyyoyyyyyyk', 'kyyyoyyyyyyk', 'kyyyoyyyyyyk',
      '.kyyyoooyyk.', '.kyyyyyyyyk.', '..kkyyyykk..', '....kkkk....'
    ],
    antiviral: [
      '....kkkk....', '...kddddk...', '...kkkkkk...', '..kwwwwwwk..',
      '..kwggggwk..', '..kwgwwgwk..', '..kwwwwwwk..', '..kgggwggk..',
      '..kggwwwgk..', '..kgggwggk..', '..kwwwwwwk..', '...kkkkkk...'
    ],
    computer: [
      '.kkkkkkkkkk.', '.kssssssssk.', '.ksbbbbbbsk.', '.ksbccbbbsk.',
      '.ksbcbbbbsk.', '.ksbbbbbbsk.', '.kssssssssk.', '.kkkkkkkkkk.',
      '....kddk....', '.kkkkkkkkkk.', '.kswswswssk.', '.kkkkkkkkkk.'
    ],
    folder: [
      '............', '.kkkk.......', 'kyyyyk......', 'kyyyyykkkkk.',
      'kyyyyyyyyyyk', 'kooooooooook', 'kyyyyyyyyyyk', 'kyyyyyyyyyyk',
      'kyyyyyyyyyyk', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', '............'
    ],
    disk: [
      '............', '............', '.kkkkkkkkkk.', 'kssssssssssk',
      'kswwwwwwwwsk', 'kssssssssssk', 'kddddddddddk', 'kdkkkkkddgdk',
      'kddddddddddk', '.kkkkkkkkkk.', '............', '............'
    ],
    textfile: [
      '..kkkkkk....', '..kwwwwkk...', '..kwwwwkwk..', '..kwwwwkkkk.',
      '..kwddddwwk.', '..kwwwwwwwk.', '..kwdddddwk.', '..kwwwwwwwk.',
      '..kwdddwwwk.', '..kwwwwwwwk.', '..kkkkkkkkk.', '............'
    ],
    picture: [
      '............', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwccccccyywk',
      'kwccccccyywk', 'kwcccgcccccw', 'kwccgggccccw', 'kwcgggggcgcw',
      'kwGGGGGGGGGw', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', '............'
    ],
    panel: [
      'kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk',
      'kwdrdwwdddwk', 'kwdrdwwwwwwk', 'kwwwwwwwwwwk', 'kwdddwwdgdwk',
      'kwwwwwwdgdwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', '............'
    ],
    speaker: [
      '............', '.....kk.....', '....ksk..k..', '.kkksskk..k.',
      '.kddsskk.k.k', '.kddsskk.k.k', '.kddsskk.k.k', '.kddsskk.k.k',
      '.kkksskk..k.', '....ksk..k..', '.....kk.....', '............'
    ],
    info: [
      '....kkkk....', '..kkbbbbkk..', '.kbbbwwbbbk.', '.kbbbwwbbbk.',
      'kbbbbbbbbbbk', 'kbbbwwwbbbbk', 'kbbbbwwbbbbk', 'kbbbbwwbbbbk',
      '.kbbbwwbbbk.', '.kbbwwwwbbk.', '..kkbbbbkk..', '....kkkk....'
    ],
    door: [
      'kkkkkkkkkkkk', 'kbbbbbkbbbbk', 'kbcccbkbcccb', 'kbcccbkbcccb',
      'kbbbbbkbbbbk', 'kbbwwbkbbbbk', 'kbwrrwkbbbbk', 'kbbwwbkbbbbk',
      'kbbbbdkdbbbk', 'kbbbbbkbbbbk', 'kbbbbbkbbbbk', 'kkkkkkkkkkkk'
    ],
    runnerA: [
      '....kkkk....', '...knnnnk...', '...knffff...', '...kfkfkf...',
      '....ffff....', '..kccwwcck..', '.fkcccwccckf', '...kccccck..',
      '...kcccccck.', '..kcck..kcck', '.kdk.....kdk', 'kkk.......kk'
    ],
    runnerB: [
      '....kkkk....', '...knnnnk...', '...knffff...', '...kfkfkf...',
      '....ffff....', '...kcwwck...', '..fkccwcckf.', '...kccccck..',
      '...kccccck..', '....kckck...', '....kdkdk...', '...kkk.kkk..'
    ],
    cart: [
      '............', '............', '.kk.........', '.kwwk.......',
      'kwwwwkkkkkkk', 'kwwwwwwwwwwk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk',
      '..kd....dk..', '..kd....dk..', '.kkkk..kkkk.', '..kk....kk..'
    ],
    wetsign: [
      '.....kk.....', '....kyyk....', '....kyyk....', '...kyyyyk...',
      '...kykkyk...', '..kyykkyyk..', '..kyykkyyk..', '.kyyyyyyyyk.',
      '.kyyykkyyyk.', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', '.kk......kk.'
    ],
    coffee: [
      '...w..w.....', '....w..w....', '...w..w.....', '............',
      '.kkkkkkkk...', '.knnnnnnkkk.', '.kwwwwwwk.k.', '.kwrrwwwk.k.',
      '.kwrrwwwkkk.', '.kwwwwwwk...', '..kwwwwk....', '...kkkk.....'
    ],
    pager: [
      '............', '.........k..', '.........k..', '.kkkkkkkkkk.',
      'kddddddddddk', 'kdggggggggdk', 'kdgkgkkgkgdk', 'kdggggggggdk',
      'kddddddddddk', 'kdrddyddyddk', 'kddddddddddk', '.kkkkkkkkkk.'
    ],
    monitor: [
      'kkkkkkkkkkkk', 'kddddddddddk', 'kdkkkkkkkkdk', 'kdkkkgkkkkdk',
      'kdkkkgkkkkdk', 'kdggkgkgggdk', 'kdkkgkgkkkdk', 'kdkkkkgkkkdk',
      'kddddddddddk', 'kkkkkkkkkkkk', '....kddk....', '..kkkkkkkk..'
    ],
    flag: [
      '............', '....rrrk....', '..rrrrrk....', '.rrrrrrk....',
      '..rrrrrk....', '....rrrk....', '.......k....', '.......k....',
      '.......k....', '.....kkkk...', '...kkkkkkkk.', '............'
    ],
    faceHappy: [
      '....kkkk....', '..kkyyyykk..', '.kyyyyyyyyk.', '.kyyyyyyyyk.',
      'kyykyyyykyyk', 'kyykyyyykyyk', 'kyyyyyyyyyyk', 'kyykyyyykyyk',
      '.kyykkkkyyk.', '.kyyyyyyyyk.', '..kkyyyykk..', '....kkkk....'
    ],
    faceSick: [
      '....kkkk....', '..kkggggkk..', '.kggggggggk.', '.kggggggggk.',
      'kgkgkggkgkgk', 'kggkggggkggk', 'kgkgkggkgkgk', 'kggggggggggk',
      '.kggkkkkggk.', '.kgkggggkgk.', '..kkggggkk..', '....kkkk....'
    ],
    faceCool: [
      '....kkkk....', '..kkyyyykk..', '.kyyyyyyyyk.', 'kkkkkkkkkkkk',
      'kykkkyykkkyk', 'kykkkyykkkyk', 'kyyyyyyyyyyk', 'kyykyyyykyyk',
      '.kyykkkkyyk.', '.kyyyyyyyyk.', '..kkyyyykk..', '....kkkk....'
    ],
    soundOn: [
      '............', '.....w......', '....ww...w..', '..wwww.w..w.',
      '.wwwww..w.w.', '.wwwww..w.w.', '.wwwww..w.w.', '.wwwww..w.w.',
      '..wwww.w..w.', '....ww...w..', '.....w......', '............'
    ],
    soundOff: [
      '............', '.....w......', '....ww......', '..wwww......',
      '.wwwww.r..r.', '.wwwww..rr..', '.wwwww..rr..', '.wwwww.r..r.',
      '..wwww......', '....ww......', '.....w......', '............'
    ],
    sun: [
      '.....yy.....', '.y...yy...y.', '..y......y..', '....yyyy....',
      '...yyyyyy...', 'yy.yyyyyy.yy', 'yy.yyyyyy.yy', '...yyyyyy...',
      '....yyyy....', '..y......y..', '.y...yy...y.', '.....yy.....'
    ],
    moon: [
      '............', '....www.....', '..www.......', '.www........',
      '.www........', 'wwww........', 'wwww........', '.wwww.......',
      '.wwwww...ww.', '..wwwwwwww..', '....wwww....', '............'
    ]
  };

  const cache = {};

  function paint(ctx, rows, x, y, px) {
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const color = PALETTE[row[c]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    });
  }

  function bitmap(name) {
    if (!cache[name]) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      paint(canvas.getContext('2d'), SPRITES[name], 0, 0, 4);
      cache[name] = canvas;
    }
    return cache[name];
  }

  // Draws a sprite centred on (x, y), `size` wide. sx and sy squash or stretch it.
  A.sprite = (ctx, name, x, y, size, sx = 1, sy = 1) => {
    const w = size * sx;
    const h = size * sy;
    if (typeof document !== 'undefined') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bitmap(name), x - w / 2, y - h / 2, w, h);
      return;
    }
    // No DOM (tests): paint square by square.
    ctx.save();
    ctx.translate(x - w / 2, y - h / 2);
    ctx.scale(sx, sy);
    paint(ctx, SPRITES[name], 0, 0, size / 12);
    ctx.restore();
  };

  // A small canvas element for buttons and menus.
  A.icon = (name, size = 24) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    canvas.style.width = canvas.style.height = `${size}px`;
    canvas.className = 'pix';
    canvas.setAttribute('aria-hidden', 'true');
    paint(canvas.getContext('2d'), SPRITES[name], 0, 0, 4);
    return canvas;
  };

  A.SPRITES = SPRITES;
})(typeof window !== 'undefined' ? window : globalThis);
