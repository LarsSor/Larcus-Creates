/*
  THEME FILE
  ----------
  Everything about the *look and flavour* of the game lives here:
  names, colours, layers, minerals, creatures and how fast you dig.
  The game logic (js/game.js) only reads from window.THEME, so to make a
  brand new theme (space, ocean, jungle...), copy this file, change the
  values, and load your copy in index.html instead of this one.
*/
window.THEME = {
  id: 'mining',
  gameTitle: 'Deep Delve',
  tagline: 'Answer fast. Drill deep. Strike it rich.',

  // How many meters of the mine you can see on screen at once.
  metersOnScreen: 55,

  // Digging rules: meters gained for each correct answer.
  dig: {
    base: 14,          // every correct answer
    streakBonus: 4,    // extra meters per answer in a row...
    streakCap: 5,      // ...up to this many
    quickBonus: 6,     // extra meters if you answer quickly
    quickSeconds: 3    // "quickly" means within this many seconds
  },
  creatureChance: 0.3, // chance of meeting a creature on each correct answer

  words: {
    correct: 'Drilled!',
    wrong: 'Drill jammed!',
    unit: 'm',
    scoreName: 'Loot',
    depthName: 'Depth',
    go: 'DIG!'
  },

  colors: {
    sky: ['#79c3ff', '#d7f1ff'],
    grass: '#4caf50',
    shaft: 'rgba(8,5,3,0.6)',
    beam: '#8b5a2b',
    rope: '#d8c49a',
    explorerSuit: '#ff8a3d',
    explorerHelmet: '#ffd23f',
    explorerSkin: '#f1c27d',
    drill: '#c3ccd6',
    lamp: 'rgba(255,236,170,0.35)'
  },

  // Layers from the surface downward. `from` is the depth in meters where
  // the layer starts. Deeper layers have rarer, more valuable minerals.
  layers: [
    {
      name: 'Topsoil', from: 0, top: '#7a5230', bottom: '#5e3d22', speck: '#a07a4e',
      minerals: [
        { name: 'Coal', color: '#2b2b2b', value: 5, weight: 6 },
        { name: 'Copper', color: '#d9853b', value: 10, weight: 3 }
      ],
      creatures: ['moleRat']
    },
    {
      name: 'Clay & Gravel', from: 40, top: '#9a6b4a', bottom: '#7d5236', speck: '#c4a07c',
      minerals: [
        { name: 'Copper', color: '#d9853b', value: 10, weight: 4 },
        { name: 'Iron', color: '#a9645a', value: 15, weight: 4 },
        { name: 'Quartz', color: '#f2f2f2', value: 20, weight: 2 }
      ],
      creatures: ['moleRat', 'tunnelBeetle']
    },
    {
      name: 'Limestone Caves', from: 100, top: '#a9a296', bottom: '#7f786c', speck: '#d8d2c4',
      minerals: [
        { name: 'Iron', color: '#a9645a', value: 15, weight: 3 },
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 4 },
        { name: 'Amethyst', color: '#a66bff', value: 45, weight: 2 }
      ],
      creatures: ['tunnelBeetle', 'caveBat']
    },
    {
      name: 'Granite Depths', from: 180, top: '#6e6a75', bottom: '#4b4752', speck: '#c9a3b8',
      minerals: [
        { name: 'Silver', color: '#dfe6ee', value: 30, weight: 3 },
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 4 },
        { name: 'Emerald', color: '#2ee68a', value: 85, weight: 2 }
      ],
      creatures: ['caveBat', 'rockGolem']
    },
    {
      name: 'Crystal Caverns', from: 280, top: '#3b3570', bottom: '#2a2452', speck: '#9be7ff',
      minerals: [
        { name: 'Gold', color: '#ffd23f', value: 60, weight: 3 },
        { name: 'Sapphire', color: '#3d7bff', value: 110, weight: 3 },
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 2 }
      ],
      creatures: ['crystalSpider', 'rockGolem']
    },
    {
      name: 'Magma Veins', from: 400, top: '#4a1f1a', bottom: '#2e1210', speck: '#ff7a2f',
      minerals: [
        { name: 'Ruby', color: '#ff3d5a', value: 130, weight: 3 },
        { name: 'Fire Opal', color: '#ff9a3d', value: 170, weight: 2 },
        { name: 'Diamond', color: '#e8fbff', value: 200, weight: 2 }
      ],
      creatures: ['magmaWorm']
    },
    {
      name: 'Ancient Vault', from: 550, top: '#1d2b2a', bottom: '#0f1a19', speck: '#5effc8',
      minerals: [
        { name: 'Diamond', color: '#e8fbff', value: 200, weight: 3 },
        { name: 'Starstone', color: '#fff36b', value: 320, weight: 2 },
        { name: 'Aurorite', color: '#6bffea', value: 500, weight: 1 }
      ],
      creatures: ['vaultGuardian', 'magmaWorm']
    }
  ],

  // Creatures your explorer fights automatically. `shape` picks how it is
  // drawn: blob, bug, bat, golem, spider or worm.
  creatures: {
    moleRat:       { name: 'Mole Rat',       shape: 'blob',   color: '#8d6e63', reward: 15 },
    tunnelBeetle:  { name: 'Tunnel Beetle',  shape: 'bug',    color: '#3e7d4f', reward: 25 },
    caveBat:       { name: 'Cave Bat',       shape: 'bat',    color: '#6a5596', reward: 40 },
    rockGolem:     { name: 'Rock Golem',     shape: 'golem',  color: '#8a8a8a', reward: 70 },
    crystalSpider: { name: 'Crystal Spider', shape: 'spider', color: '#7fe3ff', reward: 100 },
    magmaWorm:     { name: 'Magma Worm',     shape: 'worm',   color: '#ff5a1f', reward: 150 },
    vaultGuardian: { name: 'Vault Guardian', shape: 'golem',  color: '#3fd6a8', reward: 250 }
  }
};
