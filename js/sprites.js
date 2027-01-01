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
    if (A.art && A.art[name]) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(A.artImage(name), x - w / 2, y - h / 2, w, h);
      return;
    }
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

  // Desktop icons are image files in assets/icons; the name here is the key used
  // in the code. Anything else is drawn from the pixel art above.
  const FILES = {
    computer: 'computer', folder: 'folder', disk: 'drive', textfile: 'text', picture: 'image',
    panel: 'settings', display: 'display', speaker: 'sound', soundOn: 'sound', soundOff: 'muted',
    info: 'info', shield: 'shield', trash: 'trash', back: 'back', forward: 'forward', up: 'up', newfolder: 'newfolder', newnote: 'newnote', paperclip: 'paperclip', wifi: 'wifi', browser: 'browser', pagers: 'pagers', ecg: 'ecg', simulator: 'simulator', beat: 'beat', play: 'play', freeze: 'freeze', slower: 'slower', faster: 'faster',
    'rhythm-sinus': 'rhythm-sinus', 'rhythm-afib': 'rhythm-afib', 'rhythm-flutter': 'rhythm-flutter', 'rhythm-first': 'rhythm-first', 'rhythm-mobitz1': 'rhythm-mobitz1',
    'rhythm-mobitz2': 'rhythm-mobitz2', 'rhythm-third': 'rhythm-third', 'rhythm-sss': 'rhythm-sss', 'rhythm-torsades': 'rhythm-torsades', 'rhythm-mix': 'rhythm-mix', 'rhythm-hyperk': 'rhythm-hyperk', 'rhythm-hypok': 'rhythm-hypok', 'rhythm-hyperca': 'rhythm-hyperca', 'rhythm-hypoca': 'rhythm-hypoca', dash: 'dash', germ: 'germ', mines: 'mines', consult: 'consult', parking: 'parking'
  };

  // A small element for buttons and menus.
  A.icon = (name, size = 24) => {
    if (FILES[name]) {
      const img = document.createElement('img');
      img.src = `assets/icons/${FILES[name]}.svg`;
      img.alt = '';
      img.width = img.height = size;
      img.className = 'ico';
      img.draggable = false;
      return img;
    }
    if (A.art && A.art[name]) {
      const img = document.createElement('img');
      img.src = A.artURL(name);
      img.alt = '';
      img.width = img.height = size;
      img.className = 'ico';
      return img;
    }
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
