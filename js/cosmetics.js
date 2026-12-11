/*
  MINED - cosmetics: the Trading Post catalogue and your saved stash.

  Every answer you give earns one ore of its rarity (Coal, Copper, Silver,
  Gold, Diamond). Ores buy cosmetics for your miner and cage. The smelter
  trades 4 ores of one kind for 1 of the next, so nothing is out of reach.

  Items are drawn as tiny pixel sprites by js/game.js (window.MinedRig).
  Sprite rows are strings; each letter is a colour from that item's palette,
  '.' is see-through, and the colour 'RB' cycles through the rainbow.
  Prices are [ore tier, count]: tier 0 = Coal ... 4 = Diamond.

  Extras the drawing understands:
    frames (+ fps)   hats, faces, flags: animate through several sprites
    glint            hats, faces: a sparkle runs across it now and then
    glow             hats, faces, cages, pets: lights up the dark around you
    shimmer          outfits: the shirt flows through these colours
    sparkle          outfits: twinkling pixels on the shirt
    pulse, aura      cages: the frame breathes between two colourings; motes rise around it
    kind             trails: bubble, star, ember, coin, ghost, bolt
    text             titles: shown on your player card

  Rarity comes from the price (see rarity()): Common, Rare, Epic, Legendary, Mythic.
  The top items cost over a hundred Diamonds: days of play.
*/
window.Cosmetics = (function () {
  var KEY = 'mined.profile.v1';

  var CATS = [
    { id: 'hat', name: 'Hats' },
    { id: 'face', name: 'Faces' },
    { id: 'outfit', name: 'Outfits' },
    { id: 'cage', name: 'Cages' },
    { id: 'pet', name: 'Pets' },
    { id: 'trail', name: 'Trails' },
    { id: 'flag', name: 'Flags' },
    { id: 'title', name: 'Titles' }
  ];

  // Hats: 4 rows, 9 wide. The last row sits on the forehead; the first pokes up above the head.
  // Faces: replace rows 3-7 of the miner (3 hair+brow, 4 eye, 5 nose, 6 chin/beard, 7 collar).
  var ITEMS = [
    // ---- Hats ----
    { cat: 'hat', id: 'helmet', name: 'Miner\'s Helmet', price: null, desc: 'Trusty lamp included.',
      rows: ['.........', '...yyy...', '..yyyyyL.', '.YYYYYYYY'], pal: { y: '#ffd23f', Y: '#b8961d', L: '#fff6c0' } },
    { cat: 'hat', id: 'beanie', name: 'Bobble Beanie', price: [0, 6], desc: 'Warm ears, deep shafts.',
      rows: ['....w....', '...rrr...', '..rrrrr..', '..RRRRR..'], pal: { r: '#e04848', R: '#a02c2c', w: '#ffffff' } },
    { cat: 'hat', id: 'party', name: 'Party Hat', price: [1, 4], desc: 'Every drop is a celebration.',
      rows: ['....y....', '....r....', '...rbr...', '..brbrb..'], pal: { r: '#ff4d9d', b: '#4dc3ff', y: '#ffe24d' } },
    { cat: 'hat', id: 'cowboy', name: 'Prospector Hat', price: [1, 5], desc: 'Gold rush energy.',
      rows: ['...bbb...', '..bbbbb..', '..BBBBB..', 'bbbbbbbbb'], pal: { b: '#a0703a', B: '#4a2e16' } },
    { cat: 'hat', id: 'tophat', name: 'Top Hat', price: [2, 3], desc: 'A gentleman of the deep.',
      rows: ['..kkkkk..', '..kkkkk..', '..rrrrr..', '.kkkkkkk.'], pal: { k: '#1d1a22', r: '#c0283c' } },
    { cat: 'hat', id: 'viking', name: 'Viking Helm', price: [2, 4], desc: 'Raid the Dragon\'s Hoard.',
      rows: ['w.......w', 'w.ggggg.w', '.wgggggw.', '.GGGGGGG.'], pal: { g: '#9aa1aa', G: '#5d636b', w: '#f1e6c8' } },
    { cat: 'hat', id: 'wizard', name: 'Wizard Hat', price: [3, 3], desc: 'Knows every rare answer.',
      rows: ['.....p...', '....ppp..', '...ppspp.', '.PPPPPPPP'], pal: { p: '#5a3dc9', P: '#3d2a8f', s: '#ffe24d' } },
    { cat: 'hat', id: 'crown', name: 'Crown', price: [4, 3], desc: 'Ruler of the Starfall Abyss.',
      rows: ['..y.y.y..', '..yyyyy..', '..yrygy..', '..yyyyy..'], pal: { y: '#ffd23f', r: '#ff3d5a', g: '#2ee68a' } },
    { cat: 'hat', id: 'chef', name: 'Chef\'s Toque', price: [2, 6], desc: 'Cooks up a rare answer.',
      rows: ['..wwwww..', '.wwwwwww.', '..wwwww..', '..WWWWW..'], pal: { w: '#ffffff', W: '#d6d6d6' } },
    { cat: 'hat', id: 'pirate', name: 'Captain\'s Hat', price: [3, 5], desc: 'X marks the vein.',
      rows: ['.........', '..kkkkk..', '.kkkwkkk.', 'kkkkkkkkk'], pal: { k: '#1d1a22', w: '#ffffff' } },
    { cat: 'hat', id: 'glowhelm', name: 'Glowstone Helmet', price: [4, 12], desc: 'A lamp of living crystal.', glow: '#7fe3ff',
      rows: ['.........', '...ccc...', '..ccccWc.', '.CCCCCCCC'], pal: { c: '#3a3f4a', C: '#262a33', W: '#9ff3ff' } },
    { cat: 'hat', id: 'halo', name: 'Halo', price: [4, 20], desc: 'Never once caved in. Allegedly.', glow: '#fff3a0', fps: 2,
      frames: [['..yyyyy..', '.y.....y.', '..yyyyy..', '.........', '..hhhhh..'],
               ['.........', '..yyyyy..', '.y.....y.', '..yyyyy..', '..hhhhh..']], pal: { y: '#fff3a0', h: '#6b4226' } },
    { cat: 'hat', id: 'antlers', name: 'Crystal Antlers', price: [4, 30], desc: 'Grown in the geode.', glow: '#c9a6ff', glint: true,
      rows: ['p.p...p.p', '.pp...pp.', '..p...p..', '..hhhhh..'], pal: { p: '#c9a6ff', h: '#6b4226' } },
    { cat: 'hat', id: 'embercrown', name: 'Crown of Embers', price: [4, 45], desc: 'Forged in the Magma Veins. Still burning.', glow: '#ff7a2e', fps: 7,
      frames: [['.r..o..r.', '.ro.y.or.', '..oyyyo..', '.yyyyyyy.'], ['..r..r...', '.o.oyo.o.', '.royyyor.', '.yyyyyyy.']],
      pal: { r: '#ff3d1f', o: '#ff8a1f', y: '#ffd23f' } },
    { cat: 'hat', id: 'diamondcrown', name: 'Diamond Crown', price: [4, 70], desc: 'Every stone a Diamond answer.', glint: true,
      rows: ['.c.c.c.c.', '.ccccccc.', '.cWcBcWc.', '.ccccccc.'], pal: { c: '#9ff3ff', W: '#ffffff', B: '#3d7bff' } },
    { cat: 'hat', id: 'starcrown', name: 'Starfall Crown', price: [4, 140], desc: 'Mythic. A crown of falling stars.', glow: '#ffffff', glint: true, fps: 4,
      frames: [['R...R...R', '.R.RRR.R.', '..RRRRR..', '.YYYYYYY.'], ['..R...R..', 'R..RRR..R', '..RRRRR..', '.YYYYYYY.']],
      pal: { R: 'RB', Y: '#ffd23f' } },

    // ---- Faces ----
    { cat: 'face', id: 'beard', name: 'Short Beard', price: null, desc: 'The classic.', rows: {} },
    { cat: 'face', id: 'shaven', name: 'Clean Shaven', price: null, desc: 'Fresh from the surface.', rows: { 6: '...sss...' } },
    { cat: 'face', id: 'moustache', name: 'Moustache', price: [0, 6], desc: 'Twirl-ready.', rows: { 5: '..sshhhs.', 6: '...sss...' } },
    { cat: 'face', id: 'shades', name: 'Shades', price: [1, 4], desc: 'Too cool for the dark.', rows: { 4: '..hskkkk.' } },
    { cat: 'face', id: 'goggles', name: 'Goggles', price: [2, 3], desc: 'Keeps the crystal dust out.',
      rows: { 3: '..GGGGG..', 4: '..GgGgG..' }, pal: { G: '#5d636b', g: '#7fe3ff' } },
    { cat: 'face', id: 'bigbeard', name: 'Mighty Beard', price: [3, 2], desc: 'Grown over many layers.',
      rows: { 5: '..shhhhs.', 6: '..hhhhhh.', 7: '..chhhcc.' } },
    { cat: 'face', id: 'monocle', name: 'Monocle', price: [3, 6], desc: 'Most distinguished.',
      rows: { 4: '..hssgkg.', 5: '..ssssgs.' }, pal: { g: '#ffd23f' } },
    { cat: 'face', id: 'warpaint', name: 'War Paint', price: [4, 8], desc: 'Ready for ranked.',
      rows: { 3: '..hrsrs..', 4: '..hsrsk..', 5: '..rsrsss.' }, pal: { r: '#d63a2f' } },
    { cat: 'face', id: 'visor', name: 'Laser Visor', price: [4, 35], desc: 'Scans the rock for rare ore.', glow: '#ff4a3a', fps: 8,
      frames: [{ 4: '..kkkkRk.' }, { 4: '..kkkRkk.' }, { 4: '..kkRkkk.' }, { 4: '..kkkRkk.' }], pal: { R: '#ff2a2a', k: '#1d1a22' } },
    { cat: 'face', id: 'goldbeard', name: 'Golden Beard', price: [4, 55], desc: 'Grown from pure gold dust.', glint: true,
      rows: { 5: '..sggggs.', 6: '..gGgggg.', 7: '..cgggcc.' }, pal: { g: '#ffd23f', G: '#fff3a0' } },
    { cat: 'face', id: 'voideyes', name: 'Void Eyes', price: [4, 120], desc: 'Mythic. They have seen the bottom.', glow: '#b07cff', fps: 3,
      frames: [{ 4: '..hsssVv.' }, { 4: '..hsssVvv' }], pal: { V: '#e6ccff', v: '#8a4dff' } },

    // ---- Outfits (shirt colour) ----
    { cat: 'outfit', id: 'team', name: 'Team Colours', price: null, desc: 'Blue or red, like your side.' },
    { cat: 'outfit', id: 'forest', name: 'Forest Green', price: [0, 8], desc: 'Smells like pine.', color: '#3e9d5f' },
    { cat: 'outfit', id: 'midnight', name: 'Midnight', price: [1, 5], desc: 'For deep-night digs.', color: '#34407a' },
    { cat: 'outfit', id: 'sunset', name: 'Sunset Orange', price: [1, 5], desc: 'Bright and bold.', color: '#ff7a3d' },
    { cat: 'outfit', id: 'royal', name: 'Royal Purple', price: [2, 3], desc: 'Fit for the Lost City.', color: '#8a4dd6' },
    { cat: 'outfit', id: 'goldrush', name: 'Gold Rush', price: [3, 3], desc: 'Shiny all over.', color: '#e8b64a' },
    { cat: 'outfit', id: 'rainbow', name: 'Rainbow', price: [4, 2], desc: 'Every colour, always changing.', rainbow: true },
    { cat: 'outfit', id: 'camo', name: 'Cave Camo', price: [2, 5], desc: 'Blend into the rock.', color: '#5a6b3a' },
    { cat: 'outfit', id: 'obsidian', name: 'Obsidian Weave', price: [4, 12], desc: 'Volcanic glass, somehow comfy.', shimmer: ['#1d1428', '#3a2560', '#1d1428'] },
    { cat: 'outfit', id: 'molten', name: 'Molten', price: [4, 30], desc: 'Hot off the Magma Veins.', shimmer: ['#ff3d1f', '#ff8a1f', '#ffd23f'] },
    { cat: 'outfit', id: 'aurora', name: 'Aurora', price: [4, 45], desc: 'Northern lights, underground.', shimmer: ['#2ee68a', '#3d9bff', '#b07cff'] },
    { cat: 'outfit', id: 'galaxy', name: 'Galaxy', price: [4, 90], desc: 'A night sky you can wear.', shimmer: ['#1a1040', '#3a1f7a', '#0e2a5a'], sparkle: true },
    { cat: 'outfit', id: 'diamondplate', name: 'Diamond Plate', price: [4, 150], desc: 'Mythic. Armour cut from one giant Diamond.', shimmer: ['#9ff3ff', '#e8ffff', '#6ef3ff'], sparkle: true },

    // ---- Cages ----
    { cat: 'cage', id: 'timber', name: 'Timber Cage', price: null, desc: 'Good old wood.' },
    { cat: 'cage', id: 'iron', name: 'Iron Cage', price: [1, 8], desc: 'Heavy, solid, clanky.',
      frame: { d: '#3f444c', l: '#8a929c', bars: '#d5dae2', back: '#1a1c20' } },
    { cat: 'cage', id: 'bone', name: 'Bone Cage', price: [2, 4], desc: 'From the Fossil Beds.',
      frame: { d: '#bfb294', l: '#efe6cc', bars: '#e8dcc0', back: '#2a2018' } },
    { cat: 'cage', id: 'gold', name: 'Gold Cage', price: [3, 4], desc: 'Dripping with treasure.',
      frame: { d: '#a8780e', l: '#ffd23f', bars: '#fff3a0', back: '#2a1e08' } },
    { cat: 'cage', id: 'crystal', name: 'Crystal Cage', price: [4, 3], desc: 'Glows in the deepest dark.',
      frame: { d: '#2a7fa6', l: '#9ff3ff', bars: '#c9fbff', back: '#0e2236' }, glow: '#7fe3ff' },
    { cat: 'cage', id: 'obsidian', name: 'Obsidian Cage', price: [4, 15], desc: 'Black glass, purple sheen.',
      frame: { d: '#1d1428', l: '#4a3a6a', bars: '#7a5ab0', back: '#0a0610' } },
    { cat: 'cage', id: 'emerald', name: 'Emerald Cage', price: [4, 25], desc: 'Green as a cave slime\'s dream.', glow: '#4fe08a',
      frame: { d: '#1f7a4a', l: '#4fe08a', bars: '#bfffd8', back: '#08201a' } },
    { cat: 'cage', id: 'magma', name: 'Magma Cage', price: [4, 40], desc: 'It glows. It drips. It\'s fine.', glow: '#ff7a2e',
      frame: { d: '#7a1f0e', l: '#ff5a1f', bars: '#ffd23f', back: '#200806' }, pulse: { d: '#a83a12', l: '#ffb02e', bars: '#fff3a0', back: '#2a0c06' },
      aura: ['#ff5a1f', '#ffd23f', '#ff8a1f'] },
    { cat: 'cage', id: 'void', name: 'Void Cage', price: [4, 85], desc: 'Rides on nothing at all.', glow: '#b07cff',
      frame: { d: '#2a1050', l: '#7a3dff', bars: '#d0a0ff', back: '#05020c' }, pulse: { d: '#3d1a70', l: '#b07cff', bars: '#ffffff', back: '#0c0518' },
      aura: ['#b07cff', '#ffffff', '#7a3dff'] },
    { cat: 'cage', id: 'sunforged', name: 'Sunforged Cage', price: [4, 160], desc: 'Mythic. Hammered from a fallen star.', glow: '#fff3a0',
      frame: { d: '#a8780e', l: '#ffe24d', bars: '#ffffff', back: '#3a2a08' }, pulse: { d: '#ffd23f', l: '#fffbe0', bars: '#fff3a0', back: '#4a360a' },
      aura: ['#ffd23f', '#ffffff', '#ff8a1f'] },

    // ---- Pets (ride on the cage roof) ----
    { cat: 'pet', id: 'none', name: 'No Pet', price: null, desc: 'Just you and the dark.' },
    { cat: 'pet', id: 'canary', name: 'Canary', price: [0, 10], desc: 'Every miner\'s best friend.',
      frames: [['..yy.', '.yyko', 'yyyy.', '.o.o.'], ['..yy.', '.yyko', 'yyyy.', '.o.o.']], pal: { y: '#ffe24d', k: '#1a1010', o: '#ff9a3d' }, hop: true },
    { cat: 'pet', id: 'mole', name: 'Mole', price: [1, 5], desc: 'Knows the way down.',
      frames: [['.bbbb.', 'bbbkbb', 'bbbbbp', 'pp..pp'], ['.bbbb.', 'bbbkbb', 'bbbbbp', '.pp.pp']], pal: { b: '#5a4034', k: '#1a1010', p: '#ff9ab0' } },
    { cat: 'pet', id: 'slime', name: 'Cave Slime', price: [2, 3], desc: 'Squishy and loyal.',
      frames: [['.ggg.', 'gkgkg', 'ggggg', 'GGGGG'], ['.....', '.ggg.', 'gkgkg', 'GGGGG']], pal: { g: '#5fd35f', G: '#2f8a3a', k: '#123012' } },
    { cat: 'pet', id: 'bat', name: 'Pet Bat', price: [2, 4], desc: 'Hangs around. Literally.', fly: true,
      frames: [['b.....b', 'bbbbbbb', '..brb..', '...b...'], ['.......', '..bbb..', 'bbbrbbb', 'b..b..b']], pal: { b: '#6a5590', r: '#ff4d4d' } },
    { cat: 'pet', id: 'wisp', name: 'Will-o\'-Wisp', price: [3, 3], desc: 'A friendly light in the dark.', fly: true, glow: '#c9a6ff',
      frames: [['.p.', 'pwp', '.p.'], ['...', '.w.', '...']], pal: { p: '#c9a6ff', w: '#ffffff' } },
    { cat: 'pet', id: 'dragon', name: 'Baby Dragon', price: [4, 3], desc: 'Hatched in the Dragon\'s Hoard.',
      frames: [['.....rr', 'ww..rrk', 'wwwrrrr', '.rrrrr.', 'rr.r.r.'], ['.....rr', '....rrk', 'wwwrrrr', 'wwrrrr.', 'rr.r.r.']], pal: { r: '#e0402e', w: '#ffb02e', k: '#1a1010' } },
    { cat: 'pet', id: 'beetle', name: 'Gold Beetle', price: [3, 8], desc: 'Shiny, and it knows it.', hop: true,
      frames: [['.yyy.', 'yYyYy', '.yyy.', 'y.y.y'], ['.yyy.', 'yYyYy', '.yyy.', '.y.y.']], pal: { y: '#ffd23f', Y: '#a8780e' } },
    { cat: 'pet', id: 'golem', name: 'Rock Golem', price: [4, 12], desc: 'A boulder with feelings.', hop: true, glow: '#7fe3ff',
      frames: [['.ggg.', 'gegeg', 'ggggg', 'g...g'], ['.ggg.', 'gegeg', 'ggggg', '.g.g.']], pal: { g: '#8a8070', e: '#7fe3ff' } },
    { cat: 'pet', id: 'ghost', name: 'Mine Ghost', price: [4, 25], desc: 'A miner who never cashed out.', fly: true, glow: '#c9d8ff',
      frames: [['.www.', 'wkwkw', 'wwwww', 'w.w.w'], ['.www.', 'wkwkw', 'wwwww', '.w.w.']], pal: { w: '#e8f0ff', k: '#3a3a5a' } },
    { cat: 'pet', id: 'phoenix', name: 'Phoenix', price: [4, 55], desc: 'Rises from every cave-in.', fly: true, glow: '#ff8a1f',
      frames: [['o.....o', 'oo.y.oo', '.ooyoo.', '..ryr..', '...r...'], ['.......', '..oyo..', 'ooooooo', 'o.ryr.o', '...r...']],
      pal: { o: '#ff8a1f', y: '#ffe24d', r: '#ff3d1f' } },
    { cat: 'pet', id: 'crystaldragon', name: 'Crystal Dragon', price: [4, 130], desc: 'Mythic. Hatched from a Diamond the size of a cage.', fly: true, glow: '#9ff3ff',
      frames: [['.....cc', 'ww..cck', 'wwwcccc', '.ccccc.', 'cc.c.c.'], ['.....cc', '....cck', 'wwwcccc', 'wwcccc.', 'cc.c.c.']],
      pal: { c: '#9ff3ff', w: 'RB', k: '#1a1010' } },

    // ---- Trails (left behind as your cage rides down) ----
    { cat: 'trail', id: 'sparks', name: 'Rail Sparks', price: null, desc: 'Sparks off the guide rails.' },
    { cat: 'trail', id: 'bubbles', name: 'Bubbles', price: [1, 4], desc: 'Bloop.', colors: ['#9fe8ff', '#ffffff'], kind: 'bubble' },
    { cat: 'trail', id: 'blueflame', name: 'Blue Flame', price: [1, 6], desc: 'Hot enough for Magma Veins.', colors: ['#3d7bff', '#7fe3ff', '#ffffff'] },
    { cat: 'trail', id: 'stardust', name: 'Stardust', price: [2, 3], desc: 'Sparkles all the way down.', colors: ['#fff36b', '#ffffff', '#ffd23f'], kind: 'star' },
    { cat: 'trail', id: 'rainbow', name: 'Rainbow Trail', price: [4, 2], desc: 'Leaves a rainbow down the shaft.', rainbow: true },
    { cat: 'trail', id: 'embers', name: 'Embers', price: [3, 6], desc: 'Hot sparks, rising.', colors: ['#ff5a1f', '#ffd23f', '#ff8a1f'], kind: 'ember' },
    { cat: 'trail', id: 'coins', name: 'Gold Coins', price: [4, 15], desc: 'Make it rain. Down the shaft.', colors: ['#ffd23f', '#fff3a0', '#a8780e'], kind: 'coin' },
    { cat: 'trail', id: 'ghostfire', name: 'Ghostfire', price: [4, 30], desc: 'Cold green flame.', colors: ['#7fffd0', '#bfffe8', '#3de0a0'], kind: 'ghost' },
    { cat: 'trail', id: 'lightning', name: 'Lightning', price: [4, 50], desc: 'Crackles all the way down.', colors: ['#ffffff', '#9ff3ff', '#fff36b'], kind: 'bolt' },
    { cat: 'trail', id: 'starfield', name: 'Starfield', price: [4, 110], desc: 'Mythic. You fall like a comet.', colors: ['#ffffff', '#b07cff', '#6ef3ff', '#ffd23f'], kind: 'star', dense: true },

    // ---- Flags (4 x 3) ----
    { cat: 'flag', id: 'team', name: 'Team Flag', price: null, desc: 'Your side\'s colour.' },
    { cat: 'flag', id: 'checkered', name: 'Checkered', price: [0, 8], desc: 'Race to the bottom.', rows: ['kwkw', 'wkwk', 'kwkw'], pal: { k: '#1d1a22', w: '#ffffff' } },
    { cat: 'flag', id: 'pirate', name: 'Jolly Roger', price: [1, 4], desc: 'Arr, the treasure is down there.', rows: ['kkkk', 'kwkk', 'kkkk'], pal: { k: '#1d1a22', w: '#ffffff' } },
    { cat: 'flag', id: 'rainbowflag', name: 'Rainbow Flag', price: [2, 3], desc: 'All the colours.', rows: ['rrrr', 'yyyy', 'bbbb'], pal: { r: '#ff4d4d', y: '#ffd23f', b: '#3d8bff' } },
    { cat: 'flag', id: 'goldskull', name: 'Golden Skull', price: [3, 6], desc: 'Danger. Treasure.', rows: ['kyyk', 'yyyy', 'kyky'], pal: { k: '#1d1a22', y: '#ffd23f' } },
    { cat: 'flag', id: 'dragonflag', name: 'Dragon Banner', price: [4, 20], desc: 'Flown over the Hoard.', rows: ['rrrr', 'ryyr', 'rrrr'], pal: { r: '#a0201a', y: '#ffd23f' } },
    { cat: 'flag', id: 'flameflag', name: 'Flame Flag', price: [4, 40], desc: 'It\'s on fire. On purpose.', fps: 6,
      frames: [['rory', 'oyro', 'ryor'], ['oryo', 'yror', 'oyrr']], pal: { r: '#ff3d1f', o: '#ff8a1f', y: '#ffd23f' } },
    { cat: 'flag', id: 'diamondflag', name: 'Diamond Banner', price: [4, 120], desc: 'Mythic. Woven from light.', fps: 3,
      frames: [['RRRR', 'RWRR', 'RRRR'], ['RRRR', 'RRWR', 'RRRR']], pal: { R: 'RB', W: '#ffffff' } },

    // ---- Titles (shown on your player card) ----
    { cat: 'title', id: 'none', name: 'No Title', price: null, desc: 'Let your digging do the talking.', text: '' },
    { cat: 'title', id: 'prospector', name: 'Prospector', price: [1, 10], desc: 'Everyone starts somewhere.', text: 'Prospector' },
    { cat: 'title', id: 'deepdiver', name: 'Deep Diver', price: [2, 10], desc: 'Not afraid of the dark.', text: 'Deep Diver' },
    { cat: 'title', id: 'hoarder', name: 'Gem Hoarder', price: [3, 12], desc: 'Never spends. Okay, sometimes.', text: 'Gem Hoarder' },
    { cat: 'title', id: 'survivor', name: 'Cave-in Survivor', price: [4, 8], desc: 'Walked out of the rubble.', text: 'Cave-in Survivor' },
    { cat: 'title', id: 'unburied', name: 'The Unburied', price: [4, 40], desc: 'The mountain couldn\'t keep you.', text: 'The Unburied' },
    { cat: 'title', id: 'diamondhands', name: 'Diamond Hands', price: [4, 75], desc: 'Never lets go of the bag.', text: 'Diamond Hands' },
    { cat: 'title', id: 'legend', name: 'Legend of the Deep', price: [4, 150], desc: 'Mythic. They tell stories about you.', text: 'Legend of the Deep' }
  ];

  var BY = {};
  ITEMS.forEach(function (it) { BY[it.cat + ':' + it.id] = it; });
  var DEFAULT = { hat: 'helmet', face: 'beard', outfit: 'team', cage: 'timber', pet: 'none', trail: 'sparks', flag: 'team', title: 'none' };
  var START_ORES = [15, 6, 2, 0, 0];   // a little stash to start with
  var SMELT = 4;                       // this many of one ore make one of the next

  // You can wear an item if it's free or you own it.
  function wearable(c, id, owned) { var it = BY[c + ':' + id]; return !!it && (!it.price || !!owned[c + ':' + id]); }
  function fresh() { return { ores: START_ORES.slice(), owned: {}, equip: JSON.parse(JSON.stringify(DEFAULT)), daily: '' }; }
  var profile = fresh();
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.ores) {
      profile.ores = saved.ores.slice(0, 5).map(function (n) { return Math.max(0, n | 0); });
      profile.owned = saved.owned || {};
      profile.daily = saved.daily || '';
      if (saved.ranked) profile.ranked = saved.ranked;   // your rank (js/ranked.js)
      profile.owner = saved.owner || null;               // the account it belongs to (js/cloud.js), or null for a guest
      profile.savedAt = saved.savedAt || 0;
      for (var c in DEFAULT) if (saved.equip && wearable(c, saved.equip[c], profile.owned)) profile.equip[c] = saved.equip[c];
    }
  } catch (e) { /* no storage: play with a fresh stash */ }

  // Saving writes to this device, then tells anyone listening (js/cloud.js copies it to your account).
  var listeners = [];
  function store() { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (e) { /* private mode */ } }
  function save() {
    profile.savedAt = Date.now();
    store();
    listeners.forEach(function (f) { f(profile); });
  }
  function onSave(f) { listeners.push(f); }
  // A copy of everything worth keeping, for the cloud.
  function snapshot() {
    return JSON.parse(JSON.stringify({ ores: profile.ores, owned: profile.owned, equip: profile.equip,
      daily: profile.daily, ranked: profile.ranked || null, savedAt: profile.savedAt || 0 }));
  }
  // Take on a saved profile (from your account, or a fresh guest one). Changes the profile in place,
  // so every screen holding it sees the new values.
  function adopt(d, owner) {
    d = d || {};
    var f = fresh();
    profile.ores = (d.ores || f.ores).slice(0, 5).map(function (n) { return Math.max(0, n | 0); });
    while (profile.ores.length < 5) profile.ores.push(0);
    profile.owned = d.owned || {};
    profile.daily = d.daily || '';
    if (d.ranked) profile.ranked = d.ranked; else delete profile.ranked;
    profile.equip = JSON.parse(JSON.stringify(DEFAULT));
    for (var c in DEFAULT) if (d.equip && wearable(c, d.equip[c], profile.owned)) profile.equip[c] = d.equip[c];
    profile.savedAt = d.savedAt || 0;
    profile.owner = owner || null;
    store();
  }
  // The server's word on your ores, items, rank and Daily 7 (js/cloud.js), keeping what you're wearing here.
  function sync(d) {
    if (!d || !d.ores) return;
    adopt({ ores: d.ores, owned: d.owned, daily: d.daily, ranked: d.ranked, equip: profile.equip, savedAt: profile.savedAt }, profile.owner);
  }
  // Has a guest played enough here to be worth carrying into an account?
  function hasProgress() {
    var f = fresh();
    return JSON.stringify(profile.ores) !== JSON.stringify(f.ores) || Object.keys(profile.owned).length > 0 ||
      !!(profile.ranked && profile.ranked.games);
  }
  function item(cat, id) { return BY[cat + ':' + id]; }
  function owns(it) { return !it.price || !!profile.owned[it.cat + ':' + it.id]; }
  function canAfford(it) { return !it.price || profile.ores[it.price[0]] >= it.price[1]; }
  function buy(it) {
    if (owns(it) || !canAfford(it)) return false;
    profile.ores[it.price[0]] -= it.price[1];
    profile.owned[it.cat + ':' + it.id] = true;
    profile.equip[it.cat] = it.id;
    save();
    return true;
  }
  function equip(it) { if (!owns(it)) return false; profile.equip[it.cat] = it.id; save(); return true; }
  function smelt(tier) {
    if (tier >= 4 || profile.ores[tier] < SMELT) return false;
    profile.ores[tier] -= SMELT; profile.ores[tier + 1]++;
    save();
    return true;
  }
  function earn(tier, n) { profile.ores[tier] += n || 1; save(); }

  // A look is the set of items a miner wears: { hat: item, face: item, ... }.
  function lookOf(equipMap) {
    var L = {};
    for (var c in DEFAULT) L[c] = item(c, equipMap[c]) || item(c, DEFAULT[c]);
    return L;
  }
  function myLook() { return lookOf(profile.equip); }
  function defaultLook() { return lookOf(DEFAULT); }
  // What an item is worth, in Diamonds (the smelter makes 4 of one ore into 1 of the next).
  function worth(it) { return it.price ? it.price[1] * Math.pow(SMELT, it.price[0] - 4) : 0; }
  var RARITY = [
    { name: 'Common', color: '#b8b0a4', max: 0.2 }, { name: 'Rare', color: '#5fb0ff', max: 1.5 },
    { name: 'Epic', color: '#c07cff', max: 10 }, { name: 'Legendary', color: '#ffb02e', max: 100 },
    { name: 'Mythic', color: '#ff4d9d', max: Infinity }
  ];
  function rarity(it) { var w = worth(it); for (var i = 0; i < RARITY.length; i++) if (w < RARITY[i].max) return RARITY[i]; return RARITY[4]; }
  // How close you are to affording it, counting what the smelter could make of your lower ores.
  function progress(it) {
    if (!it.price) return 1;
    var pt = it.price[0], have = 0;
    for (var t = 0; t <= pt; t++) have += profile.ores[t] * Math.pow(SMELT, t - pt);
    return Math.min(1, have / it.price[1]);
  }
  // Rivals dress up at random, mostly in everyday gear: a Mythic on a rival is a rare sight.
  var WEIGHT = { Common: 6, Rare: 4, Epic: 2, Legendary: 0.5, Mythic: 0.12 };
  function randomLook() {
    var e = {};
    for (var c in DEFAULT) {
      var pool = ITEMS.filter(function (it) { return it.cat === c; });
      if (Math.random() >= 0.55) { e[c] = DEFAULT[c]; continue; }
      var tot = 0, ws = pool.map(function (it) { var w = it.price ? WEIGHT[rarity(it).name] : 3; tot += w; return w; });
      var r = Math.random() * tot, k = 0;
      while (k < pool.length - 1 && (r -= ws[k]) > 0) k++;
      e[c] = pool[k].id;
    }
    return lookOf(e);
  }

  return {
    CATS: CATS, ITEMS: ITEMS, SMELT: SMELT, profile: profile,
    item: item, owns: owns, canAfford: canAfford, buy: buy, equip: equip, smelt: smelt, earn: earn, save: save,
    onSave: onSave, snapshot: snapshot, adopt: adopt, sync: sync, hasProgress: hasProgress, START_ORES: START_ORES,
    lookOf: lookOf, myLook: myLook, defaultLook: defaultLook, randomLook: randomLook,
    worth: worth, rarity: rarity, progress: progress
  };
})();
