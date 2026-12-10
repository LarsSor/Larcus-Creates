/* LIFLE scenes: TEEN (age 16). See scenes/kit.js for how a scene is built. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, P = K.person, T = K.times;

  /* ===================== 1. The skatepark at sunset ===================== */
  {
    const r = K.rng(31);
    const city = T(16, (i) => {
      const x = i * 104 + (r() * 30), w = 60 + r() * 50, h = 90 + r() * 190, y = 470 - h;
      let win = '';
      for (let yy = y + 14; yy < 460; yy += 22) for (let xx = x + 10; xx < x + w - 10; xx += 18) if (r() < 0.35) win += `<rect x="${xx.toFixed(0)}" y="${yy.toFixed(0)}" width="8" height="10" fill="#ffd98a" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`;
      return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#3b2856"/>${win}`;
    });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#ts-sky)"/>
      <circle cx="1180" cy="430" r="300" fill="url(#ts-sunglow)"/><circle cx="1180" cy="430" r="110" fill="#ffe7a0"/>
      ${T(5, (i) => `<rect x="${1000 + i * 4}" y="${330 + i * 34}" width="${360 - i * 8}" height="6" rx="3" fill="#ff9a6a" opacity=".55"/>`)}
      ${city}
      <g fill="#2b1a3a">${T(3, (i) => `<g transform="translate(${120 + i * 640} 470)"><rect x="-4" y="-150" width="8" height="150"/>${T(6, (j) => `<path d="M0 -150 q ${(j - 2.5) * 22} -10 ${(j - 2.5) * 40} 18" stroke="#2b1a3a" stroke-width="7" fill="none"/>`)}</g>`)}</g>
      <g class="ts-birds" fill="none" stroke="#2b1a3a" stroke-width="4" stroke-linecap="round"><path d="M600 170 q 14 -12 28 0 q 14 -12 28 0"/><path d="M680 205 q 10 -9 20 0 q 10 -9 20 0"/><path d="M540 220 q 8 -7 16 0 q 8 -7 16 0"/></g>
    `, K.lin('ts-sky', [[0, '#3d2f7a'], [0.45, '#b4508a'], [0.75, '#ff7e5f'], [1, '#ffc56b']]) + K.rad('ts-sunglow', [[0, '#ffd27a', 0.8], [1, '#ff7e5f', 0]]));

    const mid = K.svg(`
      <!-- graffiti wall -->
      <rect x="0" y="440" width="1600" height="190" fill="url(#ts-wall)"/>
      <rect x="0" y="430" width="1600" height="16" fill="#6e6d78"/>
      ${T(5, (i) => `<line x1="${i * 400}" y1="446" x2="${i * 400}" y2="630" stroke="#7c7b86" stroke-width="3"/>`)}
      <g font-family="Impact, 'Arial Black', sans-serif" paint-order="stroke" stroke="#22152e" stroke-width="10" stroke-linejoin="round">
        <text x="120" y="590" font-size="130" fill="url(#ts-tag1)" transform="rotate(-5 120 590)">RAD</text>
        <text x="1220" y="585" font-size="110" fill="url(#ts-tag2)" transform="rotate(4 1220 585)">SK8</text>
        <text x="540" y="545" font-size="56" fill="#ffd23f" transform="rotate(-3 540 545)">NO SCHOOL</text>
      </g>
      <g fill="none" stroke="#a46bff" stroke-width="8" stroke-linecap="round"><path d="M880 490 l 20 40 l 30 -60 l 20 50"/><circle cx="1050" cy="500" r="30"/><path d="M1038 494 v2 M1062 494 v2 M1036 512 q 14 12 28 0"/></g>
      ${T(6, (i) => `<rect x="${150 + i * 18}" y="${598 + (i % 3) * 4}" width="5" height="${18 + (i * 7) % 20}" rx="2.5" fill="#ff4fa3" opacity=".75"/>`)}
      <!-- lamp posts flickering on -->
      ${[330, 1270].map((x) => `<g><rect x="${x - 5}" y="300" width="10" height="330" fill="#3a3640"/><path d="M${x} 304 q 0 -24 40 -24 l 14 0" stroke="#3a3640" stroke-width="8" fill="none"/><rect x="${x + 40}" y="278" width="36" height="12" rx="4" fill="#3a3640"/><circle cx="${x + 58}" cy="300" r="90" fill="url(#ts-lamp)" class="ts-lamp"/><ellipse cx="${x + 58}" cy="292" rx="14" ry="5" fill="#fff4c4" class="ts-lamp"/></g>`).join('')}
      <!-- ground + ramps -->
      <rect x="0" y="625" width="1600" height="275" fill="url(#ts-ground)"/>
      <g stroke="#9c8d80" stroke-width="3"><line x1="800" y1="625" x2="160" y2="900"/><line x1="800" y1="625" x2="1440" y2="900"/><line x1="0" y1="730" x2="1600" y2="730"/><line x1="0" y1="830" x2="1600" y2="830"/></g>
      <path d="M0 410 L 70 410 Q 90 660 430 680 L 430 750 L 0 750 Z" fill="url(#ts-ramp)"/><path d="M70 410 Q 90 660 430 680" fill="none" stroke="#e6e8ec" stroke-width="8"/><path d="M70 410 Q 86 640 420 670" fill="none" stroke="#000" stroke-width="10" opacity=".08"/>
      <path d="M1600 410 L 1530 410 Q 1510 660 1170 680 L 1170 750 L 1600 750 Z" fill="url(#ts-ramp)"/><path d="M1530 410 Q 1510 660 1170 680" fill="none" stroke="#e6e8ec" stroke-width="8"/>
      <polygon points="620,610 980,610 1050,665 550,665" fill="#a6a9b2"/><polygon points="550,665 1050,665 1050,690 550,690" fill="#8d9099"/>
      <g stroke="#e0e2e7" stroke-width="7" stroke-linecap="round"><line x1="640" y1="585" x2="960" y2="585"/><line x1="660" y1="585" x2="660" y2="610"/><line x1="940" y1="585" x2="940" y2="610"/></g>
      <!-- teens hanging out on the ramp -->
      ${P({ x: 210, y: 470, h: 120, age: 'teen', sit: true, hairStyle: 'cap', capColor: '#2bd1a0', top: '#2b2b3a', bottom: '#4a5a7a', skin: '#c68a5e' })}
      ${P({ x: 1420, y: 470, h: 120, age: 'teen', sit: true, hairStyle: 'long', hair: '#1a1a1a', top: '#ff6b9a', bottom: '#2b2b3a' })}
      ${P({ x: 1340, y: 472, h: 118, age: 'teen', sit: true, hairStyle: 'curly', hair: '#3a2010', skin: '#8d5a3b', top: '#ffd23f', bottom: '#33405e' })}
      <!-- a skater rolling past -->
      <g class="ts-skater"><g class="ts-bob">
        <rect x="-50" y="0" width="100" height="10" rx="5" fill="#2bd1a0"/><circle cx="-32" cy="15" r="7" fill="#eee"/><circle cx="32" cy="15" r="7" fill="#eee"/>
        ${P({ x: 0, y: 0, h: 150, age: 'teen', hairStyle: 'short', hair: '#5a3a1a', top: '#ff6b3d', bottom: '#1d2440', armsUp: true })}
      </g></g>
    `, K.lin('ts-wall', [[0, '#9a99a3'], [1, '#7d7c87']]) + K.lin('ts-ground', [[0, '#c0b0a0'], [1, '#8d7f73']]) + K.lin('ts-ramp', [[0, '#b3b5bd'], [1, '#868891']]) +
       K.lin('ts-tag1', [[0, '#ff8ac0'], [1, '#ff2f8a']]) + K.lin('ts-tag2', [[0, '#7ff5e8'], [1, '#2bc4b4']]) + K.rad('ts-lamp', [[0, '#fff1b0', 0.7], [1, '#fff1b0', 0]]));

    const fg = K.svg(`
      <rect width="1600" height="900" fill="url(#ts-warm)"/>
      <g class="ts-myboard">
        <ellipse cx="800" cy="905" rx="210" ry="40" fill="#000" opacity=".25"/>
        <path d="M630 960 L 630 735 Q 630 630 800 630 Q 970 630 970 735 L 970 960 Z" fill="#7b3fe4"/>
        <path d="M646 960 L 646 738 Q 646 646 800 646 Q 954 646 954 738 L 954 960 Z" fill="#26232b"/>
        <path d="M646 738 Q 646 646 800 646 Q 954 646 954 738" fill="none" stroke="#3a3640" stroke-width="3" stroke-dasharray="2 5"/>
        <g fill="#5a5560"><circle cx="730" cy="690" r="7"/><circle cx="870" cy="690" r="7"/><circle cx="730" cy="735" r="7"/><circle cx="870" cy="735" r="7"/></g>
        <g transform="rotate(-14 800 830)">
          <path d="M800 700 C 860 700 880 760 878 830 C 876 900 860 960 800 960 C 740 960 724 900 722 830 C 720 760 740 700 800 700 Z" fill="#d9d9de"/>
          <path d="M800 712 C 850 712 866 764 864 826 C 862 890 850 950 800 950 C 750 950 738 890 736 826 C 734 764 750 712 800 712 Z" fill="#fafafa"/>
          <path d="M748 860 C 770 840 830 840 852 860 L 856 950 L 744 950 Z" fill="#2bd1a0"/>
          <ellipse cx="800" cy="745" rx="36" ry="24" fill="#efeff2"/>
          <g stroke="#c4c4cc" stroke-width="6" stroke-linecap="round"><line x1="776" y1="790" x2="824" y2="790"/><line x1="774" y1="812" x2="826" y2="812"/><line x1="774" y1="834" x2="826" y2="834"/></g>
        </g>
      </g>
    `, K.lin('ts-warm', [[0, '#ff9a3c', 0.25], [1, '#ff9a3c', 0]], 1, 1));
    K.add('teen', {
      id: 'skatepark', name: 'The skatepark', sound: 'skatepark', focus: 800,
      layers: [{ svg: bg, depth: 0.15, blur: 2.5 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 0.9 }],
      css: `
        /* The skater: two kicks to get going, then a long glide that slowly loses speed,
           an ollie in the middle (crouch, pop, hang, land with a squash), another kick, and away. */
        .ts-skater { animation: tsskate 9s linear infinite; }
        @keyframes tsskate { 0% { transform: translate(-250px, 668px); } 5% { transform: translate(-150px, 668px); } 10% { transform: translate(20px, 668px); }
          20% { transform: translate(290px, 668px); } 30% { transform: translate(520px, 668px); } 40% { transform: translate(710px, 668px); } 50% { transform: translate(870px, 668px); }
          58% { transform: translate(985px, 668px); } 62% { transform: translate(1050px, 668px); } 66% { transform: translate(1160px, 668px); }
          78% { transform: translate(1460px, 668px); } 90% { transform: translate(1720px, 668px); } 100% { transform: translate(1900px, 668px); } }
        .ts-bob { animation: tsride 9s infinite; }
        @keyframes tsride {
          0%, 4.4%, 9.4% { transform: translateY(0) rotate(0); animation-timing-function: ease-in-out; } 2.2%, 7% { transform: translateY(3px) rotate(-2deg); }
          36% { transform: translateY(0) rotate(0); } 38% { transform: translateY(4px) scaleY(.96) rotate(0); animation-timing-function: cubic-bezier(.2,.8,.4,1); }
          42% { transform: translateY(-62px) rotate(-7deg); animation-timing-function: cubic-bezier(.4,0,.6,1); } 44% { transform: translateY(-66px) rotate(-2deg); animation-timing-function: cubic-bezier(.6,0,.85,.4); }
          48% { transform: translateY(0) rotate(3deg); } 49.5% { transform: translateY(4px) scaleY(.95) rotate(0); } 51.5%, 58% { transform: translateY(0) rotate(0); }
          60% { transform: translateY(3px) rotate(-2deg); } 62.5%, 100% { transform: translateY(0) rotate(0); } }
        .ts-myboard { transform-origin: 800px 900px; animation: rock 3s ease-in-out infinite alternate; }
        .ts-birds { animation: birds 26s linear infinite; }
        .ts-lamp { animation: lampon 5s steps(1) infinite; }
        @keyframes lampon { 0%, 100% { opacity: 1; } 31% { opacity: .3; } 32% { opacity: 1; } 34% { opacity: .5; } 35% { opacity: 1; } }`
    });
  }

  /* ===================== 2. The school hallway ===================== */
  {
    // One-point perspective towards (800, 430).
    const VX = 800, VY = 430;
    const lockers = (side) => T(9, (i) => {
      const t0 = i / 9, t1 = (i + 0.92) / 9;
      const x = (t) => side < 0 ? 0 + (VX - 230 - 0) * (1 - Math.pow(1 - t, 0.5)) : 1600 - (1600 - VX - 230) * (1 - Math.pow(1 - t, 0.5));
      const top = (xx) => VY - 230 + (Math.abs(xx - VX) / 800) * -100, bot = (xx) => VY + 40 + (Math.abs(xx - VX) / 800) * 300;
      const xa = x(t0), xb = x(t1), c = ['#2f6fb0', '#2a62a0'][i % 2];
      const ya = top(xa), yb = top(xb), za = bot(xa), zb = bot(xb);
      const midY = (k) => (ya + (za - ya) * k), midYb = (k) => (yb + (zb - yb) * k);
      return `<polygon points="${xa},${ya} ${xb},${yb} ${xb},${zb} ${xa},${za}" fill="${c}" stroke="#1c3a60" stroke-width="2"/>` +
        T(3, (v) => `<line x1="${xa + (xb - xa) * 0.25}" y1="${midY(0.08 + v * 0.03)}" x2="${xa + (xb - xa) * 0.75}" y2="${midYb(0.08 + v * 0.03)}" stroke="#1c3a60" stroke-width="2"/>`) +
        `<rect x="${(xa + (xb - xa) * (side < 0 ? 0.8 : 0.1)).toFixed(0)}" y="${midY(0.45).toFixed(0)}" width="${Math.max(3, Math.abs(xb - xa) * 0.08).toFixed(0)}" height="${((za - ya) * 0.08).toFixed(0)}" fill="#c9d3de"/>`;
    });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#dfe3e6"/>
      <polygon points="0,0 1600,0 ${VX + 230},${VY - 230} ${VX - 230},${VY - 230}" fill="#e9ecef"/>
      ${T(6, (i) => { const y = 40 + i * 50 * (1 - i * 0.12); const w = 200 - i * 28; return `<rect x="${VX - w}" y="${y}" width="${w * 2}" height="${16 - i * 2}" rx="4" fill="#fbfdff" class="th-light"/>`; })}
      <!-- far wall with doors + window -->
      <rect x="${VX - 230}" y="${VY - 230}" width="460" height="270" fill="#cfd6dc"/>
      <rect x="${VX - 120}" y="${VY - 170}" width="240" height="210" fill="#a8d8ff"/><rect x="${VX - 4}" y="${VY - 170}" width="8" height="210" fill="#e9ecef"/>
      <rect x="${VX - 210}" y="${VY - 150}" width="70" height="190" fill="#8a6a4a"/><rect x="${VX + 140}" y="${VY - 150}" width="70" height="190" fill="#8a6a4a"/>
      <text x="${VX}" y="${VY - 190}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="22" fill="#2b5a8a">GYM</text>
      <!-- floor -->
      <polygon points="0,900 1600,900 ${VX + 230},${VY + 40} ${VX - 230},${VY + 40}" fill="url(#th-floor)"/>
      ${T(14, (i) => { const k = i / 13; return `<line x1="${VX - 230 + k * 460}" y1="${VY + 40}" x2="${-300 + k * 2200}" y2="900" stroke="#b8b0a2" stroke-width="2"/>`; })}
      ${T(8, (i) => { const y = VY + 40 + Math.pow((i + 1) / 8, 2) * (900 - VY - 40); return `<line x1="0" y1="${y}" x2="1600" y2="${y}" stroke="#b8b0a2" stroke-width="2"/>`; })}
      ${lockers(-1)}${lockers(1)}
      <!-- posters + clock -->
      <g transform="translate(150 120) rotate(-3)"><rect width="190" height="120" fill="#ff5a8a"/><text x="95" y="60" text-anchor="middle" font-family="Arial Black" font-size="34" fill="#fff">PROM</text><text x="95" y="96" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#fff">TICKETS ON SALE</text></g>
      <g transform="translate(1270 110) rotate(2)"><rect width="200" height="130" fill="#ffd23f"/><text x="100" y="56" text-anchor="middle" font-family="Arial Black" font-size="24" fill="#5a3a00">SCIENCE</text><text x="100" y="90" text-anchor="middle" font-family="Arial Black" font-size="24" fill="#5a3a00">FAIR</text><circle cx="170" cy="22" r="12" fill="#ff5a5a"/></g>
      <g transform="translate(800 120)"><circle r="40" fill="#fff" stroke="#333" stroke-width="6"/><line x1="0" y1="0" x2="0" y2="-26" stroke="#333" stroke-width="5" stroke-linecap="round"/><line x1="0" y1="0" x2="18" y2="6" stroke="#333" stroke-width="4" stroke-linecap="round" class="th-clock"/></g>
    `, K.lin('th-floor', [[0, '#d9d2c4'], [1, '#c4bba9']]));
    const walkers = [
      { y: 560, h: 210, d: 13, dl: 0, o: { age: 'teen', view: 'back', hairStyle: 'long', hair: '#c98a3a', top: '#5a7d4f', bottom: '#2b2b3a' } },
      { y: 590, h: 250, d: 10, dl: -4, o: { age: 'teen', hairStyle: 'cap', capColor: '#2b2b2b', skin: '#8d5a3b', top: '#e85a5a', bottom: '#3a4a6a' } },
      { y: 520, h: 160, d: 16, dl: -9, o: { age: 'teen', view: 'back', hairStyle: 'short', hair: '#2b1a10', top: '#4a7bd1', bottom: '#2b2b3a' } },
      { y: 505, h: 140, d: 18, dl: -2, o: { age: 'teen', hairStyle: 'pony', hair: '#1a1a1a', skin: '#e0ac80', top: '#b08cff', bottom: '#33405e' } },
      { y: 480, h: 110, d: 22, dl: -14, o: { age: 'adult', hairStyle: 'bald', hair: '#7a6a5a', top: '#7a6a5a', bottom: '#3a3a3a', glasses: true } }
    ];
    // Each walker crosses the hall at their own depth (y) and speed.
    const mid = K.svg(walkers.map((w, i) => `<g class="th-walk thw-${i}" style="animation-duration:${w.d}s;animation-delay:${w.dl}s"><g class="th-step">${P(Object.assign({ x: 0, y: 0, h: w.h, flip: i % 2 === 1 }, w.o))}</g></g>`).join(''));
    const walkCss = walkers.map((w, i) => `@keyframes thw${i} { from { transform: translate(${i % 2 ? 1750 : -150}px, ${w.y}px); } to { transform: translate(${i % 2 ? -150 : 1750}px, ${w.y}px); } }
      .thw-${i} { animation-name: thw${i}; }`).join('\n');
    const fg = K.svg(`
      <!-- your open locker door -->
      <polygon points="1360,0 1600,0 1600,900 1360,860" fill="#2f6fb0"/><polygon points="1360,0 1380,0 1380,860 1360,860" fill="#1c3a60"/>
      <rect x="1410" y="120" width="140" height="190" rx="6" fill="#cfd8e0"/><rect x="1418" y="128" width="124" height="174" rx="4" fill="url(#th-mirror)"/>
      <g transform="translate(1420 380) rotate(-8)"><rect width="120" height="80" rx="6" fill="#fff"/><text x="60" y="50" text-anchor="middle" font-family="Arial Black" font-size="26" fill="#ff5a8a">BFF</text></g>
      <circle cx="1480" cy="560" r="42" fill="#ffd23f"/><path d="M1462 552 v4 M1498 552 v4 M1460 572 q 20 16 40 0" stroke="#5a3a00" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g transform="translate(1440 660) rotate(6)"><rect width="110" height="70" fill="#4ab0ff"/><text x="55" y="45" text-anchor="middle" font-family="Arial Black" font-size="22" fill="#fff">CLASS OF '26</text></g>
    `, K.lin('th-mirror', [[0, '#e6f2ff'], [1, '#9fb8d0']], 1, 1));
    K.add('teen', {
      id: 'hallway', name: 'The school hallway', sound: 'hallway', focus: 760,
      layers: [{ svg: bg, depth: 0.15, blur: 1.5 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 1, blur: 4 }],
      css: `
        .th-walk { animation-timing-function: linear; animation-iteration-count: infinite; }
        .th-step { animation: hop .4s ease-in-out infinite alternate; }
        .th-light { animation: flicker 7s steps(1) infinite; }
        ${walkCss}`
    });
  }

  /* ===================== 3. Your gaming setup, late at night ===================== */
  {
    const r = K.rng(44);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#1a1630"/>
      <rect width="1600" height="900" fill="url(#tg-wallglow)"/>
      ${K.window(1180, 120, 300, 240, ['#0b1030', '#26306a'], '#2b2840', 'tg-win')}
      ${T(30, () => `<rect x="${(1190 + r() * 280).toFixed(0)}" y="${(240 + r() * 110).toFixed(0)}" width="6" height="8" fill="#ffd98a" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`)}
      <!-- posters -->
      <g transform="translate(120 110) rotate(-2)"><rect width="230" height="320" fill="#ff4f8a"/><circle cx="115" cy="130" r="70" fill="#ffd23f"/><rect x="40" y="230" width="150" height="16" fill="#fff"/><rect x="60" y="256" width="110" height="10" fill="#fff" opacity=".7"/><text x="115" y="140" text-anchor="middle" font-family="Arial Black" font-size="40" fill="#ff4f8a">LIVE</text></g>
      <g transform="translate(400 150) rotate(3)"><rect width="200" height="140" fill="#2bd1a0"/><text x="100" y="80" text-anchor="middle" font-family="Impact, Arial Black" font-size="44" fill="#1a1630">GG</text></g>
      <!-- LED strip along the ceiling -->
      <rect y="30" width="1600" height="10" fill="#ff3df0" class="tg-led"/>
      <rect y="30" width="1600" height="80" fill="url(#tg-ledglow)" class="tg-led"/>
      <!-- bed with clothes -->
      <rect x="-20" y="560" width="420" height="200" rx="18" fill="#3a3560"/><rect x="-20" y="540" width="420" height="40" rx="18" fill="#4a4578"/>
      <path d="M60 560 q 60 -30 120 0 q 40 20 90 -6 l 20 40 l -240 10 Z" fill="#e85a5a"/><path d="M220 570 q 40 -20 80 10 l -20 30 l -70 -10 Z" fill="#4ab0ff"/>
    `, K.rad('tg-wallglow', [[0, '#3df0ff', 0.22], [1, '#1a1630', 0]], 0.5, 0.55, 0.6) + K.lin('tg-ledglow', [[0, '#ff3df0', 0.45], [1, '#ff3df0', 0]]));
    const mid = K.svg(`
      <!-- desk -->
      <polygon points="200,640 1400,640 1600,900 0,900" fill="#2b2838"/><rect x="200" y="630" width="1200" height="14" fill="#3a3650"/>
      <rect x="200" y="640" width="1200" height="6" fill="#ff3df0" class="tg-led" opacity=".8"/>
      <!-- monitor with an original platformer game -->
      <rect x="770" y="560" width="60" height="80" fill="#15131f"/><ellipse cx="800" cy="640" rx="140" ry="14" fill="#15131f"/>
      <rect x="430" y="210" width="740" height="370" rx="14" fill="#0d0c14"/>
      <rect x="448" y="226" width="704" height="338" fill="url(#tg-gamesky)"/>
      <svg x="448" y="226" width="704" height="338" viewBox="0 0 704 338">
        <g class="tg-scroll">${T(2, (k) => `<g transform="translate(${k * 704} 0)">
          <path d="M0 250 l 80 -60 l 70 40 l 90 -80 l 110 90 l 80 -40 l 120 70 l 80 -50 l 74 40 V338 H0Z" fill="#3a6a9a"/>
          <rect y="280" width="704" height="58" fill="#5ac94a"/><rect y="296" width="704" height="42" fill="#8a5a34"/>
          ${T(8, (i) => `<rect x="${i * 88}" y="296" width="44" height="42" fill="#7a4a24"/>`)}
          <rect x="300" y="200" width="120" height="22" fill="#c98a4a"/><rect x="540" y="160" width="90" height="22" fill="#c98a4a"/>
          <circle cx="360" cy="180" r="9" fill="#ffd23f"/><circle cx="585" cy="140" r="9" fill="#ffd23f"/>`)}</g>
        <g class="tg-hero"><rect x="150" y="248" width="24" height="32" rx="4" fill="#ff5a5a"/><rect x="154" y="238" width="18" height="14" rx="4" fill="#f1c7a5"/><rect x="152" y="234" width="22" height="7" fill="#2b2b3a"/></g>
        <text x="20" y="34" font-family="Arial Black" font-size="22" fill="#fff">SCORE 04820</text><text x="684" y="34" text-anchor="end" font-family="Arial Black" font-size="22" fill="#ffd23f">x3 ♥</text>
      </svg>
      <rect x="448" y="226" width="704" height="338" fill="url(#tg-screen)" opacity=".25"/>
      <!-- keyboard with RGB, mouse, headset, can, phone -->
      <polygon points="500,700 1040,700 1080,790 460,790" fill="#1d1b26"/>
      ${T(4, (row) => T(14, (c) => `<rect x="${478 + row * -5 + c * (40 + row * 0.8)}" y="${708 + row * 20}" width="34" height="14" rx="3" fill="hsl(${(c * 24 + row * 30) % 360} 90% 60%)" class="tg-key"/>`))}
      <ellipse cx="1180" cy="760" rx="38" ry="56" fill="#1d1b26"/><path d="M1180 712 v 30" stroke="#3df0ff" stroke-width="4"/>
      <g transform="translate(300 600)"><path d="M0 0 q 70 -110 140 0" fill="none" stroke="#2b2838" stroke-width="16"/><rect x="-16" y="-10" width="32" height="56" rx="12" fill="#ff3df0"/><rect x="124" y="-10" width="32" height="56" rx="12" fill="#ff3df0"/></g>
      <g transform="translate(1290 600)"><rect x="-30" y="0" width="60" height="110" rx="10" fill="#2bd1a0"/><rect x="-30" y="0" width="60" height="16" rx="8" fill="#c4c4cc"/><path d="M-18 44 l 12 -16 l 0 14 l 18 -2 l -14 20 l 0 -12 Z" fill="#1a1630"/></g>
      <g transform="translate(360 780) rotate(-8)"><rect x="-60" y="-110" width="120" height="220" rx="18" fill="#111"/><rect x="-52" y="-100" width="104" height="200" rx="12" fill="#1f2a44" class="tg-phone"/><rect x="-44" y="-80" width="88" height="30" rx="8" fill="#2bd1a0" class="tg-notif"/><rect x="-44" y="-40" width="88" height="30" rx="8" fill="#ff5a8a" class="tg-notif n2"/></g>
    `, K.lin('tg-gamesky', [[0, '#7fd0ff'], [1, '#d8f2ff']]) + K.lin('tg-screen', [[0, '#fff'], [1, '#fff', 0]], 1, 1));
    const fg = K.svg(`
      <rect width="1600" height="900" fill="url(#tg-monglow)"/>
      <path d="M-40 900 Q -20 640 140 620 Q 220 620 230 700 L 230 900 Z" fill="#141220"/>
      <path d="M1640 900 Q 1620 640 1460 620 Q 1380 620 1370 700 L 1370 900 Z" fill="#141220"/>
    `, K.rad('tg-monglow', [[0, '#7fd0ff', 0.12], [1, '#000', 0.35]], 0.5, 0.42, 0.7));
    K.add('teen', {
      id: 'gaming', name: 'Your gaming setup', sound: 'lofi', focus: 800,
      layers: [{ svg: bg, depth: 0.15, blur: 2 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 1, blur: 5 }],
      css: `
        .tg-led { animation: rgb 6s linear infinite; }
        @keyframes rgb { to { filter: hue-rotate(360deg); } }
        .tg-key { animation: rgb 4s linear infinite; }
        .tg-scroll { animation: tgscroll 6s linear infinite; }
        @keyframes tgscroll { to { transform: translateX(-704px); } }
        .tg-hero { animation: tgjump 1.5s ease-in-out infinite; }
        @keyframes tgjump { 0%, 40%, 100% { transform: translateY(0); } 60% { transform: translateY(-80px); } 80% { transform: translateY(-50px); } }
        .tg-notif { animation: tgnotif 5s ease-in-out infinite; } .tg-notif.n2 { animation-delay: -2.5s; }
        @keyframes tgnotif { 0%, 50% { opacity: 0; } 60%, 90% { opacity: 1; } 100% { opacity: 0; } }`
    });
  }
})();
