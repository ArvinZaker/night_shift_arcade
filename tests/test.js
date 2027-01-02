// Rules and balance checks, played by simple robots. Run: node tests/test.js
'use strict';
const assert = require('node:assert');

require('../js/kit.js');
require('../js/sprites.js');
require('../js/drive.js');
require('../js/crt.js');
require('../js/glass.js');
['pagers', 'ecg', 'reader', 'dash', 'defense', 'minesweeper', 'parking'].forEach(name => require(`../js/games/${name}.js`));

const A = globalThis.Arcade;
const { pagers, ecg, reader, simulator, dash, defense, minesweeper, parking } = A.games;
const DT = 1 / 60;
const MIX = ['spray', 'soap', 'bleach', 'uv', 'spray', 'steam'];
const DRUG_MIX = ['antibiotic', 'soap', 'bleach', 'uv', 'antiviral', 'steam'];

// Repeatable randomness so a failure can be replayed.
let seed = 1;
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Plays until the game ends or `limit` seconds pass; returns seconds survived.
function run(game, state, limit, robot) {
  let frame = 0;
  while (frame * DT < limit && !game.isOver(state)) {
    robot(state, frame);
    game.update(state, DT);
    frame += 1;
  }
  return frame * DT;
}

const checks = {
  async 'bin: delete, restore and empty'() {
    const drive = A.createDrive(A.memoryStore());
    await drive.start();
    assert.strictEqual((await drive.list('bin')).length, 6);
    const folder = await drive.add({ parent: 'C:', name: 'Ward', type: 'folder' });
    const note = await drive.add({ parent: folder.id, name: 'a.txt', data: 'x' });
    await drive.recycle(note.id);
    assert.strictEqual((await drive.list(folder.id)).length, 0);
    await drive.restore(note.id);
    assert.strictEqual((await drive.get(note.id)).parent, folder.id);
    await drive.recycle(note.id);
    await drive.recycle(folder.id);
    await drive.restore(note.id);
    assert.strictEqual((await drive.get(note.id)).parent, 'C:');
    await drive.empty();
    assert.strictEqual((await drive.list('bin')).length, 0);
  },

  'shift: runs from 19:00 to 07:00 and the sky brightens'() {
    const shift = require('../js/shift.js');
    assert.strictEqual(shift.time(0), '19:00');
    assert.strictEqual(shift.time(0.5), '01:00');
    assert.strictEqual(shift.time(1), '07:00');
    assert.strictEqual(shift.sky(0), 'rgba(6, 12, 46, 0.72)');
    assert.strictEqual(shift.sky(1), 'rgba(255, 190, 120, 0.12)');
  },

  'shell: final score stays on screen before a key restarts'() {
    const saved = [];
    const play = A.session(ecg, value => saved.push(value));
    play.key(' ');
    for (let i = 0; i < 3600 && play.phase !== 'over'; i++) play.update(DT);
    assert.strictEqual(play.phase, 'over');
    assert.strictEqual(saved.length, 1);
    play.key(' ');
    assert.strictEqual(play.phase, 'over');
    for (let i = 0; i < 60; i++) play.update(DT);
    play.key(' ');
    assert.strictEqual(play.phase, 'playing');
  },

  'shell: a paused game does not move'() {
    const play = A.session(dash);
    play.key(' ');
    play.update(DT);
    play.pause();
    const before = play.state.distance;
    for (let i = 0; i < 600; i++) play.update(DT);
    assert.strictEqual(play.state.distance, before);
  },

  'pagers: blind mashing loses quickly'() {
    for (let n = 0; n < 10; n++) {
      let k = 0;
      const lasted = run(pagers, pagers.create(), 600, (s, f) => {
        if (f % 6 === 0) pagers.key(s, String(1 + (k++ % 4)));
      });
      assert.ok(lasted < 40, `mashing lasted ${lasted.toFixed(0)} s`);
    }
  },

  'pagers: a careful player keeps up for two minutes'() {
    const s = pagers.create();
    const lasted = run(pagers, s, 120, (state, f) => {
      if (f % 15) return; // four answers a second at most
      const due = state.pages.filter(p => p.y >= pagers.zone(state) && !p.coffee).sort((a, b) => b.y - a.y)[0];
      if (due) pagers.key(state, String(due.lane + 1));
    });
    assert.ok(lasted >= 119, `careful player lasted only ${lasted.toFixed(0)} s`);
  },

  'ecg: the spike keeps one height while scrolling'() {
    for (let x = 50; x < 60; x += 0.37) {
      const top = Math.min(...ecg.trace([{ x }]).map(p => p[1]));
      assert.ok(Math.abs(ecg.BASE - top - ecg.AMP) < 1, `peak ${ecg.BASE - top}`);
    }
  },

  'ecg: on time scores, mashing ends the game'() {
    const good = ecg.create();
    run(ecg, good, 90, s => {
      if (s.beats.some(b => !b.done && b.x <= ecg.GATE)) ecg.key(s, ' ');
    });
    assert.strictEqual(good.leads, 5);
    assert.ok(good.score > 5000);
    const mash = run(ecg, ecg.create(), 60, (s, f) => { if (f % 10 === 0) ecg.key(s, ' '); });
    assert.ok(mash < 3);
  },

  'ecg: the heart turns slow, fast and into torsades, and all of it can be tapped'() {
    const seen = new Set();
    const s = ecg.create();
    run(ecg, s, 240, state => {
      state.beats.forEach(b => seen.add(b.phase));
      if (state.beats.some(b => !b.done && b.x <= ecg.GATE)) ecg.key(state, ' ');
    });
    assert.deepStrictEqual([...seen].sort(), ['brady', 'sinus', 'tachy', 'torsades']);
    assert.strictEqual(s.leads, 5, s.note && s.note.text);
  },

  'reader: pressing each wave on time clears every rhythm'() {
    for (const id of Object.keys(reader.RHYTHMS)) {
      const s = reader.create(id);
      run(reader, s, 90, state => {
        for (const w of state.waves) {
          if (!w.done && !w.optional && w.at - state.scrolled <= reader.GATE) reader.button(state, w.type);
        }
      });
      assert.strictEqual(s.leads, 5, `${id}: ${s.note && s.note.text}`);
      assert.ok(s.score > 1500, `${id} scored ${s.score}`);
    }
  },

  'reader: each rhythm has the right waves, intervals and rate'() {
    const strip = id => {
      const s = simulator.create(id);
      const waves = [...s.waves].sort((a, b) => a.at - b.at);
      return { s, waves, types: waves.map(w => w.type) };
    };
    assert.ok(!strip('afib').types.includes('P'));
    assert.match(strip('flutter').types.join(' '), /^P P QRS P P QRS/);
    assert.deepStrictEqual([...new Set(strip('torsades').types)], ['QRS']);
    assert.match(strip('mobitz1').types.join(' '), /^(P QRS T ){3}P P QRS/);
    // Milliseconds from each P to the QRS it conducts.
    const gaps = id => {
      const { waves } = strip(id);
      return waves.flatMap((w, i) => (w.type === 'P' && waves[i + 1] && waves[i + 1].type === 'QRS' ? [Math.round((waves[i + 1].at - w.at) * 5)] : []));
    };
    assert.deepStrictEqual(gaps('mobitz1').slice(0, 3), [200, 300, 360]);
    assert.deepStrictEqual([...new Set(gaps('mobitz2'))], [170]);
    assert.deepStrictEqual([...new Set(gaps('first'))], [300]);
    assert.strictEqual(reader.pulse(strip('sinus').s), 70);
    assert.strictEqual(reader.pulse(strip('flutter').s), 100);
    assert.strictEqual(reader.pulse(strip('third').s), 40);
    // The R wave the model draws is about 1.2 mV, and the trace stays finite.
    const { s, waves } = strip('sinus');
    const r = waves.find(w => w.type === 'QRS');
    const peak = Math.max(...[-3, -2, -1, 0, 1, 2, 3].map(d => reader.volts(s, r.at + d)));
    assert.ok(peak > 0.9 && peak < 1.4, `R is ${peak.toFixed(2)} mV`);
    assert.ok(s.samples.every(Number.isFinite));
  },

  'simulator: runs by itself, freezes, changes rate and hands the rhythm to the game'() {
    const watch = A.session(simulator);
    assert.strictEqual(watch.phase, 'playing');
    for (let i = 0; i < 600; i++) watch.update(DT);
    watch.button('freeze');
    const at = watch.state.scrolled;
    watch.update(DT);
    assert.strictEqual(watch.state.scrolled, at);
    watch.button('faster');
    assert.strictEqual(reader.pulse(watch.state), 80);
    watch.button('slower');
    watch.button('mobitz2');
    let opened = null;
    A.play = id => { opened = id; };
    watch.button('play');
    assert.deepStrictEqual([opened, reader.create().pick], ['reader', 'mobitz2']);
    watch.button('sinus');
  },

  'reader: A S D, P Q T and 1 2 3 all press, and a wrong press costs a lead'() {
    for (const keys of [['a', 's', 'd'], ['p', 'q', 't'], ['1', '2', '3']]) {
      const s = reader.create('sinus');
      run(reader, s, 30, state => {
        for (const w of state.waves) {
          if (!w.done && w.at - state.scrolled <= reader.GATE) reader.key(state, keys[['P', 'QRS', 'T'].indexOf(w.type)]);
        }
      });
      assert.ok(s.leads === 5 && s.score > 500, `${keys} ${s.leads} ${s.score}`);
    }
    const play = A.session(reader);
    play.button('QRS');
    assert.strictEqual(play.state.leads, 5, 'the starting press is free');
    play.update(DT);
    play.button('P');
    assert.strictEqual(play.state.leads, 4);
  },

  'simulator: the slider sets block ratios'() {
    const types = (id, position) => {
      simulator.choose(id);
      simulator.slide(position);
      const s = simulator.create();
      return [...s.waves].sort((a, b) => a.at - b.at).map(w => w.type).join(' ');
    };
    assert.match(types('flutter', 0), /^P QRS P QRS/);
    assert.match(types('flutter', 2), /^P P P QRS P P P QRS/);
    assert.match(types('mobitz1', 0), /^P QRS T P QRS T P P QRS/);
    assert.match(types('mobitz2', 2), /^P QRS T P P QRS T P/);
    assert.match(types('mobitz2', 3), /^P QRS T P P P QRS/);
    types('flutter', 1); types('mobitz1', 1); types('mobitz2', 0);
    simulator.choose('sinus');
  },

  'simulator: potassium and calcium change the right waves with the level'() {
    const at = (id, position) => {
      simulator.choose(id);
      simulator.slide(position);
      const s = simulator.create();
      const r = s.waves.find(w => w.type === 'QRS' && w.at > 200);
      const t = s.waves.find(w => w.type === 'T' && w.at > r.at);
      return {
        s,
        types: [...new Set(s.waves.map(w => w.type))].sort().join(),
        t: t && reader.volts(s, t.at),
        qt: t && t.at - r.at
      };
    };
    assert.ok(at('hyperk', 1).t > at('hyperk', 0).t && at('hyperk', 0).t > 0.5);
    assert.strictEqual(at('hyperk', 4).types, 'QRS,T', 'P is gone at 8.0');
    assert.strictEqual(at('hyperk', 5).types, 'QRS', 'sine wave at 9.0');
    assert.ok(Math.max(...at('hyperk', 5).s.samples) > 0.6);
    assert.ok(at('hypok', 3).t < at('hypok', 1).t);
    assert.ok(at('hyperca', 3).qt < at('hyperca', 0).qt);
    assert.ok(at('hypoca', 3).qt > at('hypoca', 0).qt);
    // Every level can be played without being forced to miss.
    for (const id of ['hyperk', 'hypok', 'hyperca', 'hypoca']) {
      for (let i = 0; i < reader.RHYTHMS[id].dial.names.length; i++) {
        reader.choose(id);
        reader.slide(i);
        const s = reader.create();
        run(reader, s, 30, state => {
          for (const w of state.waves) {
            if (!w.done && w.at - state.scrolled <= reader.GATE) reader.button(state, w.type);
          }
        });
        assert.strictEqual(s.leads, 5, `${id} ${i}: ${s.note && s.note.text}`);
      }
      reader.slide(reader.RHYTHMS[id].dial.start);
    }
    reader.choose('sinus');
    simulator.choose('sinus');
  },

  'pagers: the lit zone shrinks level by level'() {
    const zones = [0, 30, 60, 90, 120, 600].map(time => pagers.zone({ time }));
    assert.deepStrictEqual(zones, [168, 182, 196, 210, 224, 234]);
  },

  'defense: pick a map, then Play brings the first germ card'() {
    const play = A.session(defense);
    const s = play.state;
    assert.ok(s.setup);
    for (let i = 0; i < 600; i++) play.update(DT);
    assert.strictEqual(s.wave, 0);
    const map = s.map;
    play.button('map');
    assert.strictEqual(s.map, (map + 1) % defense.MAPS.length);
    play.button('start');
    assert.ok(!s.setup && s.cards.length > 0);
  },

  'dash: always passable for a fast player, but not for a slow one'() {
    // Reads the nearest row of obstacles and, after `delay` seconds, moves to an open lane.
    const robot = delay => {
      let pending = null;
      return s => {
        const ahead = s.items.filter(i => i.kind !== 'coffee' && i.x > dash.PX - 28);
        if (!ahead.length) return;
        const x = Math.min(...ahead.map(i => i.x));
        const blocked = new Set(ahead.filter(i => i.x < x + 5).map(i => i.lane));
        if (!blocked.has(s.lane)) { pending = null; return; }
        // Wait until the previous row is behind the runner.
        if (s.items.some(i => i.kind !== 'coffee' && i.x < x - 5 && i.x > dash.PX - 28)) return;
        if (pending === null) pending = s.time + delay;
        if (s.time < pending) return;
        s.lane = [0, 1, 2, 3].filter(l => !blocked.has(l)).sort((a, b) => Math.abs(a - s.lane) - Math.abs(b - s.lane))[0];
        pending = null;
      };
    };
    for (let n = 0; n < 20; n++) {
      const quick = run(dash, dash.create(), 180, robot(0));
      assert.ok(quick >= 179, `perfect player stopped at ${quick.toFixed(0)} s`);
      const human = run(dash, dash.create(), 600, robot(0.42));
      assert.ok(human > 8 && human < 150, `slower player lasted ${human.toFixed(0)} s`);
    }
  },

  'defense: tools cannot sit on the hallway'() {
    for (let map = 0; map < defense.MAPS.length; map++) {
      const s = defense.create(map);
      assert.ok(!defense.canPlace(s, s.path[40].x, s.path[40].y));
      assert.ok(spots(s).length > 25, `map ${map} has too little room`);
    }
  },

  'defense: no tools loses early, a sensible build wins, one cheap tool does not'() {
    for (let map = 0; map < defense.MAPS.length; map++) {
      const idle = playDefense(map, () => {});
      assert.ok(idle.cleared < 4, `map ${map} idle cleared ${idle.cleared}`);

      const smart = playDefense(map, builder(DRUG_MIX));
      assert.ok(smart.won, `map ${map} sensible build cleared only ${smart.cleared}`);

      const lazy = playDefense(map, s => {
        if (!s.tools.length) defense.place(s, ...spots(s)[0], 'spray');
      });
      assert.ok(!lazy.won, `map ${map} won with one sanitizer`);
    }
  },

  'defense: each kind of germ adapts only to the drug hits it takes, and drugs cannot win alone'() {
    for (let map = 0; map < defense.MAPS.length; map++) {
      const s = defense.create(map);
      s.coins = 1000;
      s.clean = 1000;
      defense.place(s, ...spots(s)[0], 'antibiotic');
      const wave = () => {
        defense.sendWave(s);
        while (s.running) defense.update(s, 1 / 30);
      };
      wave();
      const first = s.resistance.coccus;
      assert.ok(first > 0.01, `resistance only ${first}`);
      assert.deepStrictEqual(Object.keys(s.resistance), ['coccus']);
      wave();
      assert.ok(s.resistance.coccus > first, 'resistance should keep rising');

      const only = playDefense(map, builder(['antibiotic', 'antiviral']));
      assert.ok(!only.won, `map ${map} won on drugs alone`);
    }
  },

  'defense: buying the drugs is worth it'() {
    for (let map = 0; map < defense.MAPS.length; map++) {
      const plain = playDefense(map, builder(MIX));
      const drugs = playDefense(map, builder(DRUG_MIX));
      assert.ok(drugs.won, `map ${map} mix with drugs cleared only ${drugs.cleared}`);
      assert.ok(drugs.clean >= plain.clean, `map ${map}: ${drugs.clean} with drugs, ${plain.clean} without`);
    }
  },

  'defense: waves start by themselves, and fast forward is three times quicker'() {
    const s = defense.create(0);
    const seconds = n => { for (let i = 0; i < n * 60; i++) defense.update(s, DT); };
    seconds(30);
    assert.strictEqual(s.wave, 0, 'the countdown should wait while a card is open');
    defense.tap(s, 5, 5);
    seconds(defense.FIRST_BREAK - 1);
    assert.strictEqual(s.wave, 0);
    seconds(2);
    assert.strictEqual(s.wave, 1);

    const fast = defense.create(0);
    defense.key(fast, ' ');
    defense.button(fast, 'speed');
    defense.button(fast, 'speed');
    assert.strictEqual(fast.speed, 3);
    for (let i = 0; i < 6 * 60; i++) defense.update(fast, DT);
    assert.strictEqual(fast.wave, 1);
    assert.ok(Math.abs(fast.time - 18) < 0.1, `time ${fast.time}`);
    defense.button(fast, 'speed');
    assert.strictEqual(fast.speed, 1);

    const done = defense.create(0);
    done.won = true;
    for (let i = 0; i < 60 * 60; i++) defense.update(done, DT);
    assert.strictEqual(done.wave, 0, 'a won game should not start more waves');
  },

  'defense: each new germ is announced one wave early'() {
    const s = defense.create(0);
    s.clean = 10000;
    const shown = [];
    for (let wave = 1; wave <= defense.WAVES; wave++) {
      shown.push(...s.cards.map(card => `${wave}:${card.type}`));
      defense.sendWave(s);
      while (s.running) defense.update(s, 1 / 30);
    }
    // Each card comes one wave before the germ does.
    assert.deepStrictEqual(shown, ['1:coccus', '2:rod', '3:virus', '4:superbug', '5:spore', '14:prion']);
  },

  'defense: nothing is selected until you pick, and picking twice lets go'() {
    const s = defense.create(0);
    defense.tap(s, 5, 5);
    const [x, y] = spots(s)[0];
    defense.tap(s, x, y);
    assert.strictEqual(s.tools.length, 0);
    defense.button(s, 'spray');
    defense.button(s, 'spray');
    assert.strictEqual(s.choice, null);
    defense.button(s, 'spray');
    defense.key(s, 'Escape');
    assert.strictEqual(s.choice, null);
    defense.button(s, 'spray');
    defense.tap(s, x, y);
    assert.strictEqual(s.tools.length, 1);
    assert.strictEqual(s.choice, null);
    defense.tap(s, x, y);
    assert.strictEqual(s.picked, s.tools[0]);
    assert.match(defense.info(s), /damage 10 → 19/);
    defense.tap(s, x, y);
    assert.strictEqual(s.picked, null);
  },

  'defense: steam is not an opening buy, and bleach is needed for prions'() {
    assert.ok(defense.TOOLS.steam.cost > defense.create(0).coins);
    for (let map = 0; map < defense.MAPS.length; map++) {
      const without = playDefense(map, builder(['spray', 'soap', 'spray', 'uv', 'steam']));
      assert.ok(!without.won, `map ${map} won without bleach`);
    }
  },

  async 'drives: folders, unique names, rename, usage and delete'() {
    const drive = A.createDrive(A.memoryStore());
    await drive.start();
    assert.deepStrictEqual((await drive.list('C:')).map(n => n.name), ['My Documents', 'My Pictures']);
    assert.deepStrictEqual(await drive.list('D:'), []);

    const folder = await drive.add({ parent: 'D:', name: 'Saves', type: 'folder' });
    const first = await drive.add({ parent: folder.id, name: 'note.txt', mime: 'text/plain', data: 'hello' });
    const second = await drive.add({ parent: folder.id, name: 'note.txt', mime: 'text/plain', data: '' });
    assert.strictEqual(second.name, 'note (2).txt');
    await drive.write(second.id, 'four');
    assert.strictEqual(await drive.used('D:'), 9);
    await drive.rename(second.id, 'note.txt');
    assert.strictEqual((await drive.get(second.id)).name, 'note (2).txt');
    await drive.rename(first.id, 'a/b:c');
    assert.strictEqual((await drive.get(first.id)).name, 'a b c');
    const where = await drive.path(first.id);
    assert.deepStrictEqual([where.drive, where.chain.map(n => n.name)], ['D:', ['Saves', 'a b c']]);

    await drive.remove(folder.id);
    assert.strictEqual(await drive.get(first.id), null);
    await assert.rejects(drive.add({ parent: 'C:', name: 'big', data: { size: 30 * 1024 * 1024 } }), /25 MB/);
  },

  'crt: the whole screen maps clicks through the curve'() {
    const area = { left: 20, top: 20, width: 1000, height: 600 };
    assert.deepStrictEqual(A.glass.map(520, 320, area, 100), [520, 320]);
    const [x, y] = A.glass.map(60, 590, area, 100);
    assert.ok(x < 60 && y > 590, 'near a corner the page spot is further out');
  },
  'crt: taps follow the curved glass'() {
    assert.deepStrictEqual(A.crt.warp(0.5, 0.5, 100), [0.5, 0.5]);
    const [u, v] = A.crt.warp(0.9, 0.9, 100);
    assert.ok(u > 0.9 && u < 0.95 && v > 0.9 && v < 0.95, `${u} ${v}`);
    const [left] = A.crt.warp(0.1, 0.5, 100);
    assert.ok(Math.abs(left - 0.1) < 1e-9, 'the middle row is not bent sideways');
  },

  'defense: placed tools move for free, then need a moment to set up'() {
    const s = defense.create(0);
    defense.tap(s, 5, 5);
    const [first, ...rest] = spots(s);
    defense.place(s, ...first, 'spray');
    const tool = s.tools[0];
    const coins = s.coins;
    const to = rest.find(([x, y]) => Math.hypot(x - first[0], y - first[1]) > 80);

    // by dragging
    assert.ok(defense.grab(s, ...first));
    defense.carry(s, ...to);
    defense.release(s, ...to);
    assert.deepStrictEqual([tool.x, tool.y, s.coins], [...to, coins]);
    assert.ok(tool.wait >= 1);

    // onto the hallway: stays put
    const hall = s.path[40];
    defense.grab(s, ...to);
    defense.release(s, hall.x, hall.y);
    assert.deepStrictEqual([tool.x, tool.y], to);

    // with the Move button
    defense.tap(s, ...to);
    defense.button(s, 'move');
    defense.tap(s, ...first);
    assert.deepStrictEqual([tool.x, tool.y, s.coins], [...first, coins]);
    assert.strictEqual(s.moving, null);
  },

  'parking: sitting still is late, and three wrong stalls tow you'() {
    const idle = parking.create();
    run(parking, idle, 120, () => {});
    assert.ok(idle.late && idle.made === 0);

    const s = parking.create();
    s.rivals = [];
    const wrong = s.stalls.filter(p => !p.car && !parking.legal(s, p));
    for (const p of wrong.slice(0, 3)) {
      Object.assign(s.car, { x: p.x, y: parking.ROWS[p.row] });
      drivePark(s, p, 3);
    }
    assert.strictEqual(s.tickets, 3, 'one ticket for each wrong stall');
    assert.ok(parking.isOver(s));
  },

  'parking: parked cars and walls are solid, and only the gas makes a crash'() {
    for (const [keys, crashes] of [[['ArrowDown'], 0], [['Shift', 'ArrowDown'], 1]]) {
      const s = parking.create();
      s.rivals = [];
      s.nextWalker = 999;
      const full = s.stalls.find(p => p.row === 1 && p.side > 0 && p.car && p.x === 141);
      s.stalls.filter(p => p.row === 1 && p.side > 0).forEach(p => { p.car = '#888'; });
      Object.assign(s.car, { x: full.x, y: 184 });
      keys.forEach(k => parking.key(s, k));
      for (let f = 0; f < 200; f++) parking.update(s, DT);
      assert.ok(s.car.y <= 184 + 9, `drove into a parked car, y ${s.car.y}`);
      assert.strictEqual(s.crashes, crashes);
    }
  },

  'parking: letting go stops the car, and a corner only just missed is slid round'() {
    const s = parking.create();
    s.rivals = [];
    Object.assign(s.car, { x: 45, y: 288 });
    parking.key(s, 'ArrowUp');
    for (let f = 0; f < 120; f++) parking.update(s, DT);
    assert.ok(s.car.y < 260, `stuck at ${s.car.x},${s.car.y}`);
    parking.lift(s, 'ArrowUp');
    const y = s.car.y;
    for (let f = 0; f < 60; f++) parking.update(s, DT);
    assert.strictEqual(s.car.y, y);
  },

  'parking: random driving never puts the car inside anything solid'() {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift'];
    for (let n = 0; n < 10; n++) {
      const s = parking.create();
      run(parking, s, 60, (state, f) => {
        if (f % 20) return;
        parking.lift(state, 'all');
        parking.key(state, keys[Math.floor(Math.random() * 5)]);
        parking.key(state, keys[Math.floor(Math.random() * 4)]);
      });
      if (!s.done) assert.ok(parking.fits(s, s.car.x, s.car.y), `inside a wall at ${s.car.x},${s.car.y}`);
    }
  },

  'parking: other cars take open stalls'() {
    let taken = 0;
    for (let n = 0; n < 20; n++) {
      const s = parking.create();
      s.nextWalker = 999;
      const open = s.stalls.filter(p => !p.car && parking.legal(s, p));
      for (let f = 0; f < 60 * 50; f++) parking.update(s, DT);
      taken += open.filter(p => p.car).length;
    }
    assert.ok(taken > 20, `rivals took ${taken} of 80`);
  },

  'parking: driving to open stalls gets through nights'() {
    let made = 0;
    let crashes = 0;
    for (let n = 0; n < 40; n++) {
      const s = parking.create();
      run(parking, s, 600, (state, f) => {
        if (f % 4 || state.done > 0) return;
        const c = state.car;
        const open = state.stalls.filter(p => !p.car && parking.legal(state, p))
          .sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
        const goal = open || (state.walker && state.walker.stall);
        parking.lift(state, 'all');
        if (goal) toward(state, goal);
      });
      made += s.made;
      crashes += s.crashes;
    }
    console.log(`      parking robot: ${(made / 40).toFixed(1)} nights a game`);
    assert.ok(made / 40 >= 2, `only ${made / 40} nights`);
    assert.strictEqual(crashes, 0);
  },

  'sweeper: first click is safe and a full clear wins'() {
    for (let n = 0; n < 50; n++) {
      const board = minesweeper.newBoard('easy');
      minesweeper.reveal(board, 40);
      assert.ok(!board.cells[40].germ && board.cells[40].near === 0);
      assert.strictEqual(board.cells.filter(c => c.germ).length, 10);
      board.cells.filter(c => !c.germ).forEach(c => minesweeper.reveal(board, c.i));
      assert.ok(board.won);
    }
  }
};

