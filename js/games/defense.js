// Germ Defense: place cleaning tools beside looping ward corridors so germs never
// reach the ward. No patients are shown or harmed: a lost game means the ward
// closes for a deep clean.
(function (root) {
  'use strict';

  const A = root.Arcade;
  const WAVES = 20;
  const CLEAN = 20;
  const PATH_GAP = 26; // closest a tool may sit to the middle of the hallway
  const TOOL_GAP = 30;
  const MAX_LEVEL = 3;
  const FIRST_BREAK = 15; // seconds to build before wave 1
  const BREAK = 8; // seconds between waves
  const SPEEDS = [1, 2, 3];
  const SETUP = 1; // seconds before a moved tool works again
  const PER_HIT = 0.002; // resistance a kind of germ gains from each drug hit
  const MAX_RESISTANCE = 0.75; // drugs get weak on an adapted germ, never useless
  const OUTBREAKS = [8, 12, 17]; // waves made only of viruses

  const TOOLS = {
    spray: { name: 'Sanitizer', sprite: 'sanitizer', cost: 50, range: 78, rate: 0.45, power: 10, color: '#7fe3ff', about: 'Cheap and quick. Weak on spores, useless on prions.' },
    soap: { name: 'Soap', sprite: 'soap', cost: 70, range: 70, rate: 1.0, power: 7, splash: 34, slow: 1.5, color: '#ff8ac4', about: 'Splashes a group and slows it down.' },
    uv: { name: 'UV lamp', sprite: 'uvlamp', cost: 120, range: 60, rate: 0.9, power: 15, pulse: true, color: '#a06cf0', about: 'Hits everything close by. Useless on prions.' },
    steam: { name: 'Steam jet', sprite: 'steam', cost: 280, range: 125, rate: 2.2, power: 70, color: '#ffffff', about: 'Slow, long reach, one heavy hit.' },
    antibiotic: { name: 'Antibiotic', sprite: 'antibiotic', cost: 80, range: 100, rate: 0.5, power: 60, color: '#ffd447', drug: true, about: 'Very strong on bacteria. Each kind it hits grows resistant.' },
    antiviral: { name: 'Antiviral', sprite: 'antiviral', cost: 80, range: 100, rate: 0.5, power: 60, color: '#4cd679', drug: true, about: 'Very strong on viruses only. They grow resistant when hit.' },
    bleach: { name: 'Bleach', sprite: 'bleach', cost: 140, range: 68, rate: 0.9, power: 28, color: '#cfe8ff', about: 'Short reach. The one tool that works well on prions.' }
  };
  const ORDER = ['spray', 'soap', 'uv', 'bleach', 'steam', 'antibiotic', 'antiviral'];

  // `takes` is the share of damage a tool does to that germ; unlisted tools do all of it.
  const GERMS = {
    coccus: { hp: 26, speed: 36, reward: 5, harm: 1, size: 26, takes: { antiviral: 0 },
      name: 'BACTERIA: COCCI', short: 'cocci', notes: ['Everything works on these.', 'Antibiotics too, until they adapt.'] },
    rod: { hp: 18, speed: 62, reward: 5, harm: 1, size: 24, takes: { antiviral: 0 },
      name: 'BACTERIA: RODS', short: 'rods', notes: ['Small and fast.', 'Soap slows them down.'] },
    virus: { hp: 22, speed: 48, reward: 5, harm: 1, size: 24, takes: { antibiotic: 0 },
      name: 'VIRUS', short: 'virus', notes: ['Antibiotics do nothing.', 'Antiviral hits them hardest.'] },
    spore: { hp: 80, speed: 25, reward: 9, harm: 2, size: 30, takes: { spray: 0.2, antibiotic: 0, antiviral: 0 },
      name: 'SPORE', notes: ['Shrugs off sanitizer and antibiotics.', 'Bleach and steam work well.'] },
    prion: { hp: 60, speed: 24, reward: 12, harm: 3, size: 28, takes: { spray: 0, uv: 0, antibiotic: 0, antiviral: 0, soap: 0.15, steam: 0.25 },
      name: 'PRION', notes: ['Only bleach works well.', 'Buy some before they arrive.'] },
    superbug: { hp: 520, speed: 21, reward: 60, harm: 6, size: 46, takes: { antibiotic: 0.4, antiviral: 0 },
      name: 'SUPERBUG', short: 'superbug', notes: ['Antibiotics work less on it.', 'Throw everything else at it.'] }
  };
  const takes = (type, tool) => GERMS[type].takes[tool] ?? 1;

  // Looping tracks: the path crosses itself, so a tool inside a loop gets
  // several goes at the same germ.
  const MAPS = [
    [[-20, 200], [57, 204], [140, 167], [156, 99], [103, 68], [71, 129], [120, 213], [197, 271], [286, 236], [309, 142], [251, 91], [207, 143], [257, 226], [327, 292], [404, 256], [413, 149], [366, 106], [337, 158], [371, 237], [448, 300]],
    [[-20, 290], [105, 274], [167, 234], [175, 149], [132, 93], [79, 154], [124, 206], [193, 247], [254, 229], [267, 119], [244, 115], [190, 133], [230, 222], [315, 266], [374, 226], [405, 145], [358, 105], [322, 144], [336, 206], [380, 283], [450, 305]],
    [[240, -20], [229, 68], [168, 120], [86, 87], [55, 185], [113, 212], [185, 172], [178, 126], [98, 147], [113, 258], [180, 289], [291, 281], [314, 177], [374, 139], [415, 195], [394, 245], [321, 237], [313, 153], [349, 92], [435, 82], [435, 207], [448, 305]]
  ];

  // Ward furniture, set where it takes the least useful floor from the player.
  const KINDS = ['bed', 'drip', 'cabinet', 'sink', 'bed', 'drip'];
  function furnish(path) {
    const end = path[path.length - 1];
    const spare = [];
    for (let x = 30; x <= A.W - 30; x += 10) {
      for (let y = 72; y <= A.H - 32; y += 10) {
        if (path.some(p => Math.hypot(p.x - x, p.y - y) < 46)) continue;
        if (Math.hypot(end.x - x, end.y - y) < 70) continue;
        spare.push({ x, y, near: path.filter(p => Math.hypot(p.x - x, p.y - y) < 90).length });
      }
    }
    spare.sort((a, b) => a.near - b.near || a.y - b.y || a.x - b.x);
    const chosen = [];
    for (const spot of spare) {
      if (chosen.length === KINDS.length) break;
      if (chosen.some(c => Math.hypot(c.x - spot.x, c.y - spot.y) < 80)) continue;
      chosen.push({ x: spot.x, y: spot.y, kind: KINDS[chosen.length] });
    }
    return chosen;
  }

  // A smooth curve through the map points, cut into short straight pieces.
  function curve(points) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];
      for (let step = 0; step < 14; step++) {
        const t = step / 14;
        out.push([0, 1].map(k => 0.5 * (
          2 * p1[k] + (p2[k] - p0[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
          (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t
        )));
      }
    }
    out.push(points[points.length - 1]);
    let length = 0;
    return out.map(([x, y], i) => {
      if (i) length += Math.hypot(x - out[i - 1][0], y - out[i - 1][1]);
      return { x, y, at: length };
    });
  }

  function along(path, distance) {
    let low = 0;
    let high = path.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (path[mid].at < distance) low = mid;
      else high = mid;
    }
    const a = path[low];
    const b = path[high];
    const t = Math.max(0, Math.min(1, (distance - a.at) / (b.at - a.at || 1)));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  // With no map given, the player gets the map screen before the game starts.
  function create(map, setup = map === undefined) {
    if (map === undefined) map = Math.floor(Math.random() * MAPS.length);
    const path = curve(MAPS[map]);
    const s = {
      path, props: furnish(path), wave: 0, cleared: 0, clean: CLEAN, coins: 170, tools: [], germs: [], shots: [], rings: [], bits: [],
      queue: [], wait: 0, running: false, won: false, banner: null, flash: 0, time: 0,
      choice: null, picked: null, ghost: null, moving: null, held: null, resistance: {}, next: FIRST_BREAK, speed: 1,
      cards: [], seen: new Set(), map, setup
    };
    announce(s);
    return s;
  }

  // Queue a card for each new germ one wave before it arrives, so there is time
  // to prepare. The game waits until the cards are closed.
  function announce(s) {
    for (const wave of [s.wave + 1, s.wave + 2]) {
      for (const type of waveList(wave)) {
        if (s.seen.has(type)) continue;
        s.seen.add(type);
        s.cards.push({ type, wave });
      }
    }
  }

  const length = s => s.path[s.path.length - 1].at;
  const upgradeCost = tool => TOOLS[tool.type].cost * tool.level;
  const sellValue = tool => Math.floor((TOOLS[tool.type].cost * (1 + (tool.level * (tool.level - 1)) / 2)) * 0.7);

  // `self` is a tool being moved, which may overlap its own old spot.
  function canPlace(s, x, y, self) {
    // The top strip belongs to the message bar, so no tool hides under it.
    if (x < 16 || x > A.W - 16 || y < 52 || y > A.H - 22) return false;
    const end = s.path[s.path.length - 1];
    if (Math.hypot(x - end.x, y - end.y) < 44) return false;
    if (s.path.some(p => Math.hypot(x - p.x, y - p.y) < PATH_GAP)) return false;
    if (s.props.some(p => Math.hypot(x - p.x, y - p.y) < 30)) return false;
    return !s.tools.some(t => t !== self && Math.hypot(x - t.x, y - t.y) < TOOL_GAP);
  }

  function relocate(s, tool, x, y) {
    if (!canPlace(s, x, y, tool)) return false;
    Object.assign(tool, { x, y, age: 0, wait: Math.max(tool.wait, SETUP) });
    A.burst(s.bits, x, y + 8, TOOLS[tool.type].color, 10, 60);
    A.sfx('build');
    return true;
  }

  function place(s, x, y, type = s.choice) {
    if (s.coins < TOOLS[type].cost || !canPlace(s, x, y)) return false;
    s.coins -= TOOLS[type].cost;
    s.tools.push({ type, x, y, level: 1, wait: 0, age: 0, kick: 0 });
    A.burst(s.bits, x, y + 8, TOOLS[type].color, 12, 60);
    A.sfx('build');
    return true;
  }

  function upgrade(s, tool) {
    if (tool.level >= MAX_LEVEL || s.coins < upgradeCost(tool)) return false;
    s.coins -= upgradeCost(tool);
    tool.level += 1;
    tool.age = 0;
    A.burst(s.bits, tool.x, tool.y, '#ffd447', 16, 90);
    A.sfx('power');
    return true;
  }

  function sell(s, tool) {
    s.coins += sellValue(tool);
    s.tools.splice(s.tools.indexOf(tool), 1);
    s.picked = null;
    A.sfx('good');
  }

  function waveList(wave) {
    const list = [];
    const count = 6 + Math.floor(wave * 1.3);
    if (OUTBREAKS.includes(wave)) return Array(count).fill('virus');
    for (let i = 0; i < count; i++) {
      if (wave >= 6 && i % 5 === 4) list.push('spore');
      else if (wave >= 4 && i % 4 === 1) list.push('virus');
      else if (wave >= 3 && i % 3 === 2) list.push('rod');
      else list.push('coccus');
    }
    if (wave >= 15) for (let i = 0; i < 1 + Math.floor((wave - 15) / 2); i++) list.splice(3 + i * 5, 0, 'prion');
    if (wave % 5 === 0) for (let i = 0; i < wave / 5; i++) list.push('superbug');
    return list;
  }

  const toughness = wave => 1 + (wave - 1) * 0.16 + (wave - 1) ** 2 * 0.009;

  function headline(wave) {
    if (OUTBREAKS.includes(wave)) return 'VIRUS OUTBREAK';
    if (wave === 15) return 'PRIONS';
    if (wave % 5 === 0) return 'SUPERBUG';
    return '';
  }

  function sendWave(s) {
    if (s.running) return;
    announce(s);
    s.cards = [];
    s.wave += 1;
    s.queue = waveList(s.wave);
    s.running = true;
    s.wait = 0;
    const news = headline(s.wave);
    s.banner = { text: news ? `WAVE ${s.wave}: ${news}` : `WAVE ${s.wave}`, life: news ? 2.2 : 1.4 };
  }

  function hurt(s, germ, power, tool) {
    if (germ.hp <= 0) return;
    let damage = power * takes(germ.type, tool);
    if (TOOLS[tool].drug && damage > 0) damage *= 1 - adapt(s, germ.type);
    germ.hp -= damage;
    germ.hit = 0.12;
    if (germ.hp > 0) return;
    s.coins += GERMS[germ.type].reward;
    A.burst(s.bits, germ.x, germ.y, germ.type === 'superbug' ? '#e5484d' : '#7fe3ff', 12, 80);
    A.sfx('pop');
  }

  // The germ in range that is furthest along, skipping any this tool cannot hurt.
  function target(s, tool, range) {
    let best = null;
    for (const g of s.germs) {
      if (g.hp <= 0 || !takes(g.type, tool.type)) continue;
      if (Math.hypot(g.x - tool.x, g.y - tool.y) <= range && (!best || g.at > best.at)) best = g;
    }
    return best;
  }

  function work(s, tool, dt) {
    const kind = TOOLS[tool.type];
    tool.age += dt;
    tool.kick -= dt;
    tool.wait -= dt;
    if (tool.wait > 0) return;
    const range = reach(tool.type, tool.level);
    const power = strength(tool.type, tool.level);
    const aim = target(s, tool, range);
    if (!aim) return;
    tool.wait = kind.rate;
    tool.kick = 0.15;
    if (kind.pulse) {
      s.rings.push({ x: tool.x, y: tool.y, r: range, life: 0.3, color: kind.color });
      for (const g of s.germs) {
        if (Math.hypot(g.x - tool.x, g.y - tool.y) <= range) hurt(s, g, power, tool.type);
      }
    } else {
      s.shots.push({ x: tool.x, y: tool.y - 6, aim, power, type: tool.type });
    }
    A.sfx('shoot');
  }

  // Each drug hit makes that kind of germ a little more resistant, for good.
  // Returns the resistance this hit has to get through.
  function adapt(s, type) {
    const before = s.resistance[type] || 0;
    const after = Math.min(MAX_RESISTANCE, before + PER_HIT);
    s.resistance[type] = after;
    if (before < 0.5 && after >= 0.5) {
      s.banner = { text: `RESISTANT ${GERMS[type].short.toUpperCase()}!`, life: 2.5 };
    }
    return before;
  }

  function land(s, shot) {
    const kind = TOOLS[shot.type];
    if (!kind.splash) {
      hurt(s, shot.aim, shot.power, shot.type);
      return;
    }
    s.rings.push({ x: shot.aim.x, y: shot.aim.y, r: kind.splash, life: 0.3, color: kind.color });
    for (const g of s.germs) {
      if (Math.hypot(g.x - shot.aim.x, g.y - shot.aim.y) <= kind.splash) {
        g.slow = kind.slow;
        hurt(s, g, shot.power, shot.type);
      }
    }
  }

  // Fast forward runs the same small step several times, so nothing is skipped.
  function update(s, dt) {
    for (let i = 0; i < s.speed && s.clean > 0 && !s.cards.length && !s.setup; i++) tick(s, dt);
  }

  function tick(s, dt) {
    // Waves start on their own until the ward is won.
    if (!s.running && !s.won) {
      s.next -= dt;
      if (s.next <= 0) sendWave(s);
    }
    s.time += dt;
    s.flash -= dt;
    if (s.banner) s.banner.life -= dt;
    A.moveParticles(s.bits, dt);
    for (let i = s.rings.length - 1; i >= 0; i--) {
      s.rings[i].life -= dt;
      if (s.rings[i].life <= 0) s.rings.splice(i, 1);
    }

    if (s.queue.length) {
      s.wait -= dt;
      if (s.wait <= 0) {
        const type = s.queue.shift();
        const hp = GERMS[type].hp * toughness(s.wave);
        s.germs.push({ type, hp, full: hp, at: 0, x: s.path[0].x, y: s.path[0].y, slow: 0, hit: 0, seed: Math.random() * 7 });
        s.wait = type === 'superbug' ? 1.4 : Math.max(0.35, 0.85 - s.wave * 0.025);
      }
    }

    for (const g of s.germs) {
      g.slow -= dt;
      g.hit -= dt;
      g.at += GERMS[g.type].speed * (g.slow > 0 ? 0.5 : 1) * dt;
      Object.assign(g, along(s.path, g.at));
    }
    for (const tool of s.tools) work(s, tool, dt);

    for (let i = s.shots.length - 1; i >= 0; i--) {
      const shot = s.shots[i];
      const dx = shot.aim.x - shot.x;
      const dy = shot.aim.y - shot.y;
      const d = Math.hypot(dx, dy);
      const step = (shot.type === 'steam' ? 520 : shot.type === 'soap' ? 190 : 300) * dt;
      if (d <= step) {
        land(s, shot);
        s.shots.splice(i, 1);
      } else {
        shot.x += (dx / d) * step;
        shot.y += (dy / d) * step;
      }
    }

    for (let i = s.germs.length - 1; i >= 0; i--) {
      const g = s.germs[i];
      if (g.hp <= 0) {
        s.germs.splice(i, 1);
      } else if (g.at >= length(s)) {
        s.germs.splice(i, 1);
        s.clean = Math.max(0, s.clean - GERMS[g.type].harm);
        s.flash = 0.35;
        A.sfx('lose');
      }
    }

    if (s.running && !s.queue.length && !s.germs.length && s.clean > 0) {
      s.running = false;
      s.next = BREAK;
      s.cleared = s.wave;
      s.coins += 22 + s.wave * 3;
      if (s.wave === WAVES) {
        s.won = true;
        s.banner = { text: 'THE WARD IS SPOTLESS!', life: 5 };
        A.sfx('win');
      } else {
        announce(s);
        A.sfx('good');
      }
    }
  }

  function corridor(ctx, s) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Shadow, blue wall, white skirting, then the lino floor.
    for (const [width, color, drop] of [[46, 'rgba(20, 60, 80, 0.22)', 4], [44, '#2d6f8f', 0], [37, '#ffffff', 0], [31, '#f3e3bd', 0]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      s.path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + drop) : ctx.moveTo(p.x, p.y + drop)));
      ctx.stroke();
    }
    // Chevrons show which way the germs walk
    ctx.strokeStyle = '#c4a96c';
    ctx.lineWidth = 3;
    for (let d = (s.time * 18) % 34; d < length(s); d += 34) {
      const p = along(s.path, d);
      const q = along(s.path, d + 4);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.beginPath();
      ctx.moveTo(-3, -5);
      ctx.lineTo(3, 0);
      ctx.lineTo(-3, 5);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Ward floor: large pale tiles with thin joints.
  function floor(ctx) {
    ctx.fillStyle = '#bcd9e4';
    ctx.fillRect(0, 0, A.W, A.H);
    for (let x = 0; x < A.W; x += 40) {
      for (let y = 0; y < A.H; y += 40) {
        ctx.fillStyle = ((x + y) / 40) % 2 ? '#cde5ee' : '#d8ecf3';
        ctx.fillRect(x + 1, y + 1, 38, 38);
      }
    }
  }

  // Germs are drawn larger than their hit size, so each kind is easy to tell.
  const shown = type => Math.max(34, GERMS[type].size * 1.4);

  function ring(ctx, x, y, r, color, alpha) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.globalAlpha = alpha * 0.25;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function draw(ctx, s) {
    floor(ctx);
    corridor(ctx, s);
    for (const p of s.props) A.sprite(ctx, p.kind, p.x, p.y, 46);

    // Where the corridor comes in from the top, germs step out of a doorway.
    const gate = s.path[0].y < 0 ? s.path.find(p => p.y >= 46) : null;
    if (gate) {
      A.bevel(ctx, gate.x - 26, 32, 52, 18, '#2d6f8f', false);
      A.text(ctx, 'IN', gate.x, 41, 11, '#ffffff');
    }
    const end = s.path[s.path.length - 1];
    A.sprite(ctx, 'door', end.x, end.y - 8, 52);
    A.text(ctx, 'WARD', end.x, end.y + 30, 11, s.flash > 0 ? '#c00000' : '#000000');
    if (s.flash > 0) ring(ctx, end.x, end.y - 4, 34, '#e5484d', 0.9);

    const picked = s.picked;
    if (picked) {
      ring(ctx, picked.x, picked.y, reach(picked.type, picked.level), '#ffd447', 0.7);
      if (picked.level < MAX_LEVEL) {
        // Dashed circle: the reach after upgrading.
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#4cd679';
        ctx.beginPath();
        ctx.arc(picked.x, picked.y, reach(picked.type, picked.level + 1), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (const tool of s.tools) {
      // A bounce when placed or upgraded, and a squash when it fires.
      const drop = Math.max(0, 1 - tool.age * 4);
      const squash = tool.kick > 0 ? tool.kick : 0;
      // The tool you are dragging leaves a faint copy behind.
      const lifted = s.held && s.held.moved && s.held.tool === tool;
      ctx.globalAlpha = lifted ? 0.3 : 1;
      A.sprite(ctx, TOOLS[tool.type].sprite, tool.x, tool.y - drop * 18, 34, 1 + squash, 1 - squash);
      ctx.globalAlpha = 1;
      for (let i = 0; i < tool.level; i++) {
        ctx.fillStyle = '#ffd447';
        ctx.fillRect(tool.x - tool.level * 4 + i * 8 + 1, tool.y + 17, 6, 4);
      }
      if (tool.level < MAX_LEVEL && s.coins >= upgradeCost(tool)) {
        // A bobbing green arrow: this one can be upgraded now.
        const y = tool.y - 22 + Math.sin(s.time * 5) * 2;
        ctx.fillStyle = '#4cd679';
        ctx.fillRect(tool.x + 9, y, 4, 4);
        ctx.fillRect(tool.x + 6, y + 4, 10, 4);
        ctx.fillRect(tool.x + 9, y + 8, 4, 5);
      }
    }

    for (const g of s.germs) {
      if (gate && g.at < gate.at) continue;
      const wobble = Math.sin(s.time * 8 + g.seed) * 0.1;
      const size = shown(g.type);
      // A slimy trail behind each germ
      ctx.fillStyle = 'rgba(88, 190, 50, 0.35)';
      for (let i = 1; i <= 3; i++) {
        const back = along(s.path, Math.max(0, g.at - i * 9));
        ctx.beginPath();
        ctx.arc(back.x + Math.sin(g.seed + i * 2) * 4, back.y + 8, 5 - i, 0, Math.PI * 2);
        ctx.fill();
      }
      A.sprite(ctx, g.type, g.x, g.y + Math.sin(s.time * 6 + g.seed) * 2, size, 1 + wobble, 1 - wobble);
      if (g.hit > 0) ring(ctx, g.x, g.y, size / 2, '#ffffff', 0.8);
      // A gold shell that gets brighter as this kind of germ grows resistant.
      const level = s.resistance[g.type] || 0;
      if (level >= 0.15) ring(ctx, g.x, g.y, size / 2 + 2, '#ffb000', Math.min(1, level * 1.3));
      if (g.slow > 0) {
        ring(ctx, g.x - size / 3, g.y + size / 3, 4, '#ffffff', 0.9);
        ring(ctx, g.x + size / 3, g.y - size / 4, 3, '#ffffff', 0.9);
      }
      if (g.hp < g.full) {
        ctx.fillStyle = '#14162b';
        ctx.fillRect(g.x - 13, g.y - size / 2 - 7, 26, 5);
        ctx.fillStyle = '#4cd679';
        ctx.fillRect(g.x - 12, g.y - size / 2 - 6, 24 * Math.max(0, g.hp / g.full), 3);
      }
    }

    for (const shot of s.shots) {
      if (shot.type === 'soap') ring(ctx, shot.x, shot.y, 6, '#ffffff', 0.95);
      else if (shot.type === 'steam') {
        for (let i = 0; i < 4; i++) ring(ctx, shot.x - i * 3, shot.y + i * 2, 6 - i, '#ffffff', 0.8 - i * 0.15);
      } else if (TOOLS[shot.type].drug) {
        ctx.fillStyle = TOOLS[shot.type].color;
        ctx.fillRect(shot.x - 5, shot.y - 3, 5, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(shot.x, shot.y - 3, 5, 6);
      } else {
        ctx.fillStyle = TOOLS[shot.type].color;
        ctx.fillRect(shot.x - 3, shot.y - 3, 6, 6);
      }
    }
    for (const r of s.rings) ring(ctx, r.x, r.y, r.r * (1 - r.life), r.color, r.life * 3);
    A.drawParticles(ctx, s.bits);

    if (s.held && s.held.moved) {
      const { tool, x, y } = s.held;
      ring(ctx, x, y, reach(tool.type, tool.level), canPlace(s, x, y, tool) ? '#4cd679' : '#e5484d', 0.8);
      A.sprite(ctx, TOOLS[tool.type].sprite, x, y - 4, 36);
    }

    if (s.ghost) {
      const ok = canPlace(s, s.ghost.x, s.ghost.y) && s.coins >= TOOLS[s.choice].cost;
      ring(ctx, s.ghost.x, s.ghost.y, TOOLS[s.choice].range, ok ? '#4cd679' : '#e5484d', 0.8);
      ctx.globalAlpha = 0.75;
      A.sprite(ctx, TOOLS[s.choice].sprite, s.ghost.x, s.ghost.y, 32);
      ctx.globalAlpha = 1;
    }

    const bar = (text, color = '#000000') => {
      A.bevel(ctx, 70, 2, A.W - 140, 30, '#ece9d8', false);
      A.text(ctx, text, A.W / 2, 17, 14, color);
    };
    if (s.setup) {
      bar(`MAP ${s.map + 1} OF ${MAPS.length}`);
      return;
    }
    if (s.banner && s.banner.life > 0) bar(s.banner.text, '#c00000');
    else if (!s.running && !s.won) {
      const seconds = Math.ceil(s.next);
      const news = headline(s.wave + 1);
      const text = s.wave ? `Next wave in ${seconds}${news ? `: ${news}` : ''}` : `Place your tools. First wave in ${seconds}`;
      bar(text, news ? '#c00000' : '#000000');
    }
    if (s.cards.length) card(ctx, s.cards[0]);
  }

  function card(ctx, { type, wave }) {
    const germ = GERMS[type];
    ctx.fillStyle = '#0855dd';
    ctx.fillRect(54, 66, A.W - 108, 228);
    ctx.fillStyle = '#ece9d8';
    ctx.fillRect(57, 92, A.W - 114, 199);
    A.text(ctx, wave === 1 ? 'FIRST UP' : `WARNING: ARRIVES IN WAVE ${wave}`, A.W / 2, 80, 13, '#ffffff');
    A.sprite(ctx, type, A.W / 2, 132, 60);
    A.text(ctx, germ.name, A.W / 2, 182, 20, '#000000');
    germ.notes.forEach((line, i) => A.text(ctx, line, A.W / 2, 208 + i * 21, 14, '#000000'));
    A.bevel(ctx, A.W / 2 - 95, 254, 190, 28, '#ece9d8', false);
    A.text(ctx, 'Tap or press space', A.W / 2, 268, 12, '#000000');
  }

  function toolAt(s, x, y) {
    return s.tools.find(t => Math.hypot(x - t.x, y - t.y) < 18) || null;
  }

  function deselect(s) {
    s.choice = null;
    s.picked = null;
    s.ghost = null;
    s.moving = null;
  }

  // Dragging a placed tool: grab it, carry it, drop it.
  function grab(s, x, y) {
    if (s.setup || s.cards.length || s.choice || s.moving) return false;
    const tool = toolAt(s, x, y);
    if (!tool) return false;
    s.held = { tool, x: tool.x, y: tool.y, moved: false };
    return true;
  }

  function carry(s, x, y) {
    if (s.held) Object.assign(s.held, { x, y, moved: true });
  }

  // x is null when the drag is given up.
  function release(s, x, y) {
    const held = s.held;
    s.held = null;
    if (held && x !== null && relocate(s, held.tool, x, y)) deselect(s);
  }

  function tap(s, x, y) {
    s.ghost = null;
    if (s.setup) return;
    if (s.cards.length) {
      s.cards.shift();
      return;
    }
    // After pressing Move, the next tap is the new spot.
    if (s.moving) {
      if (toolAt(s, x, y) === s.moving || relocate(s, s.moving, x, y)) deselect(s);
      return;
    }
    const tool = toolAt(s, x, y);
    if (tool) {
      const same = s.picked === tool;
      deselect(s);
      if (!same) s.picked = tool;
    } else if (s.picked) {
      deselect(s);
    } else if (s.choice && place(s, x, y)) {
      deselect(s);
    }
  }

  function reach(type, level) {
    return TOOLS[type].range * (1 + (level - 1) * 0.12);
  }

  function strength(type, level) {
    return TOOLS[type].power * (1 + (level - 1) * 0.9);
  }

  // The line under the screen: what is selected and what it does.
  function info(s) {
    if (s.setup) return 'Choose a map, then press Play.';
    if (s.cards.length) return 'Read the card, then tap the screen.';
    if (s.moving) return 'Tap the new spot. Moving is free.';
    if (s.picked) {
      const { type, level } = s.picked;
      if (level >= MAX_LEVEL) return `${TOOLS[type].name}, level ${level} of ${MAX_LEVEL}. Fully upgraded.`;
      const change = f => `${Math.round(f(type, level))} → ${Math.round(f(type, level + 1))}`;
      return `${TOOLS[type].name}, level ${level} of ${MAX_LEVEL}. Upgrade: damage ${change(strength)}, reach ${change(reach)}.`;
    }
    if (s.choice) return `${TOOLS[s.choice].name}: ${TOOLS[s.choice].about}`;
    return 'Pick a tool. Tap a placed one to upgrade it, or drag it to move it.';
  }

  function buttons(s) {
    if (s.setup) {
      return [{ id: 'map', label: 'Change map' }, { id: 'start', label: 'Play', primary: true }];
    }
    const reading = s.cards.length > 0;
    const list = ORDER.map((type, i) => ({
      id: type,
      row: 'shop',
      icon: TOOLS[type].sprite,
      label: TOOLS[type].name,
      price: TOOLS[type].cost,
      title: `Key ${i + 1}. ${TOOLS[type].about}`,
      pressed: s.choice === type,
      disabled: reading || s.coins < TOOLS[type].cost,
      drag: true
    }));
    if (s.picked) {
      list.push({ id: 'move', row: 'info', label: 'Move', pressed: s.moving === s.picked });
      const full = s.picked.level >= MAX_LEVEL;
      if (!full) list.push({ id: 'upgrade', row: 'info', label: 'Upgrade', price: upgradeCost(s.picked), primary: true, disabled: s.coins < upgradeCost(s.picked) });
      list.push({ id: 'sell', row: 'info', label: 'Sell for', price: sellValue(s.picked) });
    }
    list.push({ id: 'speed', label: `Speed ${s.speed}x`, title: 'Key F. Fast forward.' });
    list.push({ id: 'wave', label: s.running ? 'Wave running' : 'Send now', disabled: s.running || reading, primary: true });
    return list;
  }

  function button(s, id) {
    if (s.setup) {
      if (id === 'map') Object.assign(s, create((s.map + 1) % MAPS.length, true));
      if (id === 'start') s.setup = false;
      return;
    }
    if (s.cards.length && id !== 'speed') return;
    // "drag:x" always selects; a plain press on a selected tool lets go of it.
    const type = id.replace('drag:', '');
    if (TOOLS[type]) {
      const letGo = id === type && s.choice === type;
      deselect(s);
      if (!letGo) s.choice = type;
    } else if (id === 'speed') {
      s.speed = SPEEDS[(SPEEDS.indexOf(s.speed) + 1) % SPEEDS.length];
    } else if (id === 'wave') {
      sendWave(s);
    } else if (s.picked && id === 'move') {
      s.moving = s.moving ? null : s.picked;
    } else if (s.picked && id === 'upgrade') {
      upgrade(s, s.picked);
    } else if (s.picked && id === 'sell') {
      sell(s, s.picked);
    }
  }

  // For the status bar, e.g. "Resistant: cocci 40%, virus 12%".
  function resistant(s) {
    const list = Object.entries(s.resistance)
      .filter(([, level]) => level >= 0.05)
      .map(([type, level]) => `${GERMS[type].short} ${Math.round(level * 100)}%`);
    return list.length ? `   Resistant: ${list.join(', ')}` : '';
  }

  A.games.defense = {
    id: 'defense',
    title: 'Germ Defense',
    icon: 'germ',
    hint: 'Drag or tap a tool onto the floor. Esc or right click lets go. Drag a placed tool to move it. Keys: 1 to 7, space, U, M, F.',
    intro: [],
    autoStart: true,
    create,
    update,
    draw,
    tap,
    grab,
    carry,
    release,
    hover(s, x, y) {
      s.ghost = x === null || !s.choice || s.cards.length || toolAt(s, x, y) ? null : { x, y };
    },
    key(s, key) {
      if (s.setup) {
        if (key === ' ' || key === 'Enter') button(s, 'start');
        if (key === 'ArrowLeft' || key === 'ArrowRight') button(s, 'map');
      } else if (s.cards.length && (key === ' ' || key === 'Enter')) s.cards.shift();
      else if (key === 'Escape') deselect(s);
      else if (key >= '1' && key <= '7') button(s, ORDER[Number(key) - 1]);
      else if (key === ' ') sendWave(s);
      else if (key === 'u') button(s, 'upgrade');
      else if (key === 'm') button(s, 'move');
      else if (key === 'f') button(s, 'speed');
    },
    buttons,
    button,
    info,
    isOver: s => s.clean <= 0,
    score: s => s.cleared,
    hud: s => `Wave ${s.wave}${s.wave > WAVES ? '' : `/${WAVES}`}   Coins ${s.coins}   Ward clean ${s.clean}/${CLEAN}` +
      resistant(s),
    overTitle: () => 'WARD CLOSED',
    overLine: s => `Deep clean time. You cleared ${s.cleared} waves.`,
    // Rules exposed for tests
    TOOLS, GERMS, MAPS, WAVES, FIRST_BREAK, BREAK, canPlace, place, upgrade, sendWave, upgradeCost
  };
})(typeof window !== 'undefined' ? window : globalThis);
