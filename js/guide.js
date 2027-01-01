// The guide behind each game's i button: how to play, the pieces, the controls
// and the references. It opens by itself the first time a game is opened.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const SEEN = 'night_shift_arcade_guides';

  const ECG_REFS = [
    ['ECGSYN wave model, McSharry and colleagues 2003', 'https://physionet.org/content/ecgsyn/'],
    ['AF simulator with the Stridh and Sörnmo wave formula', 'https://physionet.org/content/ecg-ppg-simulator-arrhythmia/'],
    ['Life in the Fast Lane ECG Library', 'https://litfl.com/ecg-library/'],
    ['ECGSim-Advanced, electrolyte sizes, F1000Research 2026', 'https://f1000research.com/articles/15-714/v1']
  ];

  // Defense pieces come from the game itself, so they never drift apart.
  const defensePieces = () => [
    ...Object.values(A.games.defense.TOOLS).map(t => [t.sprite, t.name, t.about]),
    ...Object.entries(A.games.defense.GERMS).map(([id, g]) => [id, g.name.toLowerCase().replace(/^\w/, c => c.toUpperCase()), g.notes.join(' ')])
  ];

  const GUIDES = {
    pagers: {
      play: ['Pages fall down four wards.', 'Answer one when it is in the lit zone.', 'The zone shrinks and pages speed up each level.', 'Three overdue pages end the shift.'],
      pieces: [['pager', 'Page', 'Answer it inside the lit zone. A red one is urgent and worth double.'], ['coffee', 'Coffee', 'Answer it to slow every page for five seconds.']],
      keys: [[['1', '2', '3', '4'], 'Answer that ward'], [['←', '→'], 'Move'], [['Space'], 'Answer here'], [['Tap'], 'Tap a ward']]
    },
    ecg: {
      play: ['Tap as each spike crosses the line.', 'The heart turns slow, fast or into torsades.', 'Torsades scores double.', 'Five slips end the game.'],
      keys: [[['Space', '↑'], 'Beat'], [['Tap'], 'Beat']]
    },
    simulator: {
      play: ['Pick a rhythm or an electrolyte.', 'Use the slider for block ratios and blood levels.', 'Press Play it to practise the one on screen.'],
      keys: [[['F', 'Space'], 'Freeze']],
      refs: ECG_REFS
    },
    reader: {
      play: ['Press P, QRS or T as that wave crosses the line.', 'A wrong or missed wave costs a lead.'],
      keys: [[['A', 'P', '1'], 'P wave'], [['S', 'Q', '2', 'Space'], 'QRS'], [['D', 'T', '3'], 'T wave']],
      refs: ECG_REFS
    },
    dash: {
      play: ['Run the night hallway.', 'Change lane to miss carts and wet floor signs.'],
      pieces: [['cart', 'Cart', 'Go around it.'], ['wetsign', 'Wet floor', 'Go around it.'], ['coffee', 'Coffee', 'Gives a burst of speed and distance.']],
      keys: [[['↑', '↓'], 'Change lane'], [['Space'], 'Burst of speed'], [['Tap'], 'Tap a lane']]
    },
    defense: {
      play: ['Pick a map, then press Play.', 'Place tools beside the corridor so germs never reach the ward.', 'Upgrade, move or sell a tool by tapping it.', 'Clear 20 waves.'],
      pieces: defensePieces,
      keys: [[['1', '…', '7'], 'Pick a tool'], [['Space'], 'Send the wave'], [['U'], 'Upgrade'], [['M'], 'Move'], [['F'], 'Faster'], [['Esc'], 'Let go']]
    },
    parking: {
      play: ['Park before 19:00 in a stall the green sign allows. The rule changes every night.', 'The car keeps rolling. Ask for a turn early and it is taken at the next junction.', 'Fast covers ground but crashes on a turn, a wall or another car, and your headlights reach less.', 'Other cars want the same stalls. Wait beside one first and it is yours.', 'Follow day staff to their cars. Three crashes or three tickets end the game.'],
      keys: [[['\u2190', '\u2191', '\u2192', '\u2193'], 'Steer'], [['X'], 'Faster'], [['Z'], 'Slower'], [['Space'], 'Brake, then park'], [['Tap'], 'Steer toward the tap, or park in the stall beside you']]
    },
    minesweeper: {
      play: ['Open every square without a germ.', 'A number counts the germs touching that square.'],
      pieces: [['flag', 'Flag', 'Marks a square you think holds a germ.']],
      keys: [[['Click'], 'Open'], [['Right click'], 'Flag'], [['Flag mode'], 'Flag by tapping']]
    }
  };

  const el = (tag, className = '', text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function seen() {
    try { return JSON.parse(root.localStorage.getItem(SEEN)) || {}; } catch { return {}; }
  }

  const PAGES = {
    play(guide) {
      const list = el('ol', 'steps');
      list.append(...guide.play.map(text => el('li', '', text)));
      return list;
    },
    // Cards to pick from; the chosen one explains itself.
    pieces(guide) {
      const all = typeof guide.pieces === 'function' ? guide.pieces() : guide.pieces;
      const box = el('div');
      const cards = el('div', 'pieces');
      const about = el('p', 'about');
      about.setAttribute('aria-live', 'polite');
      const pick = i => {
        [...cards.children].forEach((card, k) => card.setAttribute('aria-pressed', String(k === i)));
        about.textContent = `${all[i][1]}: ${all[i][2]}`;
      };
      cards.append(...all.map(([icon, name], i) => {
        const card = el('button', 'btn tool');
        card.type = 'button';
        card.append(A.icon(icon, 36), el('span', '', name));
        card.addEventListener('click', () => pick(i));
        return card;
      }));
      box.append(cards, about);
      pick(0);
      return box;
    },
    controls(guide) {
      const list = el('dl', 'controls-list');
      for (const [keys, does] of guide.keys) {
        const term = el('dt');
        term.append(...keys.map(k => el('kbd', '', k)));
        list.append(term, el('dd', '', does));
      }
      return list;
    },
    references(guide) {
      const list = el('ul', 'refs');
      list.append(...guide.refs.map(([label, url]) => {
        const item = el('li');
        const link = el('a', '', label);
        Object.assign(link, { href: url, target: '_blank', rel: 'noopener' });
        item.append(link);
        return item;
      }));
      return list;
    }
  };
  const TABS = [['play', 'How to play', 'play'], ['pieces', 'Pieces', 'pieces'], ['controls', 'Controls', 'keys'], ['references', 'References', 'refs']];

  // Shows the guide over a game window. `done` runs when it is closed.
  function open(pane, id, done) {
    const guide = GUIDES[id];
    if (!guide || pane.querySelector('.guide')) return;
    const sheet = el('div', 'guide');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'Guide');
    const tabs = el('div', 'row guide-tabs');
    const body = el('div', 'guide-body');
    const close = el('button', 'btn primary', 'Got it');
    close.type = 'button';
    const show = (name, button) => {
      [...tabs.children].forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      body.replaceChildren(PAGES[name](guide));
    };
    for (const [name, label, needs] of TABS) {
      if (!guide[needs]) continue;
      const button = el('button', 'btn', label);
      button.type = 'button';
      button.addEventListener('click', () => show(name, button));
      tabs.append(button);
    }
    close.addEventListener('click', () => {
      sheet.remove();
      try { root.localStorage.setItem(SEEN, JSON.stringify({ ...seen(), [id]: true })); } catch {}
      done();
    });
    sheet.append(tabs, body, close);
    pane.append(sheet);
    show('play', tabs.firstChild);
    close.focus({ preventScroll: true });
  }

  A.guide = { open, has: id => Boolean(GUIDES[id]), isNew: id => Boolean(GUIDES[id]) && !seen()[id], GUIDES };
})(window);
