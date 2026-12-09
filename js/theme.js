/*
  THEME FILE
  ----------
  The look and flavour: names, colours and the cave biomes the title screen
  sinks through. Code reads it from window.THEME.
*/
window.THEME = {
  gameTitle: 'MINED',
  subtitle: 'an 8-bit mining game',
  tagline: 'Name the rare stuff. Drill deeper. Strike it rich.',

  colors: {
    players: ['#3d8bff', '#ff4d6d'],   // suit colour of Player 1 and Player 2
    explorerHelmet: '#ffd23f',
    explorerSkin: '#f1c27d'
  },

  // Biomes from the surface downward. `from` = depth in meters where it starts.
  //   rock:  4 shades for solid rock, darkest to lightest
  //   cave:  3 shades for the cave walls in the background (parallax)
  //   speck: glints in the rock / dust colour
  //   darkness: 0 = daylight, 1 = pitch black outside the lamp light
  layers: [
    { name: 'Topsoil', from: 0, darkness: 0.25,
      rock: ['#3b2415', '#5e3d22', '#7a5230', '#a07a4e'], cave: ['#140b06', '#22150c', '#2e1d12'], speck: '#c9a06a' },
    { name: 'Clay & Gravel', from: 40, darkness: 0.4,
      rock: ['#4a2c1c', '#7d5236', '#9a6b4a', '#c4a07c'], cave: ['#170e09', '#26180f', '#342216'], speck: '#e8c9a0' },
    { name: 'Limestone Caves', from: 100, darkness: 0.5,
      rock: ['#4a463e', '#7f786c', '#a9a296', '#d8d2c4'], cave: ['#12110d', '#1f1d18', '#2c2a23'], speck: '#f4f0e4' },
    { name: 'Granite Depths', from: 180, darkness: 0.62,
      rock: ['#24212b', '#3f3b47', '#5e5a68', '#8c8898'], cave: ['#0e0c12', '#18151e', '#221e2a'], speck: '#d9a8c4' },
    { name: 'Crystal Caverns', from: 280, darkness: 0.6,
      rock: ['#16123a', '#262052', '#38316e', '#5a50a6'], cave: ['#08061a', '#110e2a', '#1b163c'], speck: '#9be7ff' },
    { name: 'Magma Veins', from: 400, darkness: 0.62,
      rock: ['#1c0a07', '#33130f', '#4f1f18', '#73301f'], cave: ['#0c0403', '#160807', '#220d0a'], speck: '#ff7a2f' },
    { name: 'Ancient Vault', from: 550, darkness: 0.72,
      rock: ['#061010', '#0e1d1c', '#1a302e', '#2c4a46'], cave: ['#030807', '#07100f', '#0c1918'], speck: '#5effc8' }
  ]
};
