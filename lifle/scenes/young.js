/* LIFLE scenes: YOUNG ADULT (age 25). See scenes/kit.js for how a scene is built. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, P = K.person, T = K.times;
  const HAND = "'Segoe Print','Comic Sans MS',cursive";

  /* ===================== 1. Your first apartment, late evening ===================== */
  {
    const r = K.rng(251);
    const city = T(16, (i) => {
      const x = 560 + i * 34 + r() * 10, h = 60 + r() * 170, w = 26 + r() * 20;
      return `<rect x="${x.toFixed(0)}" y="${(400 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${['#1d2340', '#252b4d', '#1a1f38'][i % 3]}"/>` +
        T(Math.floor(h / 22), (k) => r() < 0.45 ? `<rect class="${r() < 0.15 ? 'ya-win' : ''}" style="animation-delay:-${(r() * 6).toFixed(1)}s" x="${(x + 4 + (k % 2) * 11).toFixed(0)}" y="${(400 - h + 8 + Math.floor(k / 2) * 18).toFixed(0)}" width="7" height="9" fill="#ffd98a" opacity=".85"/>` : '');
    });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#3a3550"/>
      <!-- painted wall + a patch of exposed brick -->
      <rect width="1600" height="900" fill="url(#ya-wall)"/>
      <g opacity=".9">${T(9, (row) => T(7, (c) => `<rect x="${60 + c * 64 + (row % 2) * 32}" y="${80 + row * 30}" width="60" height="26" rx="2" fill="${['#8a4a3a', '#7a4030', '#94523e'][(row + c) % 3]}"/>`))}</g>
      <path d="M60 80 L 520 80 L 520 350 Q 400 330 300 360 T 60 340 Z" fill="none"/>
      <!-- the big window: the city at night -->
      <g><rect x="540" y="60" width="580" height="380" fill="url(#ya-night)"/>
        <circle cx="1040" cy="130" r="34" fill="#fff6d8"/><circle cx="1050" cy="124" r="30" fill="url(#ya-night)" opacity=".0"/>
        ${T(30, () => `<circle cx="${(560 + r() * 540).toFixed(0)}" cy="${(70 + r() * 140).toFixed(0)}" r="${(0.8 + r() * 1.4).toFixed(1)}" fill="#fff" class="ya-star" style="animation-delay:-${(r() * 3).toFixed(1)}s"/>`)}
        ${city}
        <g class="ya-plane"><circle cx="560" cy="110" r="3" fill="#ff5a5a"/><circle cx="572" cy="110" r="2" fill="#fff"/></g>
        <rect x="540" y="60" width="580" height="380" fill="none" stroke="#e9e2d6" stroke-width="18"/><rect x="824" y="60" width="12" height="380" fill="#e9e2d6"/>
        <rect x="520" y="440" width="620" height="22" rx="4" fill="#d9d0c2"/></g>
      <!-- fairy lights along the top -->
      <path d="M0 40 Q 200 90 400 40 T 800 40 T 1200 40 T 1600 40" fill="none" stroke="#2a2a2a" stroke-width="2"/>
      ${T(32, (i) => { const x = i * 50 + 10, y = 40 + Math.sin(((x % 400) / 400) * Math.PI) * 42; return `<circle cx="${x}" cy="${y.toFixed(1)}" r="7" fill="${['#ffd98a', '#ffb3c7', '#9fd8ff'][i % 3]}" class="ya-fairy" style="animation-delay:-${(i * 0.37).toFixed(2)}s"/><circle cx="${x}" cy="${y.toFixed(1)}" r="18" fill="${['#ffd98a', '#ffb3c7', '#9fd8ff'][i % 3]}" opacity=".18"/>`; })}
      <!-- posters + a shelf of records and books -->
      <g transform="rotate(-3 1290 210)"><rect x="1200" y="100" width="180" height="250" fill="#1a1a2a"/><circle cx="1290" cy="200" r="60" fill="#ff5a8a"/><circle cx="1290" cy="200" r="36" fill="#ffd23f"/><text x="1290" y="310" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="26" fill="#fff">SUNSET</text><text x="1290" y="334" text-anchor="middle" font-family="Arial" font-size="15" fill="#9fd8ff">LIVE · TOUR</text></g>
      <g transform="rotate(2 1480 200)"><rect x="1410" y="120" width="140" height="170" fill="#f4efe6"/><text x="1480" y="185" text-anchor="middle" font-family="${HAND}" font-size="24" fill="#3a6a5a">good</text><text x="1480" y="220" text-anchor="middle" font-family="${HAND}" font-size="30" fill="#e85a5a">vibes</text><text x="1480" y="250" text-anchor="middle" font-family="${HAND}" font-size="20" fill="#3a6a5a">only ✿</text></g>
      <rect x="1180" y="400" width="400" height="14" fill="#8a6a4a"/>
      ${T(12, (i) => `<rect x="${1190 + i * 18}" y="${330 + (i % 3) * 6}" width="15" height="${70 - (i % 3) * 6}" fill="${['#c84a4a', '#3a6aa8', '#e8b04a', '#4a8a6a', '#8a5aa8', '#2a2a2a'][i % 6]}"/>`)}
      <g transform="translate(1440 400)"><rect x="-20" y="-60" width="110" height="60" fill="#2a2a2a"/><circle cx="20" cy="-32" r="22" fill="#111"/><circle cx="20" cy="-32" r="7" fill="#e85a5a"/></g>
      <!-- hanging plant -->
      <g class="ya-hang" style="transform-origin:1160px 0px"><line x1="1160" y1="0" x2="1160" y2="150" stroke="#8a6a4a" stroke-width="2"/><path d="M1130 150 h60 l-8 36 h-44 Z" fill="#d97a4a"/>
        ${T(7, (i) => `<path d="M${1140 + i * 7} 160 q ${-30 + i * 10} ${60 + i * 8} ${-10 + i * 5} ${110 + i * 12}" fill="none" stroke="#4f9a4f" stroke-width="3"/>${T(5, (k) => `<ellipse cx="${1140 + i * 7 + (-12 + i * 4) * (k / 4)}" cy="${170 + k * (22 + i * 2)}" rx="7" ry="5" fill="${k % 2 ? '#5aaa5a' : '#3f8a3f'}"/>`)}`)}</g>
    `, K.lin('ya-wall', [[0, '#5a5478'], [1, '#3e3a58']]) + K.lin('ya-night', [[0, '#0e1430'], [0.7, '#2a2a5a'], [1, '#5a3a6a']]));
    const mid = K.svg(`
      <rect y="640" width="1600" height="260" fill="url(#ya-floor)"/>${T(12, (i) => `<rect y="${650 + i * 22}" width="1600" height="2" fill="#5a4030" opacity=".5"/>`)}
      <!-- rug -->
      <ellipse cx="820" cy="790" rx="470" ry="90" fill="#c9a8d8"/><ellipse cx="820" cy="790" rx="420" ry="72" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="14 10" opacity=".6"/>
      <!-- mattress on the floor -->
      <g><rect x="40" y="560" width="460" height="110" rx="20" fill="#f2efe8"/><path d="M40 600 Q 250 560 500 600 L 500 670 L 40 670 Z" fill="#7aa0d8"/><path d="M40 600 Q 250 560 500 600" fill="none" stroke="#5a80b8" stroke-width="4"/>
        ${T(6, (i) => `<path d="M${80 + i * 70} 606 q 20 20 0 50" fill="none" stroke="#5a80b8" stroke-width="2" opacity=".6"/>`)}
        <ellipse cx="130" cy="575" rx="70" ry="26" fill="#fff"/><ellipse cx="130" cy="575" rx="70" ry="26" fill="none" stroke="#d9d4ca" stroke-width="3"/></g>
      <!-- moving boxes still not unpacked -->
      ${[[600, 640, 150, 120, 'KITCHEN'], [760, 660, 120, 100, 'BOOKS'], [660, 540, 130, 100, 'MISC??']].map(([x, y, w, h, label]) => `<g><rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="#c99a62"/><rect x="${x}" y="${y - h}" width="${w}" height="${h * 0.16}" fill="#b88a52"/><rect x="${x + w / 2 - 12}" y="${y - h}" width="24" height="${h}" fill="#d9c49a" opacity=".7"/><text x="${x + w / 2}" y="${y - h / 2 + 6}" text-anchor="middle" font-family="${HAND}" font-weight="700" font-size="20" fill="#3a2a1a">${label}</text></g>`).join('')}
      <!-- the cat on the sill, tail swishing -->
      <g transform="translate(980 438)"><ellipse cx="0" cy="0" rx="54" ry="26" fill="#2a2a2a"/><circle cx="48" cy="-14" r="22" fill="#2a2a2a"/><path d="M34 -30 l 4 -20 l 12 14 Z M56 -32 l 8 -18 l 6 18 Z" fill="#2a2a2a"/><circle cx="44" cy="-16" r="3.5" fill="#ffd23f" class="k-blink" style="transform-origin:44px -16px"/><circle cx="58" cy="-16" r="3.5" fill="#ffd23f" class="k-blink" style="transform-origin:58px -16px"/>
        <g class="ya-tail" style="transform-origin:-50px 4px"><path d="M-50 4 q -40 20 -40 60 q 0 20 14 24" fill="none" stroke="#2a2a2a" stroke-width="12" stroke-linecap="round"/></g></g>
      <!-- standing lamp -->
      <g><rect x="1460" y="380" width="8" height="280" fill="#333"/><ellipse cx="1464" cy="660" rx="40" ry="10" fill="#333"/><path d="M1410 380 L 1518 380 L 1496 320 L 1432 320 Z" fill="#f2e2b8"/><ellipse cx="1464" cy="420" rx="160" ry="120" fill="url(#ya-glow)" class="ya-lamp"/></g>
      <!-- the desk (a box) with the laptop: job applications -->
      <g transform="translate(1150 700)"><rect x="-150" y="-120" width="300" height="120" fill="#c99a62"/><rect x="-150" y="-128" width="300" height="12" fill="#b88a52"/>
        <polygon points="-110,-128 110,-128 126,-118 -126,-118" fill="#a9acb2"/><rect x="-100" y="-268" width="200" height="140" rx="8" fill="#2b2e33"/><rect x="-90" y="-258" width="180" height="120" fill="#f4f6fa"/>
        <rect x="-90" y="-258" width="180" height="18" fill="#2a6ad8"/><text x="-82" y="-245" font-family="Arial" font-weight="700" font-size="11" fill="#fff">Applications (12)</text>
        ${T(5, (i) => `<rect x="-82" y="${-232 + i * 18}" width="${110 + (i % 2) * 30}" height="8" rx="3" fill="#c9d1dc"/><text x="60" y="${-224 + i * 18}" font-family="Arial" font-size="9" font-weight="700" fill="${['#e8803a', '#c0392b', '#e8803a', '#3a8a5a', '#c0392b'][i]}">${['PENDING', 'NO', 'PENDING', 'INTERVIEW!', 'NO'][i]}</text>`)}
        <rect x="58" y="-161" width="44" height="3" fill="#2a6ad8" class="ao-cursor"/></g>
      <!-- cup noodles, steaming -->
      <g transform="translate(1330 640)"><path d="M-30 -60 L 30 -60 L 22 0 L -22 0 Z" fill="#fff"/><rect x="-30" y="-46" width="60" height="16" fill="#e85a3a"/><text y="-34" text-anchor="middle" font-family="Arial" font-weight="900" font-size="10" fill="#fff">NOODLES</text><ellipse cy="-60" rx="30" ry="6" fill="#e8c06a"/><line x1="-6" y1="-60" x2="18" y2="-110" stroke="#c9a070" stroke-width="4"/><line x1="4" y1="-60" x2="26" y2="-108" stroke="#c9a070" stroke-width="4"/>
        <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"><path class="ak-steam" d="M-14 -70 q -12 -20 0 -40 q 12 -20 0 -40"/><path class="ak-steam" style="animation-delay:-1.4s" d="M10 -70 q 12 -20 0 -40 q -12 -20 0 -40"/></g></g>
      <!-- drying rack with laundry -->
      <g><path d="M240 660 L 300 470 M420 660 L 360 470 M240 470 H 420" stroke="#bfc4c9" stroke-width="6"/>${T(4, (i) => `<line x1="250" y1="${500 + i * 30}" x2="410" y2="${500 + i * 30}" stroke="#bfc4c9" stroke-width="3"/>`)}
        <path d="M270 500 h50 v60 l -10 -6 l -10 6 l -10 -6 l -10 6 l -10 -6 Z" fill="#ff9ab0"/><rect x="330" y="530" width="60" height="44" fill="#4a7bd1"/><path d="M330 530 l -10 20 h10 M390 530 l 10 20 h-10" fill="#4a7bd1"/><rect x="300" y="560" width="22" height="50" fill="#333"/></g>
    `, K.lin('ya-floor', [[0, '#7a5a40'], [1, '#5a3f2c']]) + K.rad('ya-glow', [[0, '#ffe7a8', 0.45], [1, '#ffe7a8', 0]]));
    const fg = K.svg(`
      <!-- your phone on the floor: a dating app match pops up -->
      <g transform="translate(400 850) rotate(-8)"><rect x="-80" y="-150" width="160" height="300" rx="22" fill="#111"/><rect x="-72" y="-140" width="144" height="280" rx="16" fill="#26213a"/>
        <g class="ya-match"><rect x="-64" y="-120" width="128" height="120" rx="12" fill="#ff5a7a"/><text y="-80" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="17" fill="#fff">IT'S A</text><text y="-56" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="22" fill="#fff">MATCH!</text><path d="M-10 -34 q -14 -14 0 -22 q 10 -4 10 6 q 0 -10 10 -6 q 14 8 0 22 l -10 10 Z" fill="#fff"/></g></g>
      <rect width="1600" height="900" fill="url(#ya-vig)"/>
    `, K.vignette('ya-vig', '#0c0a18', 0.5));
    K.add('young', {
      id: 'apartment', name: 'Your first apartment', sound: 'apartment', focus: 900,
      layers: [{ svg: bg, depth: 0.12, blur: 1.2 }, { svg: mid, depth: 0.38 }, { svg: fg, depth: 0.85, blur: 2 }],
      css: `
        .ya-star { animation: twinkle 2.2s ease-in-out infinite alternate; }
        .ya-win { animation: yawin 6s steps(1) infinite; }
        @keyframes yawin { 0%, 45% { opacity: .9; } 46%, 100% { opacity: .1; } }
        .ya-plane { animation: yaplane 26s linear infinite; }
        @keyframes yaplane { from { transform: translate(0, 0); } to { transform: translate(560px, -30px); } }
        .ya-fairy { animation: twinkle 1.6s ease-in-out infinite alternate; }
        .ya-hang { animation: yahang 5s ease-in-out infinite alternate; }
        @keyframes yahang { from { transform: rotate(-1.6deg); } to { transform: rotate(1.6deg); } }
        /* The cat's tail: slow, lazy swishes that change size, with a quick flick now and then. */
        .ya-tail { animation: yatail 5.4s ease-in-out infinite; }
        @keyframes yatail { 0%, 100% { transform: rotate(-8deg); } 20% { transform: rotate(10deg); } 38% { transform: rotate(-4deg); } 52% { transform: rotate(14deg); }
          56% { transform: rotate(6deg); } 60% { transform: rotate(16deg); } 78% { transform: rotate(-12deg); } }
        .ya-lamp { animation: glow 4s ease-in-out infinite alternate; }
        .ao-cursor { animation: blink 1s steps(1) infinite; }
        .ak-steam { animation: steam 3s ease-in-out infinite; }
        .ya-match { animation: yamatch 6s ease-in-out infinite; transform-origin: 0 -60px; }
        @keyframes yamatch { 0%, 50% { opacity: 0; transform: scale(.6); } 56% { opacity: 1; transform: scale(1.08); } 60%, 92% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }`
    });
  }

  /* ===================== 2. The coffee shop where you work on your laptop ===================== */
  {
    const r = K.rng(252);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#e9dcc8"/>
      <!-- street window on the left with people walking past -->
      <g><rect x="0" y="60" width="430" height="480" fill="url(#yc-street)"/>
        <rect x="0" y="420" width="430" height="120" fill="#9aa0a8"/><rect x="0" y="410" width="430" height="10" fill="#c9cdd2"/>
        ${T(4, (i) => `<rect x="${i * 120 - 20}" y="${140 - (i % 2) * 40}" width="100" height="${280 + (i % 2) * 40}" fill="${['#c98a6a', '#a8b8c8', '#d8b88a', '#8aa898'][i]}"/>` + T(6, (k) => `<rect x="${i * 120 - 6 + (k % 2) * 42}" y="${(170 - (i % 2) * 40) + Math.floor(k / 2) * 70}" width="28" height="40" fill="#f4f0e6" opacity=".8"/>`))}
        ${[0, 1, 2].map((i) => `<g class="yc-walk w${i}">${P({ x: 0, y: 470, h: 120, hairStyle: ['long', 'cap', 'bun'][i], top: ['#e85a5a', '#3a6aa8', '#e8b04a'][i], hair: ['#2a1a10', '#4a2a1a', '#8a5a2a'][i], capColor: '#2a2a2a', walk: 'walk' })}</g>`).join('')}
        <rect x="0" y="60" width="430" height="480" fill="#fff" opacity=".12"/>
        <rect x="430" y="40" width="24" height="520" fill="#4a3426"/><rect x="0" y="40" width="454" height="22" fill="#4a3426"/><rect x="0" y="290" width="430" height="10" fill="#4a3426"/>
        <text x="215" y="270" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="44" fill="#fff" opacity=".8" transform="scale(-1 1) translate(-430 0)">Bean There</text></g>
      <!-- chalkboard menu -->
      <g><rect x="600" y="70" width="560" height="250" rx="8" fill="#2a2e2a" stroke="#8a6a4a" stroke-width="12"/>
        <text x="880" y="118" text-anchor="middle" font-family="${HAND}" font-size="34" fill="#fff">~ MENU ~</text>
        ${[['Latte', '4.20'], ['Flat white', '3.90'], ['Oat cortado', '4.50'], ['Matcha', '4.80'], ['Iced americano', '3.60']].map(([n, p], i) => `<text x="640" y="${160 + i * 32}" font-family="${HAND}" font-size="22" fill="#f4efe6">${n}</text><text x="1120" y="${160 + i * 32}" text-anchor="end" font-family="${HAND}" font-size="22" fill="#ffd98a">${p}</text>`).join('')}
        <path d="M1040 120 q 20 -20 40 0 q 20 20 40 0" stroke="#ff9ab0" stroke-width="3" fill="none"/></g>
      <!-- shelves with mugs and jars -->
      <rect x="1220" y="150" width="340" height="10" fill="#7a5a3a"/><rect x="1220" y="260" width="340" height="10" fill="#7a5a3a"/>
      ${T(6, (i) => `<g transform="translate(${1250 + i * 52} 150)"><rect x="-16" y="-36" width="32" height="36" rx="4" fill="${['#f4efe6', '#3a6a8a', '#e85a5a', '#f4efe6', '#e8b04a', '#4a8a6a'][i]}"/><path d="M16 -28 q 10 0 10 10 q 0 10 -10 10" fill="none" stroke="${['#f4efe6', '#3a6a8a', '#e85a5a', '#f4efe6', '#e8b04a', '#4a8a6a'][i]}" stroke-width="4"/></g>`)}
      ${T(5, (i) => `<g transform="translate(${1260 + i * 64} 260)"><rect x="-22" y="-74" width="44" height="74" rx="6" fill="#dfe8e8" opacity=".85"/><rect x="-20" y="-40" width="40" height="38" rx="4" fill="${['#5a3a1a', '#8a5a2a', '#3a2a1a', '#a87a4a', '#6a4a2a'][i]}"/><rect x="-24" y="-82" width="48" height="10" rx="3" fill="#2a2a2a"/></g>`)}
      <!-- pendant lamps -->
      ${T(4, (i) => `<g class="yc-pend" style="transform-origin:${560 + i * 180}px 0px;animation-delay:-${i * 0.8}s"><line x1="${560 + i * 180}" y1="0" x2="${560 + i * 180}" y2="${360 - (i % 2) * 30}" stroke="#333" stroke-width="2"/><path d="M${520 + i * 180} ${400 - (i % 2) * 30} q 40 -60 80 0 Z" fill="#2a2a2a"/><ellipse cx="${560 + i * 180}" cy="${402 - (i % 2) * 30}" rx="24" ry="8" fill="#ffe7a8"/><ellipse cx="${560 + i * 180}" cy="${440 - (i % 2) * 30}" rx="90" ry="60" fill="url(#yc-glow)"/></g>`)}
    `, K.lin('yc-street', [[0, '#bfe0f5'], [1, '#f4f0e6']]) + K.rad('yc-glow', [[0, '#ffe7a8', 0.4], [1, '#ffe7a8', 0]]));
    const mid = K.svg(`
      <!-- the counter, the barista and the espresso machine -->
      <rect x="560" y="440" width="1040" height="200" fill="#5a3a26"/><rect x="560" y="430" width="1040" height="18" fill="#2a2a2a"/>
      ${T(13, (i) => `<rect x="${570 + i * 80}" y="460" width="70" height="170" fill="#6a4632"/>`)}
      ${P({ x: 1000, y: 520, h: 230, hairStyle: 'bun', hair: '#2a1a10', top: '#3a3a3a', skin: '#c68a5e', walk: 'walk', cls: 'yc-barista' })}
      <g transform="translate(1260 430)"><rect x="-130" y="-150" width="260" height="150" rx="14" fill="#c9cdd2"/><rect x="-130" y="-150" width="260" height="36" rx="12" fill="#e8ecef"/><rect x="-110" y="-100" width="220" height="50" rx="6" fill="#2a2e33"/>
        <circle cx="-70" cy="-75" r="14" fill="#c9cdd2"/><circle cx="70" cy="-75" r="14" fill="#c9cdd2"/><rect x="-90" y="-50" width="40" height="22" fill="#4a4e54"/><rect x="50" y="-50" width="40" height="22" fill="#4a4e54"/>
        <rect x="-80" y="-24" width="20" height="24" fill="#fff"/><path d="M-70 -28 v -0" stroke="#5a3a1a" stroke-width="4" class="yc-pour"/><rect x="-72" y="-28" width="4" height="10" fill="#5a3a1a" class="yc-pour"/>
        <path d="M130 -110 l 30 40" stroke="#c9cdd2" stroke-width="8"/>
        <g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".6"><path class="yc-hiss" d="M160 -70 q 20 -30 0 -60 q -20 -30 0 -60"/><path class="yc-hiss h2" d="M170 -70 q -20 -30 0 -60 q 20 -30 0 -60"/></g></g>
      <!-- pastry case -->
      <g><rect x="620" y="360" width="250" height="80" rx="6" fill="#dff1f5" opacity=".6"/>${T(5, (i) => `<path d="M${640 + i * 46} 420 q 20 -36 40 0 Z" fill="${['#d9a35a', '#c9803a', '#e8c06a', '#a8703a', '#d9a35a'][i]}"/>`)}<rect x="620" y="360" width="250" height="80" rx="6" fill="none" stroke="#c9cdd2" stroke-width="4"/></g>
      <!-- other people on laptops -->
      <rect x="0" y="560" width="1600" height="340" fill="url(#yc-floor)"/>
      ${P({ x: 150, y: 680, h: 200, sit: true, hairStyle: 'long', hair: '#8a4a2a', top: '#7a9a8a', glasses: true })}
      <g><rect x="60" y="640" width="200" height="14" rx="6" fill="#c99a62"/><rect x="150" y="654" width="10" height="90" fill="#7a5a3a"/><rect x="100" y="596" width="90" height="46" rx="4" fill="#bfc4c9" transform="skewX(-10)"/><circle cx="220" cy="628" r="12" fill="#fff"/></g>
      ${P({ x: 420, y: 700, h: 200, sit: true, hairStyle: 'curly', hair: '#1a1a1a', top: '#e8b04a', skin: '#8a5a3a', view: 'back' })}
      <g><circle cx="420" cy="720" r="70" fill="#c99a62"/><rect x="414" y="720" width="12" height="90" fill="#7a5a3a"/></g>
    `, K.lin('yc-floor', [[0, '#8a6a4a'], [1, '#6a4a32']]));
    const fg = K.svg(`
      <!-- your table: laptop with your cover letter, latte with a heart, croissant -->
      <path d="M0 760 Q 800 700 1600 760 V900 H0Z" fill="#c99a62"/><path d="M0 760 Q 800 700 1600 760" fill="none" stroke="#a87a4a" stroke-width="8"/>
      <g transform="translate(820 830)"><polygon points="-260,0 260,0 300,40 -300,40" fill="#bfc4c9"/><rect x="-240" y="-290" width="480" height="290" rx="14" fill="#2b2e33"/><rect x="-224" y="-276" width="448" height="262" fill="#fbfbf8"/>
        <rect x="-224" y="-276" width="448" height="26" fill="#2a5ab8"/><text x="-212" y="-258" font-family="Arial" font-size="13" font-weight="700" fill="#fff">Cover_Letter_v7_FINAL_final.docx</text>
        <text x="-190" y="-214" font-family="Georgia, serif" font-size="16" fill="#222">Dear Hiring Manager,</text>
        ${T(6, (i) => `<rect x="-190" y="${-196 + i * 22}" width="${360 - (i % 3) * 60}" height="8" rx="3" fill="#c9cbd0"/>`)}
        <text x="-190" y="-40" font-family="Georgia, serif" font-size="16" fill="#222">I am a passionate team player</text><rect x="58" y="-54" width="3" height="18" fill="#222" class="ao-cursor"/>
        <circle cx="0" cy="-283" r="3" fill="#444"/></g>
      <g transform="translate(1260 800)"><ellipse cy="40" rx="110" ry="24" fill="#f4efe6"/><path d="M-70 -50 h 140 l -14 92 h -112 Z" fill="#f4efe6"/><path d="M70 -30 q 44 0 44 32 q 0 32 -44 32" fill="none" stroke="#f4efe6" stroke-width="12"/>
        <ellipse cy="-50" rx="70" ry="16" fill="#c9905a"/><path d="M0 -40 q -22 -18 -8 -24 q 8 -2 8 6 q 0 -8 8 -6 q 14 6 -8 24" fill="#fbf2e2"/>
        <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"><path class="ak-steam" d="M-20 -60 q -14 -20 0 -40 q 14 -20 0 -40"/><path class="ak-steam" style="animation-delay:-1.5s" d="M20 -60 q 14 -20 0 -40 q -14 -20 0 -40"/></g></g>
      <g transform="translate(330 820) rotate(-10)"><ellipse cy="30" rx="120" ry="22" fill="#fff"/><path d="M-90 10 Q -60 -50 0 -54 Q 60 -50 90 10 Q 0 30 -90 10 Z" fill="#d9a35a"/>${T(4, (i) => `<path d="M${-60 + i * 36} -40 q 10 24 0 46" stroke="#b07a3a" stroke-width="4" fill="none"/>`)}</g>
      <rect width="1600" height="900" fill="url(#yc-vig)"/>
    `, K.vignette('yc-vig', '#2a1a10', 0.35));
    K.add('young', {
      id: 'cafe', name: 'Your local coffee shop', sound: 'cafe', focus: 860,
      layers: [{ svg: bg, depth: 0.12, blur: 1.2 }, { svg: mid, depth: 0.35 }, { svg: fg, depth: 0.7 }],
      css: `
        .yc-walk { animation: ycwalk 14s linear infinite; } .yc-walk.w1 { animation-duration: 18s; animation-delay: -7s; } .yc-walk.w2 { animation-duration: 16s; animation-delay: -12s; animation-direction: reverse; }
        @keyframes ycwalk { from { transform: translateX(-80px); } to { transform: translateX(520px); } }
        /* The barista walks to the espresso machine, works it, and walks back. Their legs and arms
           step in time with the walk (made by a small script, so every step lines up). */
        .yc-barista { animation: ycbar 9s linear infinite; }
        .yc-barista .k-bob, .yc-barista .k-hips { animation: none !important; }
        .yc-barista .k-leg { animation: ycleg 9s linear infinite !important; } .yc-barista .k-leg-b { animation-name: ycleg2 !important; }
        .yc-barista .k-arm { animation: ycarm 9s linear infinite !important; } .yc-barista .k-arm-r { animation-name: ycarm2 !important; }
        @keyframes ycbar { 0%, 14% { transform: translate(0px, 0px); } 14.75% { transform: translate(0.1px, -0.29px); } 15.50% { transform: translate(0.6px, -0.00px); } 16.25% { transform: translate(1.9px, -0.88px); } 17.00% { transform: translate(4.3px, -1.67px); } 17.75% { transform: translate(8.2px, -1.47px); } 18.50% { transform: translate(13.6px, -0.00px); } 19.25% { transform: translate(20.7px, -1.77px); } 20.00% { transform: translate(29.3px, -2.50px); } 20.75% { transform: translate(39.4px, -1.77px); } 21.50% { transform: translate(50.6px, -0.00px); } 22.25% { transform: translate(62.6px, -1.77px); } 23.00% { transform: translate(75.0px, -2.50px); } 23.75% { transform: translate(87.4px, -1.77px); } 24.50% { transform: translate(99.4px, -0.00px); } 25.25% { transform: translate(110.6px, -1.77px); } 26.00% { transform: translate(120.7px, -2.50px); } 26.75% { transform: translate(129.3px, -1.77px); } 27.50% { transform: translate(136.4px, -0.00px); } 28.25% { transform: translate(141.8px, -1.47px); } 29.00% { transform: translate(145.7px, -1.67px); } 29.75% { transform: translate(148.1px, -0.88px); } 30.50% { transform: translate(149.4px, -0.00px); } 31.25% { transform: translate(149.9px, -0.29px); } 32.00% { transform: translate(150.0px, -0.00px); } 62% { transform: translate(150px, 0px); } 62.75% { transform: translate(149.9px, -0.29px); } 63.50% { transform: translate(149.4px, -0.00px); } 64.25% { transform: translate(148.1px, -0.88px); } 65.00% { transform: translate(145.7px, -1.67px); } 65.75% { transform: translate(141.8px, -1.47px); } 66.50% { transform: translate(136.4px, -0.00px); } 67.25% { transform: translate(129.3px, -1.77px); } 68.00% { transform: translate(120.7px, -2.50px); } 68.75% { transform: translate(110.6px, -1.77px); } 69.50% { transform: translate(99.4px, -0.00px); } 70.25% { transform: translate(87.4px, -1.77px); } 71.00% { transform: translate(75.0px, -2.50px); } 71.75% { transform: translate(62.6px, -1.77px); } 72.50% { transform: translate(50.6px, -0.00px); } 73.25% { transform: translate(39.4px, -1.77px); } 74.00% { transform: translate(29.3px, -2.50px); } 74.75% { transform: translate(20.7px, -1.77px); } 75.50% { transform: translate(13.6px, -0.00px); } 76.25% { transform: translate(8.2px, -1.47px); } 77.00% { transform: translate(4.3px, -1.67px); } 77.75% { transform: translate(1.9px, -0.88px); } 78.50% { transform: translate(0.6px, -0.00px); } 79.25% { transform: translate(0.1px, -0.29px); } 80.00% { transform: translate(0.0px, -0.00px); } 80%, 100% { transform: translate(0px, 0px); } }
        @keyframes ycleg { 0%, 14% { transform: rotate(0deg); } 14.75% { transform: rotate(11.3deg); } 15.50% { transform: rotate(16.0deg); } 16.25% { transform: rotate(11.3deg); } 17.00% { transform: rotate(0.0deg); } 17.75% { transform: rotate(-11.3deg); } 18.50% { transform: rotate(-16.0deg); } 19.25% { transform: rotate(-11.3deg); } 20.00% { transform: rotate(-0.0deg); } 20.75% { transform: rotate(11.3deg); } 21.50% { transform: rotate(16.0deg); } 22.25% { transform: rotate(11.3deg); } 23.00% { transform: rotate(0.0deg); } 23.75% { transform: rotate(-11.3deg); } 24.50% { transform: rotate(-16.0deg); } 25.25% { transform: rotate(-11.3deg); } 26.00% { transform: rotate(-0.0deg); } 26.75% { transform: rotate(11.3deg); } 27.50% { transform: rotate(16.0deg); } 28.25% { transform: rotate(11.3deg); } 29.00% { transform: rotate(0.0deg); } 29.75% { transform: rotate(-11.3deg); } 30.50% { transform: rotate(-16.0deg); } 31.25% { transform: rotate(-11.3deg); } 32.00% { transform: rotate(-0.0deg); } 62% { transform: rotate(0deg); } 62.75% { transform: rotate(11.3deg); } 63.50% { transform: rotate(16.0deg); } 64.25% { transform: rotate(11.3deg); } 65.00% { transform: rotate(0.0deg); } 65.75% { transform: rotate(-11.3deg); } 66.50% { transform: rotate(-16.0deg); } 67.25% { transform: rotate(-11.3deg); } 68.00% { transform: rotate(-0.0deg); } 68.75% { transform: rotate(11.3deg); } 69.50% { transform: rotate(16.0deg); } 70.25% { transform: rotate(11.3deg); } 71.00% { transform: rotate(0.0deg); } 71.75% { transform: rotate(-11.3deg); } 72.50% { transform: rotate(-16.0deg); } 73.25% { transform: rotate(-11.3deg); } 74.00% { transform: rotate(-0.0deg); } 74.75% { transform: rotate(11.3deg); } 75.50% { transform: rotate(16.0deg); } 76.25% { transform: rotate(11.3deg); } 77.00% { transform: rotate(0.0deg); } 77.75% { transform: rotate(-11.3deg); } 78.50% { transform: rotate(-16.0deg); } 79.25% { transform: rotate(-11.3deg); } 80.00% { transform: rotate(-0.0deg); } 80%, 100% { transform: rotate(0deg); } }
        @keyframes ycleg2 { 0%, 14% { transform: rotate(0deg); } 14.75% { transform: rotate(-11.3deg); } 15.50% { transform: rotate(-16.0deg); } 16.25% { transform: rotate(-11.3deg); } 17.00% { transform: rotate(-0.0deg); } 17.75% { transform: rotate(11.3deg); } 18.50% { transform: rotate(16.0deg); } 19.25% { transform: rotate(11.3deg); } 20.00% { transform: rotate(0.0deg); } 20.75% { transform: rotate(-11.3deg); } 21.50% { transform: rotate(-16.0deg); } 22.25% { transform: rotate(-11.3deg); } 23.00% { transform: rotate(-0.0deg); } 23.75% { transform: rotate(11.3deg); } 24.50% { transform: rotate(16.0deg); } 25.25% { transform: rotate(11.3deg); } 26.00% { transform: rotate(0.0deg); } 26.75% { transform: rotate(-11.3deg); } 27.50% { transform: rotate(-16.0deg); } 28.25% { transform: rotate(-11.3deg); } 29.00% { transform: rotate(-0.0deg); } 29.75% { transform: rotate(11.3deg); } 30.50% { transform: rotate(16.0deg); } 31.25% { transform: rotate(11.3deg); } 32.00% { transform: rotate(0.0deg); } 62% { transform: rotate(0deg); } 62.75% { transform: rotate(-11.3deg); } 63.50% { transform: rotate(-16.0deg); } 64.25% { transform: rotate(-11.3deg); } 65.00% { transform: rotate(-0.0deg); } 65.75% { transform: rotate(11.3deg); } 66.50% { transform: rotate(16.0deg); } 67.25% { transform: rotate(11.3deg); } 68.00% { transform: rotate(0.0deg); } 68.75% { transform: rotate(-11.3deg); } 69.50% { transform: rotate(-16.0deg); } 70.25% { transform: rotate(-11.3deg); } 71.00% { transform: rotate(-0.0deg); } 71.75% { transform: rotate(11.3deg); } 72.50% { transform: rotate(16.0deg); } 73.25% { transform: rotate(11.3deg); } 74.00% { transform: rotate(0.0deg); } 74.75% { transform: rotate(-11.3deg); } 75.50% { transform: rotate(-16.0deg); } 76.25% { transform: rotate(-11.3deg); } 77.00% { transform: rotate(-0.0deg); } 77.75% { transform: rotate(11.3deg); } 78.50% { transform: rotate(16.0deg); } 79.25% { transform: rotate(11.3deg); } 80.00% { transform: rotate(0.0deg); } 80%, 100% { transform: rotate(0deg); } }
        @keyframes ycarm { 0%, 14% { transform: rotate(0deg); } 14.75% { transform: rotate(-7.8deg); } 15.50% { transform: rotate(-11.0deg); } 16.25% { transform: rotate(-7.8deg); } 17.00% { transform: rotate(-0.0deg); } 17.75% { transform: rotate(7.8deg); } 18.50% { transform: rotate(11.0deg); } 19.25% { transform: rotate(7.8deg); } 20.00% { transform: rotate(0.0deg); } 20.75% { transform: rotate(-7.8deg); } 21.50% { transform: rotate(-11.0deg); } 22.25% { transform: rotate(-7.8deg); } 23.00% { transform: rotate(-0.0deg); } 23.75% { transform: rotate(7.8deg); } 24.50% { transform: rotate(11.0deg); } 25.25% { transform: rotate(7.8deg); } 26.00% { transform: rotate(0.0deg); } 26.75% { transform: rotate(-7.8deg); } 27.50% { transform: rotate(-11.0deg); } 28.25% { transform: rotate(-7.8deg); } 29.00% { transform: rotate(-0.0deg); } 29.75% { transform: rotate(7.8deg); } 30.50% { transform: rotate(11.0deg); } 31.25% { transform: rotate(7.8deg); } 32.00% { transform: rotate(0.0deg); } 62% { transform: rotate(0deg); } 62.75% { transform: rotate(-7.8deg); } 63.50% { transform: rotate(-11.0deg); } 64.25% { transform: rotate(-7.8deg); } 65.00% { transform: rotate(-0.0deg); } 65.75% { transform: rotate(7.8deg); } 66.50% { transform: rotate(11.0deg); } 67.25% { transform: rotate(7.8deg); } 68.00% { transform: rotate(0.0deg); } 68.75% { transform: rotate(-7.8deg); } 69.50% { transform: rotate(-11.0deg); } 70.25% { transform: rotate(-7.8deg); } 71.00% { transform: rotate(-0.0deg); } 71.75% { transform: rotate(7.8deg); } 72.50% { transform: rotate(11.0deg); } 73.25% { transform: rotate(7.8deg); } 74.00% { transform: rotate(0.0deg); } 74.75% { transform: rotate(-7.8deg); } 75.50% { transform: rotate(-11.0deg); } 76.25% { transform: rotate(-7.8deg); } 77.00% { transform: rotate(-0.0deg); } 77.75% { transform: rotate(7.8deg); } 78.50% { transform: rotate(11.0deg); } 79.25% { transform: rotate(7.8deg); } 80.00% { transform: rotate(0.0deg); } 80%, 100% { transform: rotate(0deg); } }
        @keyframes ycarm2 { 0%, 14% { transform: rotate(0deg); } 14.75% { transform: rotate(7.8deg); } 15.50% { transform: rotate(11.0deg); } 16.25% { transform: rotate(7.8deg); } 17.00% { transform: rotate(0.0deg); } 17.75% { transform: rotate(-7.8deg); } 18.50% { transform: rotate(-11.0deg); } 19.25% { transform: rotate(-7.8deg); } 20.00% { transform: rotate(-0.0deg); } 20.75% { transform: rotate(7.8deg); } 21.50% { transform: rotate(11.0deg); } 22.25% { transform: rotate(7.8deg); } 23.00% { transform: rotate(0.0deg); } 23.75% { transform: rotate(-7.8deg); } 24.50% { transform: rotate(-11.0deg); } 25.25% { transform: rotate(-7.8deg); } 26.00% { transform: rotate(-0.0deg); } 26.75% { transform: rotate(7.8deg); } 27.50% { transform: rotate(11.0deg); } 28.25% { transform: rotate(7.8deg); } 29.00% { transform: rotate(0.0deg); } 29.75% { transform: rotate(-7.8deg); } 30.50% { transform: rotate(-11.0deg); } 31.25% { transform: rotate(-7.8deg); } 32% { transform: rotate(0deg); } 35% { transform: rotate(-30deg); } 39% { transform: rotate(-36deg); } 42% { transform: rotate(-27deg); } 46% { transform: rotate(-36deg); } 49% { transform: rotate(-28deg); } 54% { transform: rotate(-33deg); } 59% { transform: rotate(-30deg); } 62% { transform: rotate(0deg); } 62.75% { transform: rotate(7.8deg); } 63.50% { transform: rotate(11.0deg); } 64.25% { transform: rotate(7.8deg); } 65.00% { transform: rotate(0.0deg); } 65.75% { transform: rotate(-7.8deg); } 66.50% { transform: rotate(-11.0deg); } 67.25% { transform: rotate(-7.8deg); } 68.00% { transform: rotate(-0.0deg); } 68.75% { transform: rotate(7.8deg); } 69.50% { transform: rotate(11.0deg); } 70.25% { transform: rotate(7.8deg); } 71.00% { transform: rotate(0.0deg); } 71.75% { transform: rotate(-7.8deg); } 72.50% { transform: rotate(-11.0deg); } 73.25% { transform: rotate(-7.8deg); } 74.00% { transform: rotate(-0.0deg); } 74.75% { transform: rotate(7.8deg); } 75.50% { transform: rotate(11.0deg); } 76.25% { transform: rotate(7.8deg); } 77.00% { transform: rotate(0.0deg); } 77.75% { transform: rotate(-7.8deg); } 78.50% { transform: rotate(-11.0deg); } 79.25% { transform: rotate(-7.8deg); } 80.00% { transform: rotate(-0.0deg); } 80%, 100% { transform: rotate(0deg); } }
        .yc-pend { animation: ycpend 6s ease-in-out infinite alternate; }
        @keyframes ycpend { from { transform: rotate(-.8deg); } to { transform: rotate(.8deg); } }
        /* Steam wand and coffee stream work while the barista is at the machine (32%-62% of their 9s loop):
           milk is steamed while the shot pulls, as baristas do. */
        .yc-hiss { animation: ychiss 9s ease-out infinite; } .yc-hiss.h2 { animation-delay: -.3s; }
        @keyframes ychiss { 0%, 40% { opacity: 0; transform: translateY(0); } 44% { opacity: .8; } 50% { opacity: .5; transform: translateY(-30px); } 52% { opacity: .85; transform: translateY(-8px); } 60% { opacity: 0; transform: translateY(-60px); } 100% { opacity: 0; transform: translateY(-60px); } }
        .yc-pour { animation: ycpour 9s steps(1) infinite; }
        @keyframes ycpour { 0%, 100% { opacity: 0; } 37% { opacity: 1; } 57% { opacity: 0; } }
        .ao-cursor { animation: blink 1s steps(1) infinite; }
        .ak-steam { animation: steam 3s ease-in-out infinite; }`
    });
  }

  /* ===================== 3. Front row at a music festival ===================== */
  {
    const r = K.rng(253);
    const crowd = (row, n, y, h, col) => T(n, (i) => {
      const x = (i + (row % 2) * 0.5) * (1700 / n) - 50 + r() * 20, up = r() < 0.55;
      // Each fan dances their own way (jumping, nodding to the beat, swaying or small hops), so the crowd never moves as one block.
      return `<g class="yf-bob v${(i * 7 + row * 3) % 4}" style="animation-delay:-${(r() * 0.5).toFixed(2)}s"><g transform="translate(${x.toFixed(0)} ${y}) scale(${h / 100})">
        <ellipse cx="0" cy="-62" rx="12" ry="13" fill="${col}"/><path d="M-22 0 Q -24 -42 -12 -48 L 12 -48 Q 24 -42 22 0 Z" fill="${col}"/>
        ${up ? `<path d="M-14 -44 L ${-26 - r() * 8} -96 M14 -44 L ${26 + r() * 8} -96" stroke="${col}" stroke-width="8" stroke-linecap="round"/>` : (r() < 0.4 ? `<path d="M10 -44 L 18 -92" stroke="${col}" stroke-width="8" stroke-linecap="round"/><rect x="12" y="-112" width="12" height="20" rx="2" fill="#bfe0ff" class="yf-phone"/>` : '')}
      </g></g>`;
    });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#yf-sky)"/>
      ${T(60, () => `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 300).toFixed(0)}" r="${(0.8 + r() * 1.5).toFixed(1)}" fill="#fff" class="ya-star" style="animation-delay:-${(r() * 3).toFixed(1)}s"/>`)}
      <!-- light beams sweeping the sky -->
      ${T(6, (i) => `<g class="yf-beam b${i % 3}" style="transform-origin:${300 + i * 200}px 520px"><polygon points="${290 + i * 200},520 ${310 + i * 200},520 ${400 + i * 200},-100 ${200 + i * 200},-100" fill="${['#9fd8ff', '#ff9ad8', '#fff2a8'][i % 3]}" opacity=".16"/></g>`)}
      <!-- the stage -->
      <rect x="250" y="180" width="1100" height="24" fill="#2a2a33"/>${T(23, (i) => `<path d="M${250 + i * 48} 180 l 24 24 l 24 -24" stroke="#4a4a55" stroke-width="3" fill="none"/>`)}
      <rect x="250" y="180" width="24" height="420" fill="#2a2a33"/><rect x="1326" y="180" width="24" height="420" fill="#2a2a33"/>
      <rect x="290" y="210" width="1020" height="330" fill="#0c0c18"/>
      <!-- the big screen with a pulsing visual -->
      <g><rect x="560" y="230" width="480" height="230" fill="#14142a"/><circle cx="800" cy="345" r="90" fill="url(#yf-orb)" class="yf-pulse"/>
        ${T(16, (i) => `<rect x="${580 + i * 28}" y="${430 - (8 + (i * 37) % 60)}" width="18" height="${8 + (i * 37) % 60}" fill="#ff5ad8" class="yf-eq" style="animation-delay:-${(i * 0.13).toFixed(2)}s;transform-origin:${589 + i * 28}px 430px"/>`)}
        <text x="800" y="262" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="26" fill="#fff" letter-spacing="6">LIFLE FEST</text></g>
      <!-- the band -->
      ${P({ x: 800, y: 540, h: 170, hairStyle: 'long', hair: '#ff5ad8', top: '#1a1a1a', bottom: '#2a2a2a', armsUp: true, cls: 'yf-singer' })}
      ${P({ x: 520, y: 540, h: 160, hairStyle: 'short', hair: '#1a1a1a', top: '#e8e8e8', cls: 'yf-guitar' })}<rect x="500" y="460" width="60" height="18" rx="8" fill="#c0392b" transform="rotate(-20 530 470)"/>
      ${P({ x: 1080, y: 540, h: 160, hairStyle: 'cap', capColor: '#ffd23f', top: '#3a6aa8' })}<rect x="1030" y="470" width="100" height="40" rx="6" fill="#2a2a2a"/>
      <!-- stage lights -->
      ${T(8, (i) => `<g><rect x="${300 + i * 140}" y="196" width="30" height="22" rx="4" fill="#1a1a1a"/><circle cx="${315 + i * 140}" cy="218" r="9" fill="${['#ff5ad8', '#5ad8ff', '#fff2a8', '#7aff9a'][i % 4]}" class="yf-flash" style="animation-delay:-${(i * 0.2).toFixed(1)}s"/></g>`)}
      <rect x="250" y="540" width="1100" height="60" fill="#1a1a22"/>
      <!-- speaker stacks -->
      ${[120, 1400].map((x) => `<g><rect x="${x}" y="300" width="100" height="300" fill="#1a1a1a"/>${T(4, (k) => `<circle cx="${x + 50}" cy="${340 + k * 70}" r="28" fill="#2a2a2a"/><circle cx="${x + 50}" cy="${340 + k * 70}" r="12" fill="#111" class="yf-thump"/>`)}</g>`).join('')}
    `, K.lin('yf-sky', [[0, '#0a0820'], [0.6, '#2a1450'], [1, '#5a2a6a']]) + K.rad('yf-orb', [[0, '#fff'], [0.3, '#ff9ad8'], [1, '#5a2aff', 0]]));
    const mid = K.svg(`
      <rect y="600" width="1600" height="300" fill="#1a1028"/>
      <!-- smoke drifting over the crowd -->
      <g class="yf-smoke" opacity=".25"><ellipse cx="400" cy="600" rx="300" ry="50" fill="#d8c8ff"/><ellipse cx="1200" cy="590" rx="340" ry="60" fill="#ffc8ec"/></g>
      ${crowd(0, 22, 690, 120, '#2a1a3a')}
      ${crowd(1, 18, 770, 150, '#1e1230')}
      ${crowd(2, 14, 870, 190, '#140a22')}
      <!-- flags on poles -->
      ${[[300, '#ffd23f'], [1260, '#5ad8ff']].map(([x, c]) => `<line x1="${x}" y1="620" x2="${x}" y2="420" stroke="#888" stroke-width="5"/><g class="yf-flag" style="transform-origin:${x}px 430px"><path d="M${x} 424 q 50 -20 100 0 q -6 30 0 56 q -50 -20 -100 0 Z" fill="${c}"/></g>`).join('')}
      <!-- confetti -->
      ${T(40, (i) => `<rect class="yf-conf" style="animation-delay:-${(r() * 6).toFixed(2)}s;animation-duration:${(4 + r() * 4).toFixed(1)}s" x="${(r() * 1600).toFixed(0)}" y="-20" width="10" height="16" fill="${['#ff5ad8', '#ffd23f', '#5ad8ff', '#7aff9a', '#fff'][i % 5]}"/>`)}
    `);
    const fg = K.svg(`
      <!-- your hand holding up your phone, filming -->
      <g class="yf-film" transform="translate(1180 900)"><path d="M-60 0 L -40 -250 Q -30 -290 0 -290 Q 40 -290 46 -250 L 70 0 Z" fill="#e0a882"/>
        <rect x="-60" y="-120" width="140" height="120" fill="#5a3a8a"/><rect x="-54" y="-80" width="128" height="16" fill="#ff5ad8"/><text x="10" y="-68" text-anchor="middle" font-family="Arial" font-weight="900" font-size="11" fill="#fff">VIP · WEEKEND</text>
        <g transform="translate(0 -420) rotate(6)"><rect x="-90" y="-160" width="180" height="320" rx="24" fill="#111"/><rect x="-82" y="-150" width="164" height="300" rx="18" fill="#14142a"/>
          <circle cy="-20" r="40" fill="url(#yf-orb)"/><rect x="-60" y="40" width="120" height="8" fill="#ff5ad8"/><circle cx="-60" cy="-130" r="7" fill="#ff3b30" class="ac-ind"/><text x="-46" y="-125" font-family="Arial" font-weight="700" font-size="14" fill="#fff">REC</text></g>
        ${T(4, (i) => `<ellipse cx="${-80 + i * 0}" cy="${-430 + i * 34}" rx="30" ry="18" fill="#d8987a"/>`)}</g>
      <rect width="1600" height="900" fill="url(#yf-vig)"/>
    `, K.vignette('yf-vig', '#05020c', 0.5));
    K.add('young', {
      id: 'festival', name: 'A music festival', sound: 'concert', focus: 820,
      layers: [{ svg: bg, depth: 0.12, blur: 1 }, { svg: mid, depth: 0.35 }, { svg: fg, depth: 0.8, blur: 1.5 }],
      css: `
        .ya-star { animation: twinkle 2.2s ease-in-out infinite alternate; }
        .yf-beam { animation: yfbeam 4s ease-in-out infinite alternate; } .yf-beam.b1 { animation-duration: 3.1s; animation-direction: alternate-reverse; } .yf-beam.b2 { animation-duration: 5.2s; }
        @keyframes yfbeam { from { transform: rotate(-24deg); } to { transform: rotate(24deg); } }
        .yf-pulse { animation: yfpulse .48s ease-out infinite; transform-origin: 800px 345px; }
        @keyframes yfpulse { 0% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(.85); opacity: .6; } }
        .yf-eq { animation: yfeq .48s ease-in-out infinite alternate; }
        @keyframes yfeq { from { transform: scaleY(.3); } to { transform: scaleY(1.2); } }
        .yf-flash { animation: blink .96s steps(1) infinite; }
        .yf-thump { animation: yfthump .48s ease-out infinite; }
        @keyframes yfthump { 0% { transform: scale(1.35); } 100% { transform: scale(1); } }
        .yf-thump, .yf-pulse { transform-box: fill-box; transform-origin: center; }
        .yf-singer { animation: hop .48s ease-in-out infinite alternate; }
        .yf-guitar { animation: yfgtr .96s ease-in-out infinite alternate; }
        @keyframes yfgtr { from { transform: rotate(-2deg); } to { transform: rotate(2deg); } }
        /* The crowd: jumps follow gravity (fast push off, hang at the top, knees bend on landing). */
        .yf-bob.v0 { animation: yfjump .96s infinite; }
        .yf-bob.v1 { animation: yfnod .48s infinite; }
        .yf-bob.v2 { transform-box: fill-box; transform-origin: 50% 100%; animation: yfsway 1.92s ease-in-out infinite alternate; }
        .yf-bob.v3 { animation: yfhop .96s infinite; animation-delay: -.48s !important; }
        @keyframes yfjump { 0% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); } 38% { transform: translateY(-15px); animation-timing-function: cubic-bezier(.6,0,.8,.3); }
          76% { transform: translateY(0); } 86% { transform: translateY(3px); } 100% { transform: translateY(0); } }
        @keyframes yfhop { 0% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); } 35% { transform: translateY(-8px); animation-timing-function: cubic-bezier(.6,0,.8,.3); }
          70% { transform: translateY(0); } 80% { transform: translateY(2px); } 100% { transform: translateY(0); } }
        @keyframes yfnod { 0%, 100% { transform: translateY(0); } 22% { transform: translateY(5px); animation-timing-function: cubic-bezier(.3,0,.5,1); } }
        @keyframes yfsway { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
        .yf-phone { animation: twinkle 1.2s ease-in-out infinite alternate; }
        .yf-flag { animation: yfflag 1.4s ease-in-out infinite alternate; }
        @keyframes yfflag { from { transform: skewY(-6deg) scaleX(.94); } to { transform: skewY(5deg) scaleX(1.04); } }
        .yf-smoke { animation: drift 22s ease-in-out infinite alternate; }
        /* Confetti spins around its own middle, drifts with the breeze and tumbles as it falls. */
        .yf-conf { transform-box: fill-box; transform-origin: center; animation: yfconf 6s linear infinite; }
        @keyframes yfconf { 0% { transform: translate(0.0px, -40px) rotate(0deg) scaleX(1.00); } 5% { transform: translate(13.0px, 10px) rotate(27deg) scaleX(0.59); } 10% { transform: translate(23.8px, 60px) rotate(54deg) scaleX(-0.31); } 15% { transform: translate(30.7px, 110px) rotate(81deg) scaleX(-0.95); } 20% { transform: translate(32.9px, 160px) rotate(108deg) scaleX(-0.81); } 25% { transform: translate(30.6px, 210px) rotate(135deg) scaleX(-0.12); } 30% { transform: translate(24.8px, 260px) rotate(162deg) scaleX(0.81); } 35% { transform: translate(17.6px, 310px) rotate(189deg) scaleX(0.95); } 40% { transform: translate(11.1px, 360px) rotate(216deg) scaleX(0.31); } 45% { transform: translate(7.4px, 410px) rotate(243deg) scaleX(-0.59); } 50% { transform: translate(8.0px, 460px) rotate(270deg) scaleX(-1.00); } 55% { transform: translate(13.4px, 510px) rotate(297deg) scaleX(-0.59); } 60% { transform: translate(23.1px, 560px) rotate(324deg) scaleX(0.31); } 65% { transform: translate(35.6px, 610px) rotate(351deg) scaleX(0.95); } 70% { transform: translate(48.8px, 660px) rotate(378deg) scaleX(0.81); } 75% { transform: translate(60.6px, 710px) rotate(405deg) scaleX(0.12); } 80% { transform: translate(68.9px, 760px) rotate(432deg) scaleX(-0.81); } 85% { transform: translate(72.7px, 810px) rotate(459deg) scaleX(-0.95); } 90% { transform: translate(71.8px, 860px) rotate(486deg) scaleX(-0.31); } 95% { transform: translate(67.0px, 910px) rotate(513deg) scaleX(0.59); } 100% { transform: translate(60.0px, 960px) rotate(540deg) scaleX(1.00); } }
        .yf-film { animation: yffilm 3s ease-in-out infinite alternate; }
        @keyframes yffilm { from { transform: translate(1180px, 900px) rotate(-2deg); } to { transform: translate(1170px, 890px) rotate(2deg); } }
        .ac-ind { animation: blink .8s steps(1) infinite; }`
    });
  }
})();