// Holds the arrow that takes the parking car one step nearer a stall: to a
// cross aisle, along it to the row, along the row, then in.
function toward(s, p) {
  const c = s.car;
  const row = parking.ROWS[p.row];
  const go = (there, here, less, more) => parking.key(s, there < here ? less : more);
  if (Math.abs(c.x - p.x) <= 3 && Math.abs(c.y - row) < 40) {
    if (open(p) || Math.abs(c.y - row) > 2) go(open(p) ? p.y : row, c.y, 'ArrowUp', 'ArrowDown');
  } else if (Math.abs(c.y - row) <= 3) {
    go(p.x, c.x, 'ArrowLeft', 'ArrowRight');
  } else {
    const side = parking.SIDES.reduce((a, b) => (Math.abs(b - c.x) < Math.abs(a - c.x) ? b : a));
    const here = parking.ROWS.reduce((a, b) => (Math.abs(b - c.y) < Math.abs(a - c.y) ? b : a));
    if (Math.abs(c.x - side) <= 3) go(row, c.y, 'ArrowUp', 'ArrowDown');
    else if (Math.abs(c.y - here) > 2) go(here, c.y, 'ArrowUp', 'ArrowDown');
    else go(side, c.x, 'ArrowLeft', 'ArrowRight');
  }
}

