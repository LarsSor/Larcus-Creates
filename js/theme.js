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
  tagline: 'Name the rare stuff. Drill deeper. Strike it rich.',

  // The world is drawn as chunky pixel art. targetHeight = how many big
  // pixels tall the screen is (smaller number = chunkier pixels).
  pixel: { targetHeight: 420, minWidth: 180 },

  // Where your cage sits on screen: 0 = top, 1 = bottom of the open area.
  // The cage stays put and the world rushes past it.
  camera: { focusY: 0.45 },

  // How rare an answer is, from Coal (everyone says it) to Diamond (almost
  // nobody thinks of it): the points each one scores (no answer scores 0),
  // and how many meters it drops your cage.
  rarity: [
    { name: 'Coal',    color: '#a8a8a8', points: 10,  meters: 22 },
    { name: 'Copper',  color: '#e08a4a', points: 30,  meters: 40 },
    { name: 'Silver',  color: '#dfe6ee', points: 50,  meters: 60 },
    { name: 'Gold',    color: '#ffd23f', points: 75,  meters: 85 },
    { name: 'Diamond', color: '#8ff6ff', points: 100, meters: 115 }
  ],

  // Seconds to type an answer, and how long both answers stay on screen.
  round: { seconds: 30 },

  // Between prompts: the rarity show, the lever, then a slow, smooth ride down.
  transition: {
    stagger: 0.35,      // seconds between the two players' rarity bursts
    showSeconds: 2.4,   // how long a rarity burst stays up
    leverAfter: 1.1,    // when the miners reach for their levers
    dropAfter: 1.6,     // when the cages start moving
    dropBase: 1.7,      // the ride takes dropBase + dropPerMeter * meters seconds...
    dropPerMeter: 0.014,
    dropMin: 2.0,       // ...but never less than this
    dropMax: 3.6,       // ...or more than this
    startDepth: 12,     // meters the cages go down during the countdown, so the first tunnel is underground
    settle: 0.5         // a breather after landing, before the next prompt
  },

  // Extra meters on top of the rarity drop.
  dig: {
    streakBonus: 5,    // per valid answer in a row...
    streakCap: 5,      // ...up to this many
    quickBonus: 10,     // for answering quickly
    quickSeconds: 6,   // "quickly" means within this many seconds
    // When the round's clock runs out the mine comes down. Cashing out means hauling
    // your ore back to the cage, at this many veins' worth of tunnel per second, so
    // the deeper you are the earlier you have to leave (Coal ~1 s, Gold ~3.5 s).
    carryPace: 1.1
  },


  world: {
    pxPerMeter: 3,         // pixels per meter of depth
    foeSpacing: [40, 70],  // meters between creatures in the tunnels joining the shafts
    darkDepth: 25,         // meters below the grass where it is fully dark
    maxDark: 0.8,          // how dark the deep is (0 = not at all, 1 = pitch black)
    lantern: 64            // size of the lantern on your mouse, in pixels
  },

  words: {
    wrong: 'Not in the mine!',
    unit: 'm',
    scoreName: 'Points',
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
  // features: decorations. In the rock: roots, bones, fossils. In the caves:
  //           stalactites, stalagmites, icicles, mushrooms, giantShrooms,
  //           glowworms, crystals, ruins, hoard (piles of gold), stars.
  // glow / glowKind: glowing things in the rock (moss, crystal, magma, gold, rune).
  // pool: what lies on the cave floors (water, ice, lava or none). wet: more of it.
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
      name: 'Fossil Beds', from: 40, top: '#b08a5a', bottom: '#8a6640', speck: '#e8d6a8',
      rock: ['#4d3720', '#8a6640', '#b08a5a', '#e8d6a8'], cave: ['#1a120a', '#2a1d10', '#3a2a18'], darkness: 0.38,
      features: ['fossils', 'stalactites'], pool: 'water',
      minerals: [
        { name: 'Copper', color: '#d9853b', value: 10, weight: 4 },
        { name: 'Iron', color: '#b8705f', value: 15, weight: 3 },
        { name: 'Amber', color: '#ffb02e', value: 25, weight: 2 }
      ],
      creatures: ['moleRat', 'boneCrawler']
    },
    {
      name: 'Glowworm Grotto', from: 95, top: '#5f7470', bottom: '#43574f', speck: '#a8d8cc',
      rock: ['#1c2826', '#3a4c48', '#5f7470', '#a8d8cc'], cave: ['#06100f', '#0c1a19', '#132624'], darkness: 0.55,
      features: ['glowworms', 'stalactites', 'stalagmites'], pool: 'water', wet: true,
      glow: '#7ff6ff',
      minerals: [
        { name: 'Iron', color: '#b8705f', value: 15, weight: 3 },
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 4 },
        { name: 'Pearl', color: '#f6efe2', value: 40, weight: 2 }
      ],
      creatures: ['caveBat', 'glowEel']
    },
    {
      name: 'Mushroom Forest', from: 170, top: '#5e4560', bottom: '#43304a', speck: '#ffb3ec',
      rock: ['#201526', '#3e2c45', '#5e4560', '#a07aa6'], cave: ['#0c0710', '#160e1c', '#211628'], darkness: 0.6,
      features: ['giantShrooms', 'mushrooms'], pool: 'water',
      glow: '#ff6bd5', glowKind: 'moss',
      minerals: [
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 3 },
        { name: 'Amethyst', color: '#a66bff', value: 45, weight: 3 },
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 2 }
      ],
      creatures: ['shroomling', 'tunnelBeetle']
    },
    {
      name: 'Frozen Depths', from: 260, top: '#8fb4cf', bottom: '#5f86a6', speck: '#ffffff',
      rock: ['#24384a', '#4c6c88', '#8fb4cf', '#e6f6ff'], cave: ['#08121c', '#0f1e2c', '#182c3e'], darkness: 0.5,
      features: ['icicles', 'stalagmites'], pool: 'ice',
      glow: '#bff4ff', glowKind: 'crystal',
      minerals: [
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 3 },
        { name: 'Aquamarine', color: '#5ff0e0', value: 80, weight: 3 },
        { name: 'Sapphire', color: '#3d7bff', value: 110, weight: 2 }
      ],
      creatures: ['frostBat', 'iceGolem']
    },
    {
      name: 'Crystal Geode', from: 360, top: '#3b3570', bottom: '#2a2452', speck: '#9be7ff',
      rock: ['#16123a', '#262052', '#38316e', '#5a50a6'], cave: ['#08061a', '#110e2a', '#1b163c'], darkness: 0.6,
      features: ['crystals', 'stalactites'], pool: 'water',
      glow: '#9be7ff', glowKind: 'crystal',
      minerals: [
        { name: 'Emerald', color: '#2ee68a', value: 85, weight: 3 },
        { name: 'Sapphire', color: '#3d7bff', value: 110, weight: 3 },
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 2 }
      ],
      creatures: ['crystalSpider', 'rockGolem']
    },
    {
      name: 'Lost City', from: 470, top: '#5c5a48', bottom: '#3e3c30', speck: '#5effc8',
      rock: ['#1a1914', '#33322a', '#5c5a48', '#8c8a70'], cave: ['#070706', '#100f0c', '#1a1914'], darkness: 0.66,
      features: ['ruins', 'bones'], pool: 'water',
      glow: '#5effc8', glowKind: 'rune',
      minerals: [
        { name: 'Emerald', color: '#2ee68a', value: 85, weight: 3 },
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 3 },
        { name: 'Ancient Coin', color: '#e8b64a', value: 150, weight: 2 }
      ],
      creatures: ['vaultGuardian', 'crystalSpider']
    },
    {
      name: 'Magma Veins', from: 580, top: '#4a1f1a', bottom: '#2e1210', speck: '#ff7a2f',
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
      name: "Dragon's Hoard", from: 700, top: '#3a2418', bottom: '#24150e', speck: '#7a5a26',
      rock: ['#140a06', '#24150e', '#3a2418', '#6a4422'], cave: ['#0a0503', '#140a06', '#1f120a'], darkness: 0.64,
      features: ['hoard', 'bones', 'stalagmites'], pool: 'none',
      glow: '#ffd23f', glowKind: 'gold',
      minerals: [
        { name: 'Diamond', color: '#e8fbff', value: 200, weight: 3 },
        { name: 'Fire Opal', color: '#ff9a3d', value: 170, weight: 2 },
        { name: 'Starstone', color: '#fff36b', value: 320, weight: 1 }
      ],
      creatures: ['hoardDrake', 'magmaWorm']
    },
    {
      name: 'Starfall Abyss', from: 850, top: '#221a3a', bottom: '#120c22', speck: '#c9a6ff',
      rock: ['#08051a', '#140e2a', '#221a3a', '#3c2e66'], cave: ['#020108', '#06040f', '#0c0818'], darkness: 0.74,
      features: ['stars', 'crystals'], pool: 'water',
      glow: '#c9a6ff', glowKind: 'rune',
      minerals: [
        { name: 'Starstone', color: '#fff36b', value: 320, weight: 3 },
        { name: 'Aurorite', color: '#6bffea', value: 500, weight: 2 },
        { name: 'Voidstone', color: '#b06bff', value: 700, weight: 1 }
      ],
      creatures: ['voidWisp', 'vaultGuardian']
    }
  ],

  // Creatures. Some roam the caves; one waits in each tunnel that joins the
  // two shafts, and the first explorer to drop past it defeats it (just for show).
  // `shape` picks the pixel sprite: blob, bug, bat, golem, spider or worm.
  // `size` 2 draws it twice as big.
  creatures: {
    moleRat:       { name: 'Mole Rat',       shape: 'blob',   color: '#8d6e63', reward: 15,  size: 1 },
    tunnelBeetle:  { name: 'Tunnel Beetle',  shape: 'bug',    color: '#3e9d5f', reward: 25,  size: 1 },
    caveBat:       { name: 'Cave Bat',       shape: 'bat',    color: '#7a65a6', reward: 40,  size: 1 },
    rockGolem:     { name: 'Rock Golem',     shape: 'golem',  color: '#8a8a8a', reward: 70,  size: 1 },
    crystalSpider: { name: 'Crystal Spider', shape: 'spider', color: '#7fe3ff', reward: 100, size: 1, glow: true },
    magmaWorm:     { name: 'Magma Worm',     shape: 'worm',   color: '#ff5a1f', reward: 150, size: 1, glow: true },
    vaultGuardian: { name: 'Vault Guardian', shape: 'golem',  color: '#3fd6a8', reward: 250, size: 2, glow: true },
    boneCrawler:   { name: 'Bone Crawler',   shape: 'bug',    color: '#e8dcc0', reward: 20,  size: 1 },
    glowEel:       { name: 'Glow Eel',       shape: 'worm',   color: '#7ff6ff', reward: 35,  size: 1, glow: true },
    shroomling:    { name: 'Shroomling',     shape: 'blob',   color: '#ff6bd5', reward: 45,  size: 1, glow: true },
    frostBat:      { name: 'Frost Bat',      shape: 'bat',    color: '#bff4ff', reward: 60,  size: 1 },
    iceGolem:      { name: 'Ice Golem',      shape: 'golem',  color: '#9fd8ff', reward: 80,  size: 1, glow: true },
    hoardDrake:    { name: 'Hoard Drake',    shape: 'worm',   color: '#ffd23f', reward: 300, size: 2, glow: true },
    voidWisp:      { name: 'Void Wisp',      shape: 'bat',    color: '#c9a6ff', reward: 400, size: 1, glow: true }
  }
};
