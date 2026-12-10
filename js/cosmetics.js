/*
  MINED - cosmetics: the Trading Post catalogue and your saved stash.

  Every answer you give earns one ore of its rarity (Coal, Copper, Silver,
  Gold, Diamond). Ores buy cosmetics for your miner and cage. The smelter
  trades 4 ores of one kind for 1 of the next, so nothing is out of reach.

  Items are drawn as tiny pixel sprites by js/game.js (window.MinedRig).
  Sprite rows are strings; each letter is a colour from that item's palette,
  '.' is see-through. Prices are [ore tier, count]: tier 0 = Coal ... 4 = Diamond.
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
    { id: 'flag', name: 'Flags' }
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

    // ---- Faces ----
    { cat: 'face', id: 'beard', name: 'Short Beard', price: null, desc: 'The classic.', rows: {} },
    { cat: 'face', id: 'shaven', name: 'Clean Shaven', price: null, desc: 'Fresh from the surface.', rows: { 6: '...sss...' } },
    { cat: 'face', id: 'moustache', name: 'Moustache', price: [0, 6], desc: 'Twirl-ready.', rows: { 5: '..sshhhs.', 6: '...sss...' } },
    { cat: 'face', id: 'shades', name: 'Shades', price: [1, 4], desc: 'Too cool for the dark.', rows: { 4: '..hskkkk.' } },
    { cat: 'face', id: 'goggles', name: 'Goggles', price: [2, 3], desc: 'Keeps the crystal dust out.',
      rows: { 3: '..GGGGG..', 4: '..GgGgG..' }, pal: { G: '#5d636b', g: '#7fe3ff' } },
    { cat: 'face', id: 'bigbeard', name: 'Mighty Beard', price: [3, 2], desc: 'Grown over many layers.',
      rows: { 5: '..shhhhs.', 6: '..hhhhhh.', 7: '..chhhcc.' } },

    // ---- Outfits (shirt colour) ----
    { cat: 'outfit', id: 'team', name: 'Team Colours', price: null, desc: 'Blue or red, like your side.' },
    { cat: 'outfit', id: 'forest', name: 'Forest Green', price: [0, 8], desc: 'Smells like pine.', color: '#3e9d5f' },
    { cat: 'outfit', id: 'midnight', name: 'Midnight', price: [1, 5], desc: 'For deep-night digs.', color: '#34407a' },
    { cat: 'outfit', id: 'sunset', name: 'Sunset Orange', price: [1, 5], desc: 'Bright and bold.', color: '#ff7a3d' },
    { cat: 'outfit', id: 'royal', name: 'Royal Purple', price: [2, 3], desc: 'Fit for the Lost City.', color: '#8a4dd6' },
    { cat: 'outfit', id: 'goldrush', name: 'Gold Rush', price: [3, 3], desc: 'Shiny all over.', color: '#e8b64a' },
    { cat: 'outfit', id: 'rainbow', name: 'Rainbow', price: [4, 2], desc: 'Every colour, always changing.', rainbow: true },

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

    // ---- Trails (left behind as your cage rides down) ----
    { cat: 'trail', id: 'sparks', name: 'Rail Sparks', price: null, desc: 'Sparks off the guide rails.' },
    { cat: 'trail', id: 'bubbles', name: 'Bubbles', price: [1, 4], desc: 'Bloop.', colors: ['#9fe8ff', '#ffffff'], kind: 'bubble' },
    { cat: 'trail', id: 'blueflame', name: 'Blue Flame', price: [1, 6], desc: 'Hot enough for Magma Veins.', colors: ['#3d7bff', '#7fe3ff', '#ffffff'] },
    { cat: 'trail', id: 'stardust', name: 'Stardust', price: [2, 3], desc: 'Sparkles all the way down.', colors: ['#fff36b', '#ffffff', '#ffd23f'], kind: 'star' },
    { cat: 'trail', id: 'rainbow', name: 'Rainbow Trail', price: [4, 2], desc: 'Leaves a rainbow down the shaft.', rainbow: true },

    // ---- Flags (4 x 3) ----
    { cat: 'flag', id: 'team', name: 'Team Flag', price: null, desc: 'Your side\'s colour.' },
    { cat: 'flag', id: 'checkered', name: 'Checkered', price: [0, 8], desc: 'Race to the bottom.', rows: ['kwkw', 'wkwk', 'kwkw'], pal: { k: '#1d1a22', w: '#ffffff' } },
    { cat: 'flag', id: 'pirate', name: 'Jolly Roger', price: [1, 4], desc: 'Arr, the treasure is down there.', rows: ['kkkk', 'kwkk', 'kkkk'], pal: { k: '#1d1a22', w: '#ffffff' } },
    { cat: 'flag', id: 'rainbowflag', name: 'Rainbow Flag', price: [2, 3], desc: 'All the colours.', rows: ['rrrr', 'yyyy', 'bbbb'], pal: { r: '#ff4d4d', y: '#ffd23f', b: '#3d8bff' } }
  ];

  var BY = {};
  ITEMS.forEach(function (it) { BY[it.cat + ':' + it.id] = it; });
  var DEFAULT = { hat: 'helmet', face: 'beard', outfit: 'team', cage: 'timber', pet: 'none', trail: 'sparks', flag: 'team' };
  var START_ORES = [15, 6, 2, 0, 0];   // a little stash to start with
  var SMELT = 4;                       // this many of one ore make one of the next

  function fresh() { return { ores: START_ORES.slice(), owned: {}, equip: JSON.parse(JSON.stringify(DEFAULT)), daily: '' }; }
  var profile = fresh();
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.ores) {
      profile.ores = saved.ores.slice(0, 5).map(function (n) { return Math.max(0, n | 0); });
      profile.owned = saved.owned || {};
      profile.daily = saved.daily || '';
      for (var c in DEFAULT) if (saved.equip && BY[c + ':' + saved.equip[c]]) profile.equip[c] = saved.equip[c];
    }
  } catch (e) { /* no storage: play with a fresh stash */ }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (e) { /* private mode */ } }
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
  // The bot dresses up at random, so you can see what's out there.
  function randomLook() {
    var e = {};
    for (var c in DEFAULT) {
      var pool = ITEMS.filter(function (it) { return it.cat === c; });
      e[c] = Math.random() < 0.55 ? pool[Math.floor(Math.random() * pool.length)].id : DEFAULT[c];
    }
    return lookOf(e);
  }

  return {
    CATS: CATS, ITEMS: ITEMS, SMELT: SMELT, profile: profile,
    item: item, owns: owns, canAfford: canAfford, buy: buy, equip: equip, smelt: smelt, earn: earn, save: save,
    lookOf: lookOf, myLook: myLook, defaultLook: defaultLook, randomLook: randomLook
  };
})();
