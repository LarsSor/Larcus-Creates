/*
  THEME FILE
  ----------
  Everything about the *look and flavour* of the game lives here:
  names, colours, layers, minerals, creatures, and how fast you drop.
  The game logic (js/game.js) only reads from window.THEME, so to make a
  brand new theme (space, ocean, jungle...), copy this file, change the
  values, and load your copy in index.html instead of this one.
*/
window.THEME = {
  id: 'mining',
  gameTitle: 'MINED',
  subtitle: 'an 8-bit mining game',
  tagline: 'Two mine shafts. One race to the bottom of the world. Answer fast and drop deep.',

  // The world is drawn as chunky pixel art. targetHeight = how many big
  // pixels tall the screen is (smaller number = chunkier pixels).
  pixel: { targetHeight: 230, minWidth: 150 },

  // Where your cage sits on screen: 0 = top, 1 = bottom of the open area.
  // The cage stays put and the world rushes past it.
  camera: { focusY: 0.36 },

  // Meters you drop for each correct answer.
  dig: {
    base: 30,          // every correct answer
    streakBonus: 5,    // extra meters per answer in a row...
    streakCap: 5,      // ...up to this many
    quickBonus: 10,    // extra meters if you answer quickly
    quickSeconds: 3    // "quickly" means within this many seconds
  },

  // The ride down: speeds up hard, then brakes to a stop (meters per second).
  dash: { accel: 180, maxSpeed: 160 },

  world: {
    pxPerMeter: 3,         // pixels per meter of depth
    oreSpacing: [7, 12],   // meters between ore chunks in the shaft walls
    foeSpacing: [40, 70],  // meters between creatures in the tunnels joining the shafts
    darkDepth: 25,         // meters below the grass where it is fully dark
    maxDark: 0.8,          // how dark the deep is (0 = not at all, 1 = pitch black)
    lantern: 64            // size of the lantern on your mouse, in pixels
  },

  words: {
    wrong: 'Rockfall!',
    unit: 'm',
    scoreName: 'Loot',
    depthName: 'Depth',
    go: 'DELVE!'
  },

  colors: {
    sky: ['#3d7fd6', '#bfe6ff'],
    mountain: '#5b6f9a',
    hill: '#3f7d4a',
    pine: '#1f5a33',
    grass: '#5cbf4f',
    grassDark: '#2f7d32',
    beam: '#8b5a2b',
    beamDark: '#5a3b1f',
    rope: '#d8c49a',
    rail: '#9aa1aa',
    water: '#2a6fbf',
    lava: '#ff6a1f',
    explorerHelmet: '#ffd23f',
    explorerSkin: '#f1c27d',
    players: ['#3d8bff', '#ff4d6d']
  },

  // Layers from the surface downward. `from` is the depth in meters where
  // the layer starts. Deeper layers have rarer, more valuable minerals.
  // rock / cave / darkness: palettes for the animated title screen (js/title.js).
  // features: decorations in the caves (roots, bones, stalactites,
  //           stalagmites, mushrooms, crystals, ruins).
  // glow / glowKind: glowing things in the rock (moss, crystal, magma, rune).
  // pool: what lies on the cave floors (water or lava).
  layers: [
    {
      name: 'Topsoil', from: 0, top: '#7a5230', bottom: '#5e3d22', speck: '#a07a4e',
      rock: ['#3b2415', '#5e3d22', '#7a5230', '#a07a4e'], cave: ['#140b06', '#22150c', '#2e1d12'], darkness: 0.25,
      features: ['roots', 'bones'], pool: 'water',
      minerals: [
        { name: 'Coal', color: '#2b2b2b', value: 5, weight: 6 },
        { name: 'Copper', color: '#d9853b', value: 10, weight: 3 }
      ],
      creatures: ['moleRat']
    },
    {
      name: 'Clay & Gravel', from: 45, top: '#9a6b4a', bottom: '#7d5236', speck: '#c4a07c',
      rock: ['#4a2c1c', '#7d5236', '#9a6b4a', '#c4a07c'], cave: ['#170e09', '#26180f', '#342216'], darkness: 0.4,
      features: ['stalactites', 'bones'], pool: 'water',
      minerals: [
        { name: 'Copper', color: '#d9853b', value: 10, weight: 4 },
        { name: 'Iron', color: '#b8705f', value: 15, weight: 4 },
        { name: 'Quartz', color: '#f2f2f2', value: 20, weight: 2 }
      ],
      creatures: ['moleRat', 'tunnelBeetle']
    },
    {
      name: 'Limestone Caves', from: 110, top: '#a9a296', bottom: '#7f786c', speck: '#d8d2c4',
      rock: ['#4a463e', '#7f786c', '#a9a296', '#d8d2c4'], cave: ['#12110d', '#1f1d18', '#2c2a23'], darkness: 0.5,
      features: ['stalactites', 'stalagmites'], pool: 'water',
      minerals: [
        { name: 'Iron', color: '#b8705f', value: 15, weight: 3 },
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 4 },
        { name: 'Amethyst', color: '#a66bff', value: 45, weight: 2 }
      ],
      creatures: ['tunnelBeetle', 'caveBat']
    },
    {
      name: 'Granite Depths', from: 200, top: '#6e6a75', bottom: '#4b4752', speck: '#c9a3b8',
      rock: ['#24212b', '#3f3b47', '#5e5a68', '#8c8898'], cave: ['#0e0c12', '#18151e', '#221e2a'], darkness: 0.62,
      features: ['stalactites', 'stalagmites', 'mushrooms'], pool: 'water',
      glow: '#9dff7a', glowKind: 'moss',
      minerals: [
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 3 },
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 4 },
        { name: 'Emerald', color: '#2ee68a', value: 85, weight: 2 }
      ],
      creatures: ['caveBat', 'rockGolem']
    },
    {
      name: 'Crystal Caverns', from: 320, top: '#3b3570', bottom: '#2a2452', speck: '#9be7ff',
      rock: ['#16123a', '#262052', '#38316e', '#5a50a6'], cave: ['#08061a', '#110e2a', '#1b163c'], darkness: 0.6,
      features: ['crystals', 'stalactites'], pool: 'water',
      glow: '#9be7ff', glowKind: 'crystal',
      minerals: [
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 3 },
        { name: 'Sapphire', color: '#3d7bff', value: 110, weight: 3 },
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 2 }
      ],
      creatures: ['crystalSpider', 'rockGolem']
    },
    {
      name: 'Magma Veins', from: 470, top: '#4a1f1a', bottom: '#2e1210', speck: '#ff7a2f',
      rock: ['#1c0a07', '#33130f', '#4f1f18', '#73301f'], cave: ['#0c0403', '#160807', '#220d0a'], darkness: 0.62,
      features: ['stalagmites'], pool: 'lava',
      glow: '#ff7a2f', glowKind: 'magma',
      minerals: [
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 3 },
        { name: 'Fire Opal', color: '#ff9a3d', value: 170, weight: 2 },
        { name: 'Diamond', color: '#e8fbff', value: 200, weight: 2 }
      ],
      creatures: ['magmaWorm']
    },
    {
      name: 'Ancient Vault', from: 650, top: '#1d2b2a', bottom: '#0f1a19', speck: '#5effc8',
      rock: ['#061010', '#0e1d1c', '#1a302e', '#2c4a46'], cave: ['#030807', '#07100f', '#0c1918'], darkness: 0.72,
      features: ['ruins', 'crystals'], pool: 'water',
      glow: '#5effc8', glowKind: 'rune',
      minerals: [
        { name: 'Diamond', color: '#e8fbff', value: 200, weight: 3 },
        { name: 'Starstone', color: '#fff36b', value: 320, weight: 2 },
        { name: 'Aurorite', color: '#6bffea', value: 500, weight: 1 }
      ],
      creatures: ['vaultGuardian', 'magmaWorm']
    }
  ],

  // Creatures. Some roam the caves; one waits in each tunnel that joins the
  // two shafts, and the first explorer to drop past it wins the reward.
  // `shape` picks the pixel sprite: blob, bug, bat, golem, spider or worm.
  // `size` 2 draws it twice as big.
  creatures: {
    moleRat:       { name: 'Mole Rat',       shape: 'blob',   color: '#8d6e63', reward: 15,  size: 1 },
    tunnelBeetle:  { name: 'Tunnel Beetle',  shape: 'bug',    color: '#3e9d5f', reward: 25,  size: 1 },
    caveBat:       { name: 'Cave Bat',       shape: 'bat',    color: '#7a65a6', reward: 40,  size: 1 },
    rockGolem:     { name: 'Rock Golem',     shape: 'golem',  color: '#8a8a8a', reward: 70,  size: 1 },
    crystalSpider: { name: 'Crystal Spider', shape: 'spider', color: '#7fe3ff', reward: 100, size: 1, glow: true },
    magmaWorm:     { name: 'Magma Worm',     shape: 'worm',   color: '#ff5a1f', reward: 150, size: 1, glow: true },
    vaultGuardian: { name: 'Vault Guardian', shape: 'golem',  color: '#3fd6a8', reward: 250, size: 2, glow: true }
  }
};
