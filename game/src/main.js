// Lantern Tide — game state, input, the cast→bite→fight→catch loop, economy.
// Static and offline: no network, no assets. ?seed= makes the day deterministic,
// ?shot=dawn|hook|log|dusk stages a screenshot through the real render path.
(function () {
  'use strict';
  const LT = window.LT;
  const { clamp, lerp } = LT;
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '20261213', 10) || 20261213;
  const shot = params.get('shot');
  const rng = LT.makeRng(seed);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const DAY_START_MIN = 5 * 60 + 30;   // 05:30
  const DAY_END_MIN = 19 * 60 + 30;    // 19:30

  const G = {
    time: 0, day: 1, dayT: 0, coins: 20,
    state: 'aim', panel: null, paused: false, muted: false,
    mouse: { x: 820, y: 500 }, aimX: 820,
    power: 0, powerDir: 1, rodBend: 0, rodSwing: 0, reeling: false,
    bobber: { x: 820, y: 520 }, bobberDip: 0, bobberOut: false,
    castAnim: null, waitT: 0, biteAt: 0, nibbles: [], biteT: 0,
    fish: null, fishPos: { x: 900, y: 520, angle: 0, len: 110 },
    catches: [], basketCount: 0, earnedToday: 0, lastCatch: null,
    upgrades: { rod: 0, line: 0, bait: 0, lantern: 0 },
    particles: [], ripples: [], shadowFish: [], buttons: [],
    message: null, hint: '', sweetSpot: false, castZone: 'mid',
    clouds: [], birds: [], stars: [], windows: [],
    shotMode: !!shot,
  };

  // Seeded scenery layout (same harbour every visit with the same seed).
  for (let i = 0; i < 9; i++) {
    const puffs = [];
    const n = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) puffs.push([(j - n / 2) * 44 + rng() * 22, rng() * 14 - 7, 26 + rng() * 30]);
    G.clouds.push({ x: rng() * 1500, y: 52 + rng() * 190, v: 4 + rng() * 7, a: 0.32 + rng() * 0.4, puffs });
  }
  for (let i = 0; i < 7; i++) G.birds.push({ x: rng() * 1400, y: 90 + rng() * 170, v: 16 + rng() * 18, ph: rng() * 9 });
  for (let i = 0; i < 90; i++) G.stars.push({ x: rng() * LT.W, y: rng() * 250, r: 0.7 + rng() * 1.5 });
  for (let i = 0; i < 26; i++) G.windows.push([396 + rng() * 220, 382 + rng() * 38]);

  // ---- helpers the renderer calls ----------------------------------------
  G.waterY = (x) => 500 + (x - 540) * 0.055 + Math.sin(G.time * 1.7 + x * 0.012) * 3;
  G.zoneName = (x) => (x < 720 ? 'Shallows · small & quick' : x < 940 ? 'Harbour channel' : 'Deep water · rare & strong');
  G.zoneOf = (x) => (x < 720 ? 'near' : x < 940 ? 'mid' : 'far');
  G.sweetPower = () => clamp((G.aimX - 540) / 5.8, 4, 100);
  G.phaseName = () => LT.PHASES.find((p) => G.dayT < p.until).name;
  G.clockText = () => {
    const m = Math.round(lerp(DAY_START_MIN, DAY_END_MIN, G.dayT));
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  G.basketValue = () => G.catches.slice(G.catches.length - G.basketCount)
    .reduce((s, c) => s + c.value, 0);
  G.bestCatch = () => G.catches.reduce((b, c) => (!b || c.value > b.value ? c : b), null);
  G.lineCapacity = () => LT.UPGRADES[1].capacity[G.upgrades.line];
  G.dayGrade = () => {
    const v = G.basketValue() + G.earnedToday;
    if (v >= 420) return { letter: 'S', title: 'Legend of the Lantern Pier', note: 'The harbour will talk about this day all winter.' };
    if (v >= 300) return { letter: 'A', title: 'Master of the Tide', note: 'A basket the whole quay envies.' };
    if (v >= 200) return { letter: 'B', title: 'Fine Harbour Hand', note: 'Steady casts, honest fights, good fish.' };
    if (v >= 120) return { letter: 'C', title: 'Getting the Feel', note: 'The fish respect you. Mostly.' };
    if (v >= 50) return { letter: 'D', title: 'A Quiet Day', note: 'Even quiet days end with lantern light.' };
    return { letter: 'E', title: 'The Fish Send Regards', note: 'Tomorrow the tide turns. It always does.' };
  };

  function say(text, sub, secs) {
    G.message = { text, sub: sub || '', until: G.time + (secs || 2.6) };
  }
  function splash(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 1.7;
      const sp = 90 + rng() * 230;
      G.particles.push({
        x: x + (rng() - 0.5) * 34, y: y - rng() * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: 1.6 + rng() * 3.2, life: 0.55 + rng() * 0.4, maxLife: 0.95,
        color: color || 'rgba(235,248,255,0.95)',
      });
    }
    G.ripples.push({ x, y: y + 4, r: 8, a: 0.75 });
  }

  function advanceClock(frac) {
    if (G.shotMode) return;
    G.dayT = clamp(G.dayT + frac, 0, 1);
  }

  // ---- species picking -----------------------------------------------------
  function pickSpecies(zone) {
    const phase = G.phaseName().toLowerCase();
    const bait = LT.UPGRADES[2];
    let total = 0;
    const weights = LT.SPECIES.map((sp) => {
      let w = sp.spawn;
      if (sp.zone !== 'any' && sp.zone !== zone) w *= 0.12;
      if (sp.time === 'dawn') w *= phase === 'dawn' ? 2.6 : phase === 'morning' ? 0.7 : 0.08;
      else if (sp.time === 'dusk') w *= phase === 'dusk' ? 2.8 : phase === 'afternoon' ? 0.6 : 0.08;
      else if (sp.time === 'day') w *= (phase === 'midday' || phase === 'morning') ? 1.5 : 0.55;
      if (sp.rarity >= 3) w *= bait.rareBoost[G.upgrades.bait];
      if (G.sweetSpot && sp.rarity >= 2) w *= 1.5;
      total += w;
      return w;
    });
    let roll = rng() * total;
    for (let i = 0; i < LT.SPECIES.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return LT.SPECIES[i];
    }
    return LT.SPECIES[0];
  }
  function makeFish(zone) {
    const sp = pickSpecies(zone);
    const weight = lerp(sp.minW, sp.maxW, Math.pow(rng(), 1.6));
    let value = Math.max(1, Math.round(weight * sp.valuePerKg * (0.85 + rng() * 0.4)));
    if (G.phaseName() === 'Dusk' && !sp.junk) {
      value = Math.round(value * LT.UPGRADES[3].duskBonus[G.upgrades.lantern]);
    }
    return { species: sp, weight, value, phase: G.phaseName() };
  }

  // ---- flow actions --------------------------------------------------------
  function startCharge() {
    if (G.state !== 'aim' || G.panel) return;
    G.state = 'charge'; G.power = 0; G.powerDir = 1;
    LT.Audio.ensure();
  }
  function releaseCast() {
    if (G.state !== 'charge') return;
    const dist = 540 + G.power * 5.8;
    const err = (rng() - 0.5) * 26;
    const tx = clamp(dist + err, 545, 1140);
    G.sweetSpot = Math.abs(G.power - G.sweetPower()) <= 7;
    G.castZone = G.zoneOf(tx);
    const tip = LT.rodTip(G);
    G.castAnim = {
      t: 0, dur: 0.72,
      x0: tip.x + 8, y0: tip.y + 80,
      x1: tx, y1: G.waterY(tx),
    };
    G.state = 'cast';
    G.rodSwing = 1;
    LT.Audio.cast();
    advanceClock(0.028); // each cast moves the day ~25 minutes
  }
  function landBobber() {
    const tx = G.castAnim.x1;
    G.bobber = { x: tx, y: G.waterY(tx) };
    G.bobberOut = true;
    G.state = 'wait';
    G.waitT = 0;
    const baitSpeed = LT.UPGRADES[2].biteSpeed[G.upgrades.bait];
    G.biteAt = (2.4 + rng() * 4.2) / baitSpeed * (G.sweetSpot ? 0.72 : 1);
    G.nibbles = [];
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) G.nibbles.push(G.biteAt * (0.3 + 0.55 * (i + rng() * 0.7) / n));
    splash(tx, G.bobber.y, 16);
    LT.Audio.splash(false);
    if (G.sweetSpot) say('🎯 Right on the rings!', 'Something down there noticed…', 1.8);
    // A shadow turns toward the bobber.
    const spIdx = LT.SPECIES.indexOf(pickSpecies(G.castZone));
    G.shadowFish.push({
      x: tx + (rng() > 0.5 ? 190 : -190), y: G.bobber.y + 26 + rng() * 30,
      dir: 1, len: 74 + rng() * 50, ph: rng() * 9, sp: spIdx, seek: true,
    });
  }
  function pressAction() {
    LT.Audio.ensure();
    if (G.panel) return;
    if (G.state === 'aim') startCharge();
    else if (G.state === 'wait') {
      // Struck at a nibble: the fish bolts.
      splash(G.bobber.x, G.bobber.y, 22);
      LT.Audio.escape();
      say('Too soon!', 'That was only a nibble — wait for the plunge.', 2.2);
      endCast();
    } else if (G.state === 'bite') hookFish();
    else if (G.state === 'caught') dismissCatch();
    else if (G.state === 'fight') G.reeling = true;
  }
  function releaseAction() {
    if (G.state === 'charge') releaseCast();
    G.reeling = false;
  }
  function hookFish() {
    const caught = makeFish(G.castZone);
    G.fish = {
      ...caught,
      dist: clamp((G.bobber.x - 470) / 620, 0.25, 1),
      tension: 34, surgeT: 1.6 + rng() * 1.8, surging: false, surgeLeft: 0,
      breakT: 0, slackT: 0, leapPh: rng() * 9,
    };
    G.state = 'fight';
    G.bobberOut = false;
    splash(G.bobber.x, G.bobber.y, 34);
    LT.Audio.hook();
    say('🎣 Hooked!', `${caught.species.name} — hold to reel, release to ease.`, 2);
  }
  function endCast() {
    G.fish = null; G.bobberOut = false; G.reeling = false;
    G.state = 'aim';
    checkDayEnd();
  }
  function landFish() {
    const c = { species: G.fish.species, weight: G.fish.weight, value: G.fish.value, phase: G.fish.phase };
    G.catches.push(c);
    G.basketCount++;
    G.lastCatch = c;
    G.fish = null; G.reeling = false;
    G.state = 'caught';
    splash(452, G.waterY(452), 30);
    LT.Audio.caught(c.species.rarity);
    advanceClock(0.012);
  }
  function dismissCatch() {
    G.lastCatch = null;
    G.state = 'aim';
    checkDayEnd();
  }
  function checkDayEnd() {
    if (!G.shotMode && G.dayT >= 1 && G.state === 'aim' && !G.panel) {
      G.panel = 'settlement';
      LT.Audio.bell();
      say('🌇 Dusk', 'The harbour lamps are lit.', 3);
    }
  }
  function sellBasket() {
    if (!G.basketCount) { LT.Audio.denied(); return; }
    const v = G.basketValue();
    G.coins += v;
    G.earnedToday += v;
    G.basketCount = 0;
    LT.Audio.coin();
    say(`🪙 Sold for ${v}c`, `Coins: ${G.coins}`, 2.2);
  }
  function buy(id) {
    const up = LT.UPGRADES.find((u) => u.id === id);
    const lvl = G.upgrades[id];
    if (lvl >= 3 || G.coins < up.costs[lvl]) { LT.Audio.denied(); return; }
    G.coins -= up.costs[lvl];
    G.upgrades[id]++;
    LT.Audio.buy();
    say(`${up.icon} ${up.tiers[G.upgrades[id]]}`, up.desc[G.upgrades[id]], 2.4);
  }
  function nextDay() {
    G.day++;
    G.dayT = 0;
    G.catches = []; G.basketCount = 0; G.earnedToday = 0; G.lastCatch = null;
    G.panel = null; G.state = 'aim'; G.fish = null; G.bobberOut = false;
    LT.Audio.gull(); LT.Audio.waves();
    say(`🌅 Day ${G.day}`, 'Dawn again. The harbour provides.', 3);
  }
  function restartDay() {
    G.dayT = 0; G.catches = []; G.basketCount = 0; G.earnedToday = 0;
    G.panel = null; G.state = 'aim'; G.fish = null; G.bobberOut = false; G.lastCatch = null;
    say(`🌅 Day ${G.day} restarted`, 'Upgrades and coins kept.', 2.4);
  }

  // ---- per-frame update ----------------------------------------------------
  function update(dt) {
    G.time += dt;
    // Ambient shadow fish cruising the harbour.
    if (rng() < dt * 0.25 && G.shadowFish.length < 6) {
      const fromLeft = rng() > 0.5;
      G.shadowFish.push({
        x: fromLeft ? 430 : 1260, y: 478 + rng() * 170,
        dir: fromLeft ? 1 : -1, len: 56 + rng() * 84, ph: rng() * 9,
        sp: Math.floor(rng() * LT.SPECIES.length), seek: false,
      });
    }
    for (const f of G.shadowFish) {
      if (f.seek && (G.state === 'wait' || G.state === 'bite')) {
        const dx = G.bobber.x - f.x;
        f.dir = dx >= 0 ? 1 : -1;
        f.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), 62 * dt);
        f.y += ((G.bobber.y + 24) - f.y) * dt * 1.4;
      } else {
        f.x += f.dir * (26 + f.len * 0.22) * dt;
      }
    }
    G.shadowFish = G.shadowFish.filter((f) => f.x > 400 && f.x < 1300);
    // Particles & ripples.
    for (const p of G.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 640 * dt; p.life -= dt;
    }
    G.particles = G.particles.filter((p) => p.life > 0);
    for (const r of G.ripples) { r.r += 46 * dt; r.a -= dt * 0.55; }
    G.ripples = G.ripples.filter((r) => r.a > 0);
    if (G.state === 'wait' && rng() < dt * 1.6) {
      G.ripples.push({ x: G.bobber.x, y: G.bobber.y + 5, r: 7, a: 0.5 });
    }

    G.rodSwing = lerp(G.rodSwing, G.state === 'charge' ? -0.55 : 0, dt * 7);
    let bendTarget = 0;

    switch (G.state) {
      case 'charge': {
        G.power += G.powerDir * dt * 92;
        if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
        if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
        bendTarget = 0.18;
        break;
      }
      case 'cast': {
        const a = G.castAnim;
        a.t += dt;
        const f = clamp(a.t / a.dur, 0, 1);
        G.bobber.x = lerp(a.x0, a.x1, f);
        G.bobber.y = lerp(a.y0, a.y1, f) - Math.sin(f * Math.PI) * 190;
        if (f >= 1) landBobber();
        break;
      }
      case 'wait': {
        G.waitT += dt;
        G.bobber.y = G.waterY(G.bobber.x);
        G.bobberDip = lerp(G.bobberDip, 0, dt * 6);
        while (G.nibbles.length && G.waitT >= G.nibbles[0]) {
          G.nibbles.shift();
          G.bobberDip = 0.55;
          G.ripples.push({ x: G.bobber.x, y: G.bobber.y + 5, r: 9, a: 0.7 });
          LT.Audio.nibble();
        }
        if (G.waitT >= G.biteAt) {
          G.state = 'bite'; G.biteT = 0;
          G.bobberDip = 1.5;
          splash(G.bobber.x, G.bobber.y, 20);
          LT.Audio.bite();
        }
        break;
      }
      case 'bite': {
        G.biteT += dt;
        G.bobber.y = G.waterY(G.bobber.x) + 13;
        const window_ = LT.UPGRADES[0].biteWindow[G.upgrades.rod];
        if (G.biteT > window_) {
          say('It slipped away…', 'Strike the moment the bobber plunges.', 2.2);
          LT.Audio.escape();
          endCast();
        }
        break;
      }
      case 'fight': {
        const f = G.fish;
        const cap = G.lineCapacity();
        // Surge cycle: the fish lunges, tension spikes — ease off or snap.
        f.surgeT -= dt;
        if (!f.surging && f.surgeT <= 0) {
          f.surging = true; f.surgeLeft = 0.65 + rng() * 0.5;
          splash(G.fishPos.x, G.waterY(G.fishPos.x), 18);
        }
        if (f.surging) {
          f.surgeLeft -= dt;
          if (f.surgeLeft <= 0) { f.surging = false; f.surgeT = 1.8 + rng() * 2.2; }
        }
        const strength = f.species.fight * (0.7 + f.weight * 0.16);
        if (G.reeling) {
          f.dist -= LT.UPGRADES[0].reel[G.upgrades.rod] * dt * (f.surging ? 0.35 : 1);
          f.tension += (30 + strength * 26 + (f.surging ? 46 : 0)) * dt;
          if (rng() < dt * 9) LT.Audio.reelTick();
        } else {
          f.tension -= 58 * dt;
          f.dist += dt * 0.028 * strength * (f.surging ? 3.2 : 1);
        }
        if (f.surging && !G.reeling) f.tension += 20 * dt;
        f.tension = clamp(f.tension, 0, cap + 30);
        bendTarget = clamp(f.tension / cap, 0, 1);
        if (f.tension > cap * 0.86 && rng() < dt * 3) LT.Audio.strain();
        // Failure states need a beat of warning, not instant punishment.
        if (f.tension >= cap) {
          f.breakT += dt;
          if (f.breakT > 0.55) {
            splash(G.fishPos.x, G.waterY(G.fishPos.x), 26);
            LT.Audio.snap();
            say('💥 The line snapped!', 'Ease off when the needle hits red.', 2.6);
            endCast();
            break;
          }
        } else f.breakT = Math.max(0, f.breakT - dt * 2);
        if (f.tension < 9 && !G.reeling) {
          f.slackT += dt;
          if (f.slackT > 2.6) {
            LT.Audio.escape();
            say('It shook the hook…', 'Keep some tension on the line.', 2.6);
            endCast();
            break;
          }
        } else f.slackT = Math.max(0, f.slackT - dt * 2);
        if (f.dist >= 1.02) {
          LT.Audio.escape();
          say('It ran for deep water…', 'Reel between its surges.', 2.6);
          endCast();
          break;
        }
        if (f.dist <= 0.03) { landFish(); break; }
        // Fish position: leaps at the surface, closer = bigger.
        const fx = lerp(478, 1090, clamp(f.dist, 0, 1));
        const leap = Math.abs(Math.sin(G.time * 2.6 + f.leapPh));
        const fy = G.waterY(fx) - 6 - leap * (34 + f.weight * 7);
        G.fishPos = {
          x: fx, y: fy,
          angle: Math.cos(G.time * 2.6 + f.leapPh) * 0.55,
          len: 84 + f.weight * 13 + (1 - f.dist) * 34,
        };
        if (leap > 0.94 && rng() < dt * 7) splash(fx, G.waterY(fx), 10);
        break;
      }
      default: break;
    }
    G.rodBend = lerp(G.rodBend, bendTarget, dt * 8);

    G.hint = G.panel ? 'Esc closes the panel'
      : G.state === 'aim' ? '🎯 Move mouse to aim · hold Space / mouse to charge the cast · L log · B shop'
      : G.state === 'charge' ? 'Release on the gold marker to land on the rings!'
      : G.state === 'cast' ? 'Away she goes…'
      : G.state === 'wait' ? '👀 Watch the bobber… little dips are nibbles, wait for the plunge'
      : G.state === 'bite' ? '❗ NOW! Press Space / click to hook!'
      : G.state === 'fight' ? '💪 Hold Space / mouse to reel · release to ease · red snaps the line'
      : G.state === 'caught' ? 'Space / click to cast again'
      : '';
  }

  // ---- input ---------------------------------------------------------------
  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * LT.W / r.width,
      y: (e.clientY - r.top) * LT.H / r.height,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    G.mouse = canvasPos(e);
    if (G.state === 'aim' || G.state === 'charge') {
      G.aimX = clamp(G.mouse.x, 545, 1140);
    }
  });
  canvas.addEventListener('mousedown', (e) => {
    G.mouse = canvasPos(e);
    const hit = G.buttons.find((b) =>
      G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h);
    if (hit) { doAction(hit.action); return; }
    pressAction();
  });
  window.addEventListener('mouseup', releaseAction);
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    G.mouse = canvasPos(t);
    if (G.state === 'aim') G.aimX = clamp(G.mouse.x, 545, 1140);
    const hit = G.buttons.find((b) =>
      G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h);
    if (hit) doAction(hit.action); else pressAction();
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => { e.preventDefault(); releaseAction(); }, { passive: false });

  function doAction(action) {
    LT.Audio.ensure();
    if (action === 'log') G.panel = G.panel === 'log' ? null : 'log';
    else if (action === 'shop') G.panel = G.panel === 'shop' ? null : 'shop';
    else if (action === 'help') G.panel = G.panel === 'help' ? null : 'help';
    else if (action === 'close') G.panel = null;
    else if (action === 'mute') { G.muted = !G.muted; LT.Audio.muted = G.muted; }
    else if (action === 'sell') sellBasket();
    else if (action === 'nextDay') nextDay();
    else if (action.startsWith('buy:')) buy(action.slice(4));
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      e.preventDefault();
      if (G.panel === 'settlement' && k === 'enter') { nextDay(); return; }
      if (G.panel === 'shop' && k === 'enter') { sellBasket(); return; }
      if (!G.panel) pressAction();
    } else if (k === 'l') doAction('log');
    else if (k === 'b') doAction('shop');
    else if (k === 'h' || k === '?') doAction('help');
    else if (k === 'm') doAction('mute');
    else if (k === 'p') G.paused = !G.paused;
    else if (k === 'r') restartDay();
    else if (k === 'escape') G.panel = null;
    else if (G.panel === 'shop' && ['1', '2', '3', '4'].includes(k)) {
      buy(LT.UPGRADES[Number(k) - 1].id);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') releaseAction();
  });

  // ---- screenshot staging --------------------------------------------------
  // Deterministic scenes rendered through the real game code: same state a
  // player would reach, frozen at a flattering moment.
  function stageCatch(id, weight, value, phase) {
    const sp = LT.SPECIES.find((s) => s.id === id);
    return { species: sp, weight, value, phase };
  }
  function stageShot(name) {
    G.time = 2.4;
    if (name === 'dawn') {
      G.dayT = 0.03; G.coins = 34;
      G.catches = [stageCatch('mullet', 0.92, 36, 'Dawn'), stageCatch('sprat', 0.34, 5, 'Dawn'),
        stageCatch('bass', 1.86, 64, 'Dawn')];
      G.basketCount = 3;
      G.state = 'wait'; G.bobberOut = true; G.castZone = 'mid';
      G.bobber = { x: 872, y: G.waterY(872) };
      G.shadowFish = [
        { x: 806, y: G.bobber.y + 30, dir: 1, len: 96, ph: 1.2, sp: 3, seek: true },
        { x: 1030, y: 592, dir: -1, len: 70, ph: 4, sp: 1, seek: false },
        { x: 640, y: 628, dir: 1, len: 58, ph: 2, sp: 0, seek: false },
      ];
      say('🌅 First light on the harbour', 'Red mullet feed at dawn — cast the channel.', 99);
      G.hint = '👀 Watch the bobber… little dips are nibbles, wait for the plunge';
    } else if (name === 'hook') {
      G.dayT = 0.42; G.coins = 58;
      G.catches = [stageCatch('mackerel', 0.74, 17, 'Morning'), stageCatch('bass', 2.1, 72, 'Morning'),
        stageCatch('mullet', 1.05, 41, 'Dawn'), stageCatch('sprat', 0.41, 6, 'Morning')];
      G.basketCount = 4;
      G.state = 'fight'; G.reeling = true; G.rodBend = 0.68;
      const sp = LT.SPECIES.find((s) => s.id === 'bass');
      G.fish = { species: sp, weight: 2.64, value: 91, phase: 'Midday', dist: 0.52,
        tension: 68, surgeT: 9, surging: false, surgeLeft: 0, breakT: 0, slackT: 0, leapPh: 0.4 };
      G.fishPos = { x: 796, y: G.waterY(796) - 58, angle: -0.42, len: 148 };
      G.shadowFish = [{ x: 1010, y: 606, dir: -1, len: 76, ph: 3, sp: 1, seek: false }];
      splash(850, G.waterY(850), 30);
      say('🎣 Hooked!', 'Sea Bass — hold to reel, release to ease.', 99);
      G.hint = '💪 Hold Space / mouse to reel · release to ease · red snaps the line';
    } else if (name === 'log') {
      G.dayT = 0.58; G.coins = 96; G.earnedToday = 88;
      G.catches = [
        stageCatch('mullet', 0.92, 36, 'Dawn'), stageCatch('koi', 1.48, 238, 'Dawn'),
        stageCatch('mackerel', 0.74, 17, 'Morning'), stageCatch('bass', 2.1, 72, 'Morning'),
        stageCatch('bream', 1.62, 86, 'Midday'), stageCatch('sprat', 0.41, 6, 'Midday'),
        stageCatch('bass', 1.34, 46, 'Afternoon'),
      ];
      G.basketCount = 5;
      G.state = 'fight'; G.rodBend = 0.45;
      const sp = LT.SPECIES.find((s) => s.id === 'bream');
      G.fish = { species: sp, weight: 1.9, value: 99, phase: 'Afternoon', dist: 0.3,
        tension: 45, surgeT: 9, surging: false, surgeLeft: 0, breakT: 0, slackT: 0, leapPh: 1 };
      G.fishPos = { x: 560, y: G.waterY(560) - 40, angle: -0.3, len: 122 };
      G.panel = 'log';
      splash(610, G.waterY(610), 20);
      G.hint = '📖 Every catch weighed and priced · Esc closes the panel';
    } else if (name === 'dusk') {
      G.dayT = 0.985; G.coins = 142; G.earnedToday = 214;
      G.upgrades = { rod: 1, line: 1, bait: 1, lantern: 2 };
      G.catches = [
        stageCatch('mullet', 0.92, 36, 'Dawn'), stageCatch('bass', 2.1, 72, 'Morning'),
        stageCatch('bream', 1.62, 86, 'Midday'), stageCatch('moonfish', 2.24, 286, 'Dusk'),
        stageCatch('lantern', 1.1, 182, 'Dusk'),
      ];
      G.basketCount = 2;
      G.state = 'fight'; G.rodBend = 0.5;
      const sp = LT.SPECIES.find((s) => s.id === 'lantern');
      G.fish = { species: sp, weight: 1.32, value: 218, phase: 'Dusk', dist: 0.24,
        tension: 52, surgeT: 9, surging: false, surgeLeft: 0, breakT: 0, slackT: 0, leapPh: 2 };
      G.fishPos = { x: 512, y: G.waterY(512) - 44, angle: -0.35, len: 116 };
      G.panel = 'settlement';
      splash(565, G.waterY(565), 22);
      G.hint = '🌇 Sell the basket, upgrade the lantern, start a new dawn';
    }
  }

  // ---- main loop -----------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.paused && !G.shotMode) update(dt);
    else if (G.shotMode) { /* frozen staged scene; render only */ }
    LT.Render.draw(ctx, G);
    requestAnimationFrame(frame);
  }

  if (shot) { document.body.classList.add('shot'); stageShot(shot); }
  else {
    say('🏮 Lantern Tide', 'Hold Space to charge your first cast of the day.', 4.5);
  }
  requestAnimationFrame(frame);

  // Exposed for smoke tests and curious harbour folk.
  window.LanternTide = { G, update, pressAction, releaseAction, startCharge, releaseCast, hookFish, sellBasket, buy, nextDay, doAction, seed };

  // ?selftest=1 drives a full cast→bite→hook→fight→catch synchronously and
  // writes the result into the DOM (used by headless verification).
  if (params.get('selftest')) {
    const log = [];
    const step = (secs, fn) => {
      const n = Math.round(secs / (1 / 60));
      for (let i = 0; i < n; i++) { if (fn) fn(); update(1 / 60); }
    };
    try {
      G.aimX = 860;
      pressAction();                       // start charging
      step(0.62);                          // ~57 power
      log.push('power=' + G.power.toFixed(0));
      releaseAction();                     // cast
      step(1.0);
      log.push('afterCast=' + G.state);
      let guard = 0;
      while (G.state === 'wait' && guard++ < 60 * 20) update(1 / 60);
      log.push('biteState=' + G.state);
      pressAction();                       // hook
      log.push('fightState=' + G.state + ' fish=' + (G.fish ? G.fish.species.name : 'none'));
      guard = 0;
      while (G.state === 'fight' && guard++ < 60 * 90) {
        G.reeling = G.fish.tension < G.lineCapacity() * 0.62 && !G.fish.surging;
        update(1 / 60);
      }
      log.push('afterFight=' + G.state + ' catches=' + G.catches.length +
        ' basket=' + G.basketValue());
      pressAction();                       // dismiss catch card
      doAction('shop'); sellBasket(); doAction('close');
      log.push('afterSell coins=' + G.coins + ' basketCount=' + G.basketCount);
      buy('bait');
      log.push('baitLevel=' + G.upgrades.bait + ' coins=' + G.coins);
      log.push('SELFTEST ' + (G.catches.length >= 1 && G.state === 'aim' ? 'PASS' : 'FAIL'));
    } catch (err) {
      log.push('SELFTEST ERROR ' + err.message);
    }
    const el = document.createElement('pre');
    el.id = 'selftest-result';
    el.textContent = log.join('\n');
    document.body.appendChild(el);
    document.title = log[log.length - 1];
  }
})();