const open = p => !p.car;

// Drives from the aisle into a stall and waits there.
function drivePark(s, p, seconds) {
  parking.lift(s, 'all');
  parking.key(s, p.side < 0 ? 'ArrowUp' : 'ArrowDown');
  for (let f = 0; f < seconds * 60; f++) parking.update(s, DT);
  parking.lift(s, 'all');
}

// Free places for a tool, best first: those covering the most hallway.
function spots(s) {
  const list = [];
  for (let x = 20; x < A.W; x += 16) {
    for (let y = 20; y < A.H; y += 16) {
      if (!defense.canPlace(s, x, y)) continue;
      const cover = s.path.filter(p => Math.hypot(p.x - x, p.y - y) < 72).length;
      list.push([x, y, cover]);
    }
  }
  return list.sort((a, b) => b[2] - a[2]).map(([x, y]) => [x, y]);
}

// A plain strategy: build a mix up to ten tools, then upgrade the oldest.
function builder(mix) {
  return s => {
    if (s.tools.length < 10) {
      const spot = spots(s)[0];
      if (spot) defense.place(s, ...spot, mix[s.tools.length % mix.length]);
    } else {
      const next = s.tools.filter(t => t.level < 3).sort((a, b) => defense.upgradeCost(a) - defense.upgradeCost(b))[0];
      if (next) defense.upgrade(s, next);
      else {
        const spot = spots(s)[0];
        if (spot) defense.place(s, ...spot, mix[s.tools.length % mix.length]);
      }
    }
  };
}

function playDefense(map, shop) {
  const s = defense.create(map);
  while (!defense.isOver(s) && !s.won) {
    shop(s);
    shop(s);
    defense.sendWave(s);
    let frames = 0;
    while (s.running && !defense.isOver(s)) {
      if (frames++ % 60 === 0) shop(s);
      defense.update(s, 1 / 30);
      assert.ok(frames < 30000, 'wave never ended');
    }
  }
  return s;
}

let failed = 0;
(async () => {
  for (const [name, check] of Object.entries(checks)) {
    try {
      await check();
      console.log(`ok    ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`FAIL  ${name}\n      ${error.message}`);
    }
  }
  process.exit(failed ? 1 : 0);
})();
