// Lantern Tide — static data: species, upgrades, day palettes, seeded RNG.
(function () {
  'use strict';
  const LT = (window.LT = window.LT || {});

  LT.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  LT.lerp = (a, b, t) => a + (b - a) * t;

  // Deterministic RNG (mulberry32) so ?seed= replays the same harbour day.
  LT.makeRng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // zone: where it bites (cast distance) · time: when it feeds · fight: pull strength
  LT.SPECIES = [
    { id: 'sprat',    name: 'Harbour Sprat',  rarity: 1, minW: 0.1, maxW: 0.5,  valuePerKg: 14, zone: 'near', time: 'any',  spawn: 30, fight: 0.35, color: '#9fc6d8', belly: '#e8f4f8', stripe: '#5b8fa8', desc: 'Silver pennies of the pier.' },
    { id: 'mackerel', name: 'Mackerel',       rarity: 1, minW: 0.3, maxW: 1.1,  valuePerKg: 22, zone: 'mid',  time: 'day',  spawn: 24, fight: 0.55, color: '#3e7ea6', belly: '#dceef2', stripe: '#173f57', desc: 'Tiger stripes, endless energy.' },
    { id: 'mullet',   name: 'Red Mullet',     rarity: 2, minW: 0.4, maxW: 1.4,  valuePerKg: 38, zone: 'near', time: 'dawn', spawn: 14, fight: 0.6,  color: '#d96f4e', belly: '#f6cfae', stripe: '#a03d24', desc: 'Blushes pink at first light.' },
    { id: 'bass',     name: 'Sea Bass',       rarity: 2, minW: 0.8, maxW: 3.4,  valuePerKg: 34, zone: 'mid',  time: 'any',  spawn: 13, fight: 0.85, color: '#7d97a5', belly: '#eef3f0', stripe: '#43565f', desc: 'The harbour aristocrat.' },
    { id: 'bream',    name: 'Gilt-head Bream',rarity: 3, minW: 0.7, maxW: 2.6,  valuePerKg: 52, zone: 'mid',  time: 'dusk', spawn: 8,  fight: 0.8,  color: '#c9a24b', belly: '#f4e3b2', stripe: '#8a6a24', desc: 'A gold brow, a proud fight.' },
    { id: 'conger',   name: 'Conger Eel',     rarity: 3, minW: 1.5, maxW: 6.5,  valuePerKg: 30, zone: 'far',  time: 'dusk', spawn: 6,  fight: 1.25, color: '#4c6448', belly: '#b9c4a4', stripe: '#2c3d2a', desc: 'A rope of muscle from the deep.' },
    { id: 'ray',      name: 'Thornback Ray',  rarity: 3, minW: 1.2, maxW: 5.0,  valuePerKg: 36, zone: 'far',  time: 'day',  spawn: 6,  fight: 1.1,  color: '#8a7a5c', belly: '#e6dcc4', stripe: '#5d4f38', desc: 'A kite that flies underwater.' },
    { id: 'moonfish', name: 'Moonfish',       rarity: 4, minW: 1.0, maxW: 3.8,  valuePerKg: 85, zone: 'far',  time: 'dusk', spawn: 3.2, fight: 1.0, color: '#cfd8e6', belly: '#ffffff', stripe: '#8fa3c0', desc: 'It rises when the lamps are lit.' },
    { id: 'lantern',  name: 'Lanternfish',    rarity: 4, minW: 0.5, maxW: 1.8,  valuePerKg: 110, zone: 'far', time: 'dusk', spawn: 2.6, fight: 0.9, color: '#2e8f86', belly: '#b8f0e2', stripe: '#14524c', desc: 'Carries its own harbour light.', glow: true },
    { id: 'koi',      name: 'Golden Koi',     rarity: 5, minW: 0.9, maxW: 2.4,  valuePerKg: 160, zone: 'any', time: 'dawn', spawn: 1.2, fight: 1.15, color: '#f0a832', belly: '#ffe9b8', stripe: '#c46a12', desc: 'An escapee. Pure luck, pure gold.' },
    { id: 'boot',     name: 'Soggy Boot',     rarity: 1, minW: 0.6, maxW: 0.9,  valuePerKg: 2,  zone: 'any',  time: 'any',  spawn: 4,  fight: 0.2,  color: '#6b5138', belly: '#8a6d4c', stripe: '#453322', desc: 'Left foot. Again.', junk: true },
  ];

  LT.RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
  LT.RARITY_COLORS = ['', '#b8c4cc', '#7fd08a', '#6bb8e8', '#c99ae8', '#ffd970'];

  // Cast-distance zones, shallow to deep.
  LT.ZONES = [
    { id: 'near', name: 'Shallows', hint: 'small & quick' },
    { id: 'mid', name: 'Harbour channel', hint: 'honest fish' },
    { id: 'far', name: 'Deep water', hint: 'rare & strong' },
  ];

  // Each upgrade track: level 0 is what you start with; costs[i] buys level i+1.
  LT.UPGRADES = [
    { id: 'rod', name: 'Rod', icon: '🎣', costs: [40, 90, 180],
      tiers: ['Bamboo Rod', 'Glass Rod', 'Carbon Rod', 'Lantern Rod'],
      desc: ['Slow reel, small bite window', 'Faster reel, wider bite window', 'Quick reel, generous window', 'Feather-light, lightning hook'],
      reel: [0.16, 0.21, 0.27, 0.34], biteWindow: [0.85, 1.05, 1.25, 1.5] },
    { id: 'line', name: 'Line', icon: '🧵', costs: [35, 80, 160],
      tiers: ['Cotton Line', 'Nylon Line', 'Braided Line', 'Silksteel Line'],
      desc: ['Snaps if you bully it', 'Holds a honest fight', 'Forgives a surge or two', 'Nearly unbreakable'],
      capacity: [100, 130, 165, 210] },
    { id: 'bait', name: 'Bait', icon: '🪱', costs: [30, 75, 150],
      tiers: ['Bread Crust', 'Harbour Worms', 'Silver Lure', 'Moon Moth'],
      desc: ['Fish wander by eventually', 'Quicker bites', 'Quick bites, rarer fish', 'The harbour comes to you'],
      biteSpeed: [1, 1.35, 1.8, 2.4], rareBoost: [1, 1.2, 1.6, 2.2] },
    { id: 'lantern', name: 'Lantern', icon: '🏮', costs: [45, 100, 200],
      tiers: ['Candle Jar', 'Oil Lantern', 'Storm Lantern', 'Tide Lantern'],
      desc: ['A brave little flame', 'Dusk fish sell for more', 'Warm light, richer dusk', 'The whole pier glows gold'],
      duskBonus: [1, 1.25, 1.5, 1.9], glow: [0.35, 0.6, 0.85, 1.15] },
  ];

  // Sky/water palettes across the day. t: 0 = dawn, 1 = dusk.
  LT.PALETTES = [
    { t: 0.00, skyTop: '#2b3560', skyMid: '#a85d74', skyBot: '#f6a96b', waterTop: '#4a5f7d', waterBot: '#1c2c44', sun: '#ffd9a0', silhouette: '#232c47', cloud: '#f2c4b0' },
    { t: 0.18, skyTop: '#3d7ab5', skyMid: '#7fb8dd', skyBot: '#fde3ba', waterTop: '#2f7191', waterBot: '#163d55', sun: '#fff0c4', silhouette: '#2c4a63', cloud: '#ffffff' },
    { t: 0.45, skyTop: '#2a74bd', skyMid: '#74bce8', skyBot: '#dcf2f4', waterTop: '#1f7d8f', waterBot: '#0e475e', sun: '#fff7d6', silhouette: '#27506b', cloud: '#ffffff' },
    { t: 0.75, skyTop: '#3a639b', skyMid: '#c98a6b', skyBot: '#f9cf7d', waterTop: '#33627e', waterBot: '#173349', sun: '#ffe3a1', silhouette: '#26364f', cloud: '#f7d9b8' },
    { t: 1.00, skyTop: '#171e38', skyMid: '#6e3a5e', skyBot: '#f07f52', waterTop: '#2b3d5e', waterBot: '#101a2e', sun: '#ffb27a', silhouette: '#141c30', cloud: '#c98aa0' },
  ];

  LT.PHASES = [
    { until: 0.12, name: 'Dawn' }, { until: 0.35, name: 'Morning' },
    { until: 0.62, name: 'Midday' }, { until: 0.85, name: 'Afternoon' },
    { until: 1.01, name: 'Dusk' },
  ];
})();
