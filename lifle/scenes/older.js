/* LIFLE scenes: OLDER ADULT (age 45). See scenes/kit.js for how a scene is built. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, P = K.person, T = K.times;
  const HAND = "'Segoe Print','Comic Sans MS',cursive";

  /* ===================== 1. Your office desk ===================== */
  {
    const r = K.rng(51);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#cdd3da"/>
      <!-- big windows with the city -->
      <rect x="0" y="70" width="1600" height="250" fill="url(#ao-city)"/>
      ${T(14, (i) => { const x = i * 120 + r() * 40, h = 80 + r() * 150; return `<rect x="${x.toFixed(0)}" y="${(320 - h).toFixed(0)}" width="${(70 + r() * 40).toFixed(0)}" height="${h.toFixed(0)}" fill="#9fb0c4"/>`; })}
      ${T(9, (i) => `<rect x="${i * 200 - 6}" y="70" width="12" height="250" fill="#8a96a6"/>`)}
      <rect x="0" y="0" width="1600" height="74" fill="#e2e6ea"/>
      ${T(3, (i) => `<rect x="${160 + i * 480}" y="26" width="320" height="30" rx="4" fill="#f7fbff" class="${i === 1 ? 'ao-flicker' : ''}"/>`)}
      <!-- coworkers over the cubicle walls -->
      ${P({ x: 260, y: 420, h: 220, hairStyle: 'short', hair: '#2b1a10', top: '#dfe6ee', skin: '#c68a5e' })}
      ${P({ x: 1380, y: 420, h: 220, hairStyle: 'bun', hair: '#8a4a2a', top: '#5a7aa8', glasses: true })}
      <g class="ao-pop">${P({ x: 1120, y: 470, h: 230, hairStyle: 'bald', hair: '#5a4a3a', top: '#f2f2f2', smile: false })}</g>
    `, K.lin('ao-city', [[0, '#bcd6ee'], [1, '#e6eef6']]));
    const mid = K.svg(`
      <!-- cubicle walls -->
      <rect x="150" y="300" width="1300" height="340" fill="url(#ao-fabric)"/><rect x="150" y="290" width="1300" height="16" fill="#5b6878"/>
      <polygon points="0,240 150,290 150,640 0,720" fill="#6c7a8b"/><polygon points="1600,240 1450,290 1450,640 1600,720" fill="#6c7a8b"/>
      <!-- pinned things -->
      <g transform="rotate(-2 290 420)"><rect x="220" y="340" width="150" height="160" fill="#f5f5f2"/><rect x="220" y="340" width="150" height="32" fill="#8e5a5a"/>
        ${T(4, (row) => T(5, (c) => `<rect x="${230 + c * 27}" y="${382 + row * 26}" width="22" height="20" fill="#d9d9d4"/>`))}
        <path d="M312 410 l 22 -14 M312 396 l 22 14" stroke="#c0392b" stroke-width="4"/></g>
      ${K.frame(1230, 340, 150, 120, `<rect x="1236" y="346" width="138" height="108" fill="#bfe0f5"/><circle cx="1280" cy="400" r="14" fill="#f1c7a5"/><circle cx="1320" cy="404" r="11" fill="#e0ac80"/><rect x="1266" y="414" width="28" height="40" fill="#e85a8a"/><rect x="1310" y="414" width="22" height="40" fill="#4ab0ff"/>`, '#5a4a3a')}
      <g transform="rotate(5 1170 520)"><rect x="1110" y="470" width="110" height="100" fill="#b9e3a4"/><text x="1165" y="512" text-anchor="middle" font-family="${HAND}" font-size="20" fill="#3c4a3a">MEETING</text><text x="1165" y="544" text-anchor="middle" font-family="${HAND}" font-size="20" fill="#3c4a3a">2 PM</text></g>
      <!-- desk -->
      <polygon points="0,620 1600,620 1600,900 0,900" fill="url(#ao-desk)"/><rect x="0" y="612" width="1600" height="12" fill="#d8ccb8"/>
      <!-- monitor -->
      <rect x="770" y="570" width="60" height="60" fill="#2b2e33"/><ellipse cx="800" cy="630" rx="130" ry="16" fill="#2b2e33"/>
      <rect x="470" y="250" width="660" height="340" rx="14" fill="#1c1f24"/>
      <rect x="490" y="268" width="620" height="302" fill="#eef2f6"/>
      <rect x="490" y="268" width="620" height="30" fill="#4a6fa5"/>
      <g fill="#fff" opacity=".85"><rect x="504" y="277" width="60" height="12" rx="3"/><rect x="576" y="277" width="44" height="12" rx="3"/><rect x="632" y="277" width="52" height="12" rx="3"/></g>
      <g stroke="#cfd7e0" stroke-width="2">${T(10, (i) => `<line x1="490" y1="${322 + i * 25}" x2="1110" y2="${322 + i * 25}"/>`)}${T(3, (i) => `<line x1="${640 + i * 150}" y1="298" x2="${640 + i * 150}" y2="570"/>`)}</g>
      ${T(8, (row) => T(4, (c) => r() < 0.7 ? `<rect x="${502 + c * 150}" y="${328 + row * 25}" width="${(40 + r() * 80).toFixed(0)}" height="11" rx="3" fill="${row === 3 ? '#5b6d80' : '#9aa8b7'}"/>` : ''))}
      <rect x="${502 + 150 + 92}" y="403" width="3" height="16" fill="#1c1f24" class="ao-cursor"/>
      <g class="ao-notif"><rect x="890" y="496" width="206" height="62" rx="8" fill="#26303b"/><circle cx="916" cy="527" r="13" fill="#e06c5a"/><text x="938" y="522" font-family="Arial" font-weight="700" font-size="14" fill="#fff">New email (37)</text><rect x="938" y="532" width="120" height="9" rx="3" fill="#9aa8b7"/></g>
      <!-- sticky notes -->
      <g transform="rotate(-8 460 360)"><rect x="410" y="310" width="100" height="96" fill="#ffb3c7"/><text x="460" y="350" text-anchor="middle" font-family="${HAND}" font-size="18" fill="#5a3340">CALL</text><text x="460" y="378" text-anchor="middle" font-family="${HAND}" font-size="18" fill="#5a3340">BACK!</text></g>
      <g transform="rotate(6 1140 300)"><rect x="1090" y="256" width="100" height="96" fill="#ffe680"/><text x="1140" y="314" text-anchor="middle" font-family="${HAND}" font-size="28" fill="#5a4a20">Q3!!</text></g>
      <!-- keyboard + mouse -->
      <polygon points="520,712 1080,712 1115,808 485,808" fill="#d9dbdf"/><polygon points="485,808 1115,808 1115,816 485,816" fill="#a9acb2"/>
      ${T(4, (row) => T(13, (c) => `<rect x="${530 - row * 8 + c * (42 + row * 1.3)}" y="${721 + row * 21}" width="${34 + row}" height="15" rx="3" fill="#f3f4f6"/>`))}
      <ellipse cx="1200" cy="772" rx="34" ry="48" fill="#e1e3e7"/><line x1="1200" y1="726" x2="1200" y2="758" stroke="#b9bcc2" stroke-width="3"/>
      <!-- coffee, plant, papers, phone -->
      <g><rect x="1270" y="610" width="96" height="110" rx="12" fill="#b9573f"/><path d="M1366 635 q 42 0 42 32 q 0 32 -42 32" fill="none" stroke="#b9573f" stroke-width="14"/><ellipse cx="1318" cy="613" rx="46" ry="10" fill="#4a2b1d"/><text x="1318" y="678" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#f4d7c8">MONDAY</text></g>
      <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"><path class="ao-steam" d="M1302 595 q -14 -22 0 -44 q 14 -22 0 -44"/><path class="ao-steam s2" d="M1332 595 q 14 -22 0 -44 q -14 -22 0 -44"/></g>
      <g><polygon points="230,650 320,650 306,730 244,730" fill="#d9d2c4"/><g fill="#4f8a5b"><ellipse cx="255" cy="610" rx="18" ry="44" transform="rotate(-25 255 610)"/><ellipse cx="290" cy="600" rx="18" ry="50" transform="rotate(15 290 600)"/><ellipse cx="275" cy="620" rx="14" ry="36"/></g></g>
      <g><rect x="60" y="710" width="200" height="140" fill="#f4f4f1" transform="rotate(-6 160 780)"/><rect x="70" y="700" width="200" height="140" fill="#fbfbf8" transform="rotate(3 170 770)"/>${T(4, (i) => `<rect x="90" y="${725 + i * 20}" width="${150 - i * 15}" height="8" fill="#c9cbd0" transform="rotate(3 170 770)"/>`)}</g>
      <g transform="translate(1420 790) rotate(12)"><rect x="-40" y="-70" width="80" height="140" rx="12" fill="#222"/><rect x="-34" y="-62" width="68" height="124" rx="8" fill="#2a3a55" class="ao-buzz"/></g>
    `, `<pattern id="ao-fabric" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#7d8b9c"/><circle cx="2" cy="2" r="1.2" fill="#73808f"/><circle cx="6" cy="6" r="1.2" fill="#87949f"/></pattern>` + K.lin('ao-desk', [[0, '#c2b5a2'], [1, '#9c907f']]));
    const fg = K.svg(`<rect width="1600" height="900" fill="url(#ao-vig)"/>`, K.vignette('ao-vig', '#1c2430', 0.35));
    K.add('older', {
      id: 'office', name: 'Your office desk', sound: 'office', focus: 800,
      layers: [{ svg: bg, depth: 0.12, blur: 3 }, { svg: mid, depth: 0.4 }, { svg: fg, depth: 0 }],
      css: `
        .ao-cursor { animation: blink 1s steps(1) infinite; }
        .ao-steam { animation: steam 3s ease-in-out infinite; } .ao-steam.s2 { animation-delay: -1.5s; }
        .ao-notif { animation: notif 7s ease-in-out infinite; }
        .ao-flicker { animation: flicker 6s steps(1) infinite; }
        /* A coworker rises over the cubicle wall (a little overshoot), leans on it for a while, then sinks back down. */
        .ao-pop { animation: aopop 9s ease-in-out infinite; }
        @keyframes aopop { 0%, 58%, 100% { transform: translateY(120px); } 64% { transform: translateY(-5px); animation-timing-function: cubic-bezier(.3,0,.4,1); } 67%, 74% { transform: translateY(0); } 77%, 86% { transform: translateY(3px); } 93% { transform: translateY(120px); } }
        .ao-buzz { animation: aobuzz 6s steps(1) infinite; }
        @keyframes aobuzz { 0%, 80%, 100% { fill: #2a3a55; } 82%, 96% { fill: #6fb0ff; } }`
    });
  }

  /* ===================== 2. Your kitchen, cooking dinner ===================== */
  {
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#efe3cf"/>
      <!-- tiled backsplash -->
      <rect x="0" y="330" width="1600" height="300" fill="url(#ak-tiles)"/>
      <!-- upper cabinets -->
      ${T(5, (i) => i === 2 ? '' : `<g><rect x="${40 + i * 310}" y="60" width="290" height="230" rx="6" fill="#7a9a8a"/><rect x="${55 + i * 310}" y="75" width="125" height="200" rx="4" fill="#87a898"/><rect x="${195 + i * 310}" y="75" width="125" height="200" rx="4" fill="#87a898"/><rect x="${168 + i * 310}" y="230" width="6" height="30" rx="3" fill="#d9c9a0"/><rect x="${200 + i * 310}" y="230" width="6" height="30" rx="3" fill="#d9c9a0"/></g>`)}
      <!-- window over the sink, sunset -->
      ${K.window(650, 90, 300, 230, ['#ff9a6a', '#ffd9a0'], '#f6f1e8', 'ak-win')}
      <circle cx="830" cy="250" r="40" fill="#ffe8a8" opacity=".9"/>
      <path d="M650 270 Q 700 230 760 260 T 950 250 V 320 H 650 Z" fill="#7a5a6a" opacity=".6"/>
      <!-- hanging pans -->
      <rect x="60" y="320" width="240" height="8" fill="#5a4a3a"/>
      ${T(3, (i) => `<g><line x1="${90 + i * 80}" y1="328" x2="${90 + i * 80}" y2="350" stroke="#5a4a3a" stroke-width="3"/><circle cx="${90 + i * 80}" cy="${385 + i * 6}" r="${30 + i * 4}" fill="#c06a3a"/><rect x="${86 + i * 80}" y="345" width="8" height="20" fill="#3a2a20"/></g>`)}
      <!-- clock + kid's drawing on the fridge -->
      <g transform="translate(470 180)"><circle r="44" fill="#fff" stroke="#5a4a3a" stroke-width="6"/><line x1="0" y1="0" x2="0" y2="-28" stroke="#333" stroke-width="5" stroke-linecap="round"/><line x1="0" y1="0" x2="20" y2="8" stroke="#333" stroke-width="4" stroke-linecap="round" class="ak-hand"/><circle r="4" fill="#c0392b"/></g>
    `, `<pattern id="ak-tiles" width="60" height="40" patternUnits="userSpaceOnUse"><rect width="60" height="40" fill="#f7f4ee"/><rect x="1" y="1" width="58" height="38" fill="#e6efea"/><rect x="1" y="1" width="58" height="6" fill="#fff" opacity=".5"/></pattern>`);
    const mid = K.svg(`
      <!-- fridge -->
      <rect x="1180" y="120" width="300" height="560" rx="16" fill="#e8ecef"/><rect x="1180" y="320" width="300" height="8" fill="#c9cfd4"/><rect x="1196" y="180" width="10" height="110" rx="5" fill="#b9c0c6"/><rect x="1196" y="350" width="10" height="150" rx="5" fill="#b9c0c6"/>
      <g transform="translate(1300 400) rotate(-4)"><rect x="-70" y="-60" width="140" height="120" fill="#fff"/><circle cx="-30" cy="-10" r="22" fill="#ffd23f"/><path d="M-60 40 l 30 -40 l 30 40 Z" fill="#5ac98a"/><path d="M10 40 v -40 h 40 v 40" fill="#ff7a5a"/><path d="M10 0 l 20 -20 l 20 20" fill="#c0392b"/><text x="0" y="-38" text-anchor="middle" font-family="${HAND}" font-size="14" fill="#4a90e2">MY HOUSE</text></g>
      <circle cx="1300" cy="335" r="9" fill="#e85a5a"/><rect x="1380" y="200" width="40" height="30" fill="#4ab0ff" transform="rotate(8 1400 215)"/><circle cx="1260" cy="230" r="10" fill="#5ac98a"/>
      <!-- counter -->
      <rect x="0" y="620" width="1600" height="280" fill="#6a8a7a"/><rect x="0" y="600" width="1600" height="34" fill="#e9e2d6"/><rect x="0" y="630" width="1600" height="6" fill="#c9c0b0"/>
      ${T(5, (i) => `<rect x="${30 + i * 320}" y="660" width="290" height="230" rx="6" fill="#759a88"/><rect x="${160 + i * 320}" y="680" width="40" height="8" rx="4" fill="#d9c9a0"/>`)}
      <!-- stove with a steaming pot and a sizzling pan -->
      <rect x="380" y="560" width="400" height="48" rx="6" fill="#2b2b2b"/>
      <ellipse cx="480" cy="560" rx="70" ry="12" fill="#3a3a3a"/><ellipse cx="680" cy="560" rx="70" ry="12" fill="#3a3a3a"/>
      <g><rect x="410" y="460" width="140" height="100" rx="12" fill="#c0c6cc"/><rect x="410" y="460" width="140" height="18" rx="8" fill="#e0e4e8"/><rect x="390" y="476" width="24" height="10" rx="5" fill="#8a9096"/><rect x="546" y="476" width="24" height="10" rx="5" fill="#8a9096"/></g>
      <g fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".55">${T(3, (i) => `<path class="ak-steam" style="animation-delay:-${i}s" d="M${450 + i * 30} 450 q -20 -30 0 -60 q 20 -30 0 -60"/>`)}</g>
      <g><ellipse cx="680" cy="552" rx="90" ry="18" fill="#2b2b2b"/><ellipse cx="680" cy="548" rx="78" ry="12" fill="#5a4030"/><rect x="760" y="542" width="120" height="12" rx="6" fill="#2b2b2b"/>
        ${T(6, (i) => `<ellipse cx="${640 + i * 16}" cy="${546 + (i % 2) * 3}" rx="10" ry="5" fill="${['#e85a5a', '#5ac98a', '#ffd23f'][i % 3]}"/>`)}
        ${T(8, (i) => `<circle class="ak-pop" style="--dx:${(i % 2 ? -1 : 1) * (5 + i * 2)}px;animation-duration:${(0.8 + (i % 3) * 0.17).toFixed(2)}s;animation-delay:-${(i * 0.17).toFixed(2)}s" cx="${620 + i * 16}" cy="536" r="3" fill="#fff8d0"/>`)}</g>
      <!-- cutting board -->
      <g transform="translate(980 600)"><rect x="-120" y="-34" width="240" height="40" rx="10" fill="#c99a62"/><rect x="-120" y="-34" width="240" height="8" rx="4" fill="#ddb47a"/>
        <circle cx="-60" cy="-42" r="22" fill="#e85a3a"/><path d="M-60 -64 l 4 -10" stroke="#3f8a3f" stroke-width="4"/>
        ${T(5, (i) => `<ellipse cx="${10 + i * 14}" cy="-38" rx="6" ry="9" fill="#ff9a3a"/>`)}
        <path d="M60 -44 l 80 -30 l 6 10 l -80 28 Z" fill="#d9dde2"/><rect x="132" y="-80" width="40" height="14" rx="5" fill="#2b2b2b" transform="rotate(-20 150 -74)"/></g>
      <!-- laptop with a recipe -->
      <g transform="translate(150 600)"><polygon points="0,0 220,0 240,14 -20,14" fill="#9aa0a8"/><rect x="10" y="-150" width="200" height="150" rx="6" fill="#2b2e33"/><rect x="20" y="-140" width="180" height="130" fill="#fff"/><text x="110" y="-114" text-anchor="middle" font-family="Arial" font-weight="700" font-size="16" fill="#c0392b">Easy Pasta</text>${T(5, (i) => `<rect x="32" y="${-100 + i * 16}" width="${150 - (i % 2) * 40}" height="7" rx="3" fill="#c9cbd0"/>`)}</g>
    `);
    const fg = K.svg(`
      <rect width="1600" height="900" fill="url(#ak-warm)"/>
      <g transform="translate(1480 900)"><path d="M-60 0 L -50 -170 Q 0 -200 50 -170 L 60 0 Z" fill="#fff" opacity=".85"/><path d="M-50 -100 Q 0 -80 50 -100 L 55 -10 L -55 -10 Z" fill="#8a2a4a" opacity=".85"/></g>
    `, K.lin('ak-warm', [[0, '#ffb86a', 0.18], [1, '#ffb86a', 0]], 1, 1));
    K.add('older', {
      id: 'kitchen', name: 'Your kitchen', sound: 'kitchen', focus: 760,
      layers: [{ svg: bg, depth: 0.12, blur: 2 }, { svg: mid, depth: 0.4 }, { svg: fg, depth: 1, blur: 6 }],
      css: `
        .ak-steam { animation: steam 3s ease-in-out infinite; }
        .ak-pop { animation: akpop .9s ease-out infinite; }
        /* Oil spits from the pan: each drop flies up in an arc and falls back, like a thrown ball. */
        @keyframes akpop { 0% { transform: translate(0, 0); opacity: 0; animation-timing-function: cubic-bezier(.2,.7,.4,1); } 8% { opacity: 1; }
          45% { transform: translate(var(--dx), -34px); animation-timing-function: cubic-bezier(.6,0,.8,.3); } 100% { transform: translate(calc(var(--dx) * 2), 6px); opacity: 0; } }
        .ak-hand { transform-origin: 0 0; animation: spin 60s linear infinite; }`
    });
  }

  /* ===================== 3. Driving home in the rain ===================== */
  {
    const r = K.rng(77);
    const drops = T(70, () => `<ellipse cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 560).toFixed(0)}" rx="${(3 + r() * 5).toFixed(1)}" ry="${(4 + r() * 6).toFixed(1)}" fill="#dfefff" opacity="${(0.25 + r() * 0.35).toFixed(2)}"/>`);
    const streaks = T(40, (i) => { const x = r() * 1700; return `<line class="ac-rain" x1="${x.toFixed(0)}" y1="0" x2="${(x - 14).toFixed(0)}" y2="46" stroke="#cfe0f0" stroke-width="2" opacity=".35" style="animation-delay:-${(r()).toFixed(2)}s"/>`; });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#ac-sky)"/>
      ${T(12, (i) => { const x = i * 140 + r() * 30, h = 120 + r() * 200; return `<rect x="${x.toFixed(0)}" y="${(470 - h).toFixed(0)}" width="${(90 + r() * 50).toFixed(0)}" height="${h.toFixed(0)}" fill="#4a5568"/>` + T(6, (k) => `<rect x="${(x + 12 + (k % 3) * 26).toFixed(0)}" y="${(480 - h + 20 + Math.floor(k / 3) * 40).toFixed(0)}" width="12" height="16" fill="#ffd98a" opacity="${(0.3 + r() * 0.5).toFixed(2)}"/>`); })}
      <!-- road -->
      <polygon points="0,900 1600,900 900,470 700,470" fill="#3a3f48"/>
      <polygon points="0,900 380,900 760,470 700,470" fill="#454b55"/><polygon points="1600,900 1220,900 840,470 900,470" fill="#454b55"/>
      ${T(6, (i) => { const t = (i + 1) / 7, y = 470 + t * t * 430, w = 4 + t * 16; return `<rect x="${800 - w / 2}" y="${y}" width="${w}" height="${10 + t * 40}" fill="#e8e2c0" opacity=".8"/>`; })}
      <!-- traffic light -->
      <g><rect x="1180" y="180" width="12" height="300" fill="#2b2f36"/><rect x="1150" y="150" width="72" height="170" rx="12" fill="#1d2026"/>
        <circle cx="1186" cy="185" r="22" fill="#ff3b30" class="ac-red"/><circle cx="1186" cy="235" r="22" fill="#4a3a1a"/><circle cx="1186" cy="285" r="22" fill="#1a3a2a"/>
        <circle cx="1186" cy="185" r="70" fill="url(#ac-redglow)" class="ac-red"/></g>
      <!-- cars ahead with brake lights -->
      ${[[640, 560, 1], [980, 520, 0.7], [800, 500, 0.5]].map(([x, y, s], i) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-130" y="-90" width="260" height="110" rx="26" fill="${['#5a6e8a', '#8a5a5a', '#6a6a6a'][i]}"/><rect x="-100" y="-150" width="200" height="80" rx="24" fill="${['#4a5e7a', '#7a4a4a', '#5a5a5a'][i]}"/><rect x="-80" y="-140" width="160" height="56" rx="14" fill="#1d2530"/>
        <rect x="-120" y="-60" width="50" height="22" rx="6" fill="#ff2a2a" class="ac-brake" style="animation-delay:-${i * 0.7}s"/><rect x="70" y="-60" width="50" height="22" rx="6" fill="#ff2a2a" class="ac-brake" style="animation-delay:-${i * 0.7}s"/>
        <rect x="-40" y="-40" width="80" height="22" rx="3" fill="#e8e8e8"/><rect x="-120" y="10" width="40" height="22" rx="6" fill="#111"/><rect x="80" y="10" width="40" height="22" rx="6" fill="#111"/>
        <ellipse cx="0" cy="${30 / s}" rx="160" ry="20" fill="#ff2a2a" opacity=".12" class="ac-brake" style="animation-delay:-${i * 0.7}s"/></g>`).join('')}
    `, K.lin('ac-sky', [[0, '#4a5466'], [1, '#8a94a6']]) + K.rad('ac-redglow', [[0, '#ff3b30', 0.45], [1, '#ff3b30', 0]]));
    const glass = K.svg(`${drops}${streaks}
      <!-- wipers -->
      <g class="ac-wiper" style="transform-origin:500px 690px"><line x1="500" y1="690" x2="1050" y2="690" stroke="#1a1a1a" stroke-width="12" stroke-linecap="round"/><line x1="560" y1="684" x2="1040" y2="684" stroke="#333" stroke-width="5"/></g>
      <g class="ac-wiper w2" style="transform-origin:1050px 700px"><line x1="1050" y1="700" x2="1560" y2="700" stroke="#1a1a1a" stroke-width="12" stroke-linecap="round"/></g>
    `);
    const dash = K.svg(`
      <!-- roof, pillars, mirror -->
      <path d="M0 0 H1600 V80 Q 800 30 0 80 Z" fill="#23262d"/>
      <polygon points="0,0 120,0 40,700 0,700" fill="#2b2f36"/><polygon points="1600,0 1480,0 1560,700 1600,700" fill="#2b2f36"/>
      <rect x="690" y="70" width="220" height="70" rx="16" fill="#1a1c20"/><rect x="702" y="80" width="196" height="50" rx="10" fill="url(#ac-mirror)"/>
      <line x1="800" y1="140" x2="800" y2="180" stroke="#555" stroke-width="2"/>
      <g class="ac-fresh" style="transform-origin:800px 140px"><line x1="800" y1="140" x2="800" y2="180" stroke="#aaa" stroke-width="2"/><path d="M800 178 l 26 40 l -14 0 l 18 30 l -16 0 l 16 26 l -60 0 l 16 -26 l -16 0 l 18 -30 l -14 0 Z" fill="#3aa86a"/></g>
      <!-- dashboard -->
      <path d="M0 700 Q 800 640 1600 700 V900 H0Z" fill="#2a2d34"/><path d="M0 700 Q 800 640 1600 700 V720 Q 800 660 0 720 Z" fill="#3a3e46"/>
      <!-- gauges -->
      <g transform="translate(690 810) scale(.8)"><circle r="78" fill="#15171b" stroke="#4a4e56" stroke-width="6"/>${T(9, (i) => `<line x1="0" y1="-64" x2="0" y2="-52" stroke="#cfd3da" stroke-width="3" transform="rotate(${-120 + i * 30})"/>`)}<line x1="0" y1="0" x2="0" y2="-56" stroke="#ff5a3a" stroke-width="4" class="ac-needle" stroke-linecap="round"/><text y="40" text-anchor="middle" font-family="Arial" font-size="16" fill="#9aa0a8">km/h</text></g>
      <g transform="translate(910 810) scale(.8)"><circle r="78" fill="#15171b" stroke="#4a4e56" stroke-width="6"/><rect x="-40" y="-20" width="80" height="34" rx="6" fill="#0d2a3a"/><text y="4" text-anchor="middle" font-family="Arial" font-weight="700" font-size="20" fill="#5ad0ff">18:42</text><path d="M-30 40 h 60" stroke="#5ad0ff" stroke-width="3"/></g>
      <g class="ac-ind"><path d="M812 860 l -24 14 l 24 14 Z" fill="#3ae06a"/></g>
      <!-- steering wheel -->
      <g transform="translate(800 980)"><circle r="300" fill="none" stroke="#17181c" stroke-width="56"/><circle r="300" fill="none" stroke="#2c2e33" stroke-width="10" stroke-dasharray="6 14"/><path d="M-290 -60 Q 0 -10 290 -60 L 200 30 L -200 30 Z" fill="#1d1f23"/><circle cy="-40" r="70" fill="#22242a"/><circle cy="-40" r="22" fill="#3a3e46"/></g>
      <!-- phone with a map -->
      <g transform="translate(1320 640)"><rect x="-70" y="-120" width="140" height="240" rx="18" fill="#111"/><rect x="-62" y="-110" width="124" height="220" rx="12" fill="#e8f0e0"/>
        <path d="M-62 40 L 20 -30 L 62 -10" stroke="#fff" stroke-width="16" fill="none"/><path d="M-40 110 L -10 0 L 40 -110" stroke="#fff" stroke-width="12" fill="none"/><path d="M-40 110 L -10 0 L 40 -110" stroke="#4a90e2" stroke-width="6" fill="none"/>
        <circle cx="-10" cy="0" r="10" fill="#4a90e2" stroke="#fff" stroke-width="4"/><rect x="-56" y="-104" width="112" height="30" rx="8" fill="#2a7a4a"/><text y="-84" text-anchor="middle" font-family="Arial" font-weight="700" font-size="14" fill="#fff">↰ 300 m</text></g>
    `, K.lin('ac-mirror', [[0, '#5a6478'], [1, '#8a94a6']]));
    K.add('older', {
      id: 'car', name: 'Driving home in the rain', sound: 'traffic', focus: 800,
      layers: [{ svg: bg, depth: 0.1, blur: 3.5 }, { svg: glass, depth: 0.3 }, { svg: dash, depth: 0.5 }],
      css: `
        .ac-rain { animation: acrain .6s linear infinite; }
        @keyframes acrain { from { transform: translate(0, -80px); } to { transform: translate(-60px, 900px); } }
        .ac-wiper { animation: acwipe 1.6s ease-in-out infinite; }
        /* Wipers speed up and slow down at each end, with a tiny bounce, then rest a moment. */
        @keyframes acwipe { 0% { transform: rotate(0deg); animation-timing-function: cubic-bezier(.45,0,.55,1); } 38% { transform: rotate(-80deg); } 41% { transform: rotate(-77deg); animation-timing-function: cubic-bezier(.45,0,.55,1); }
          78% { transform: rotate(1.5deg); } 81%, 100% { transform: rotate(0deg); } }
        .ac-brake { animation: acbrake 4s ease-in-out infinite; }
        @keyframes acbrake { 0%, 100% { opacity: 1; } 45%, 60% { opacity: .35; } }
        .ac-red { animation: glow 2s ease-in-out infinite alternate; }
        /* The air freshener swings with the car: bigger swings, smaller swings, never a perfect metronome. */
        .ac-fresh { animation: acfresh 6.2s ease-in-out infinite; }
        @keyframes acfresh { 0%, 100% { transform: rotate(-5deg); } 17% { transform: rotate(8deg); } 33% { transform: rotate(-3deg); } 50% { transform: rotate(10deg); } 66% { transform: rotate(-9deg); } 83% { transform: rotate(4deg); } }
        /* Crawling through rain traffic: the speed creeps up and down unevenly. */
        .ac-needle { transform-origin: 0 0; animation: acneedle 9s ease-in-out infinite; }
        @keyframes acneedle { 0%, 100% { transform: rotate(-108deg); } 14% { transform: rotate(-96deg); } 24% { transform: rotate(-99deg); } 40% { transform: rotate(-82deg); } 52% { transform: rotate(-88deg); } 63% { transform: rotate(-78deg); } 80% { transform: rotate(-100deg); } 90% { transform: rotate(-104deg); } }
        .ac-ind { animation: blink .8s steps(1) infinite; }`
    });
  }

  /* ===================== 4. The sideline at your kid's football match ===================== */
  {
    const r = K.rng(454);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#os-sky)"/>
      <circle cx="260" cy="120" r="60" fill="#fff6c8"/><circle cx="260" cy="120" r="120" fill="#fff6c8" opacity=".2"/>
      ${K.cloud(700, 110, 0.9, 0.95, 'os-cloud')}${K.cloud(1250, 80, 0.7, 0.85, 'os-cloud c2')}
      ${T(9, (i) => K.tree(80 + i * 190 + r() * 40, 360, 0.9 + r() * 0.4, ['#2f6b34', '#3f8a3f', '#5aa84b', '#86c766'], i + 3))}
      <!-- the pitch: stripes, lines, goals -->
      <rect y="350" width="1600" height="550" fill="#5aa84b"/>
      ${T(8, (i) => `<polygon points="${-400 + i * 300},900 ${-100 + i * 300},900 ${300 + i * 150},350 ${150 + i * 150},350" fill="#66b456" opacity="${i % 2 ? 0 : 0.6}"/>`)}
      <path d="M60 380 L 1540 380 L 1600 620 L 0 620 Z" fill="none" stroke="#f4f4f0" stroke-width="5"/>
      <line x1="800" y1="380" x2="800" y2="620" stroke="#f4f4f0" stroke-width="5"/><ellipse cx="800" cy="490" rx="90" ry="34" fill="none" stroke="#f4f4f0" stroke-width="5"/>
      ${[[110, 180], [1420, 1490]].map(([a, b]) => `<g><rect x="${a - 4}" y="330" width="8" height="70" fill="#fff"/><rect x="${b - 4}" y="330" width="8" height="70" fill="#fff"/><rect x="${a - 4}" y="326" width="${b - a + 8}" height="8" fill="#fff"/><rect x="${a}" y="334" width="${b - a}" height="60" fill="url(#os-net)"/></g>`).join('')}
      <!-- kids chasing the ball in a big bunch, like they always do -->
      <!-- Every kid follows the ball on the same path, but each reacts a bit later
           (animation-delay) and wanders on their own, so the bunch stretches and squeezes. -->
      ${T(9, (i) => `<g class="os-chase" style="animation-delay:-${(0.1 + i * 0.12 + r() * 0.25).toFixed(2)}s"><g class="os-wander" style="animation-duration:${(1.8 + r() * 1.6).toFixed(1)}s;animation-delay:-${(r() * 3).toFixed(1)}s">${P({ x: 700 + (i % 5) * 34 + r() * 20, y: 470 + Math.floor(i / 5) * 40 + r() * 10, h: 70, age: 'kid', walk: 'run', top: i % 2 ? '#e8402a' : '#2a6ad8', bottom: '#f4f4f4', hair: ['#2a1a10', '#8a5a2a', '#e8c06a', '#1a1a1a'][i % 4], skin: ['#f1c7a5', '#c68a5e', '#8a5a3a', '#e8b48a'][i % 4], hairStyle: ['short', 'pony', 'curly', 'short'][i % 4] })}</g></g>`)}
      <!-- the ball is always a moment ahead of the kids, getting jabbed about and spinning -->
      <g class="os-chase" style="animation-delay:-1.45s"><g class="os-ball"><ellipse cx="790" cy="521" rx="9" ry="2.5" fill="#000" opacity=".25" class="os-ballshadow"/><g class="os-balltop"><circle cx="790" cy="512" r="9" fill="#fff" stroke="#222" stroke-width="2"/><g class="os-spin"><path d="M786 508 l 4 -3 l 4 3 l -1 5 l -6 0 Z" fill="#222"/></g></g></g></g>
      <!-- the goalkeeper, picking daisies -->
      ${P({ x: 160, y: 430, h: 72, age: 'kid', top: '#ffd23f', bottom: '#2a2a2a', hairStyle: 'pony', hair: '#8a4a2a' })}
      ${T(5, (i) => `<circle cx="${140 + i * 10}" cy="${436 + (i % 2) * 4}" r="3" fill="#fff"/>`)}
      <!-- the referee -->
      <g class="os-ref">${P({ x: 980, y: 440, h: 92, top: '#1a1a1a', bottom: '#1a1a1a', hairStyle: 'bald', hair: '#5a4a3a', smile: false, walk: 'walk' })}</g>
    `, K.lin('os-sky', [[0, '#7cc4ff'], [1, '#dff1ff']]) + `<pattern id="os-net" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 L8 8 M8 0 L0 8" stroke="#fff" stroke-width="1" opacity=".6"/></pattern>`);
    const parents = [
      { x: 130, top: '#c84a6a', hairStyle: 'long', hair: '#3a2a1a', glasses: true },
      { x: 330, top: '#4a6a8a', hairStyle: 'short', hair: '#5a5a5a', armsUp: true, cls: 'os-cheer' },
      { x: 560, top: '#e8b04a', hairStyle: 'bun', hair: '#8a5a2a', skin: '#8a5a3a' },
      { x: 1080, top: '#5a8a5a', hairStyle: 'cap', capColor: '#2a6ad8', hair: '#2a1a10' },
      { x: 1300, top: '#8a5aa8', hairStyle: 'curly', hair: '#1a1a1a', skin: '#c68a5e', armsUp: true, cls: 'os-cheer c2' },
      { x: 1500, top: '#d86a4a', hairStyle: 'short', hair: '#e8c06a', glasses: true }
    ];
    const mid = K.svg(`
      <rect y="620" width="1600" height="280" fill="#4f9a3f"/>${K.grass(46, 160, 0, 1600, 640, 900, ['#3f8f3a', '#5aa84b', '#4a9a40'], [8, 18])}
      <!-- folding chairs, parents, a cool box, a dog -->
      ${parents.map((p) => `<g><path d="M${p.x - 40} 760 L ${p.x + 40} 760 L ${p.x + 34} 700 L ${p.x - 34} 700 Z" fill="${K.shade(p.top, 0.6)}" opacity=".7"/><path d="M${p.x - 38} 790 L ${p.x + 38} 720 M${p.x + 38} 790 L ${p.x - 38} 720" stroke="#555" stroke-width="5"/></g>` + P(Object.assign({ y: 770, h: 190, sit: !p.armsUp }, p))).join('')}
      <g transform="translate(800 770)"><rect x="-70" y="-60" width="140" height="70" rx="10" fill="#2a6ad8"/><rect x="-70" y="-70" width="140" height="22" rx="8" fill="#f4f4f4"/><rect x="-30" y="-80" width="60" height="12" rx="6" fill="#d9d9d9"/></g>
      <g transform="translate(900 760)"><ellipse rx="22" ry="8" cy="10" fill="#000" opacity=".2"/><rect x="-14" y="-40" width="28" height="50" rx="8" fill="#c0392b"/><rect x="-10" y="-50" width="20" height="14" rx="4" fill="#ddd"/></g>
      <g transform="translate(700 790)"><ellipse cx="0" cy="0" rx="60" ry="22" fill="#c9905a"/><circle cx="56" cy="-16" r="22" fill="#c9905a"/><ellipse cx="72" cy="-26" rx="10" ry="18" fill="#a0703a" transform="rotate(20 72 -26)"/><circle cx="66" cy="-20" r="3" fill="#111"/><circle cx="78" cy="-10" r="4" fill="#111"/>
        <g class="os-wag" style="transform-origin:-58px -4px"><path d="M-58 -4 q -30 -20 -24 -50" fill="none" stroke="#c9905a" stroke-width="10" stroke-linecap="round"/></g></g>
    `);
    const fg = K.svg(`
      <!-- your flask of coffee and a box of orange slices for half time -->
      <g transform="translate(300 900)"><rect x="-150" y="-110" width="300" height="110" fill="#f4efe6"/><rect x="-150" y="-120" width="300" height="14" fill="#e0d8c8"/>
        ${T(9, (i) => `<g transform="translate(${-120 + (i % 5) * 60} ${-96 + Math.floor(i / 5) * 40})"><path d="M-26 0 A 26 26 0 0 1 26 0 Z" fill="#ff9a2a"/><path d="M-20 -2 A 20 20 0 0 1 20 -2 Z" fill="#ffc06a"/>${T(4, (k) => `<line x1="0" y1="-2" x2="${(Math.cos(Math.PI + (k + 1) * Math.PI / 5) * 18).toFixed(1)}" y2="${(Math.sin(Math.PI + (k + 1) * Math.PI / 5) * 18).toFixed(1)}" stroke="#ff9a2a" stroke-width="2"/>`)}</g>`)}</g>
      <g transform="translate(1190 900)"><rect x="-56" y="-260" width="112" height="260" rx="22" fill="#2a8a6a"/><rect x="-56" y="-200" width="112" height="18" fill="#1f6a50"/><rect x="-44" y="-300" width="88" height="48" rx="10" fill="#3a3a3a"/>
        <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"><path class="ak-steam" d="M-12 -310 q -12 -20 0 -40 q 12 -20 0 -40"/><path class="ak-steam" style="animation-delay:-1.5s" d="M14 -310 q 12 -20 0 -40 q -12 -20 0 -40"/></g></g>
    `);
    K.add('older', {
      id: 'sideline', name: "Your kid's football match", sound: 'sideline', focus: 760,
      layers: [{ svg: bg, depth: 0.12, blur: 1 }, { svg: mid, depth: 0.38 }, { svg: fg, depth: 0.85, blur: 2 }],
      css: `
        .os-cloud { animation: drift 60s linear infinite alternate; } .os-cloud.c2 { animation-duration: 80s; }
        /* The play swings up and down the pitch on a curving path, slowing as it turns. */
        .os-chase { animation: oschase 10s cubic-bezier(.45,0,.55,1) infinite; }
        @keyframes oschase { 0%, 100% { transform: translate(-240px, 0); } 22% { transform: translate(-30px, 14px); } 50% { transform: translate(290px, -6px); } 74% { transform: translate(70px, -16px); } }
        .os-wander { animation: oswander 2.4s cubic-bezier(.37,0,.63,1) infinite alternate; }
        @keyframes oswander { from { transform: translate(-9px, 3px); } to { transform: translate(10px, -4px); } }
        /* The ball: quick jabs that roll out and slow down, with a little hop. */
        .os-ball { animation: osball 2.6s infinite; }
        @keyframes osball {
          0% { transform: translate(0, 0); animation-timing-function: cubic-bezier(.15,.75,.35,1); }
          16% { transform: translate(30px, 0); animation-timing-function: cubic-bezier(.4,0,.6,1); }
          30% { transform: translate(22px, 0); animation-timing-function: cubic-bezier(.15,.75,.35,1); }
          46% { transform: translate(-24px, 0); animation-timing-function: cubic-bezier(.4,0,.6,1); }
          62% { transform: translate(-16px, 0); animation-timing-function: cubic-bezier(.15,.75,.35,1); }
          80% { transform: translate(12px, 0); animation-timing-function: cubic-bezier(.4,0,.6,1); }
          100% { transform: translate(0, 0); }
        }
        .os-balltop { animation: oshop 1.3s infinite; }
        @keyframes oshop { 0% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); } 8% { transform: translateY(-7px); animation-timing-function: cubic-bezier(.5,0,.8,.4); } 16%, 100% { transform: translateY(0); } }
        .os-spin { transform-origin: 790px 512px; animation: spin .7s linear infinite; }
        /* The referee jogs along after the play, a little behind it. */
        .os-ref { animation: osref 10s cubic-bezier(.45,0,.55,1) infinite; animation-delay: .6s; }
        @keyframes osref { 0%, 100% { transform: translateX(-140px); } 50% { transform: translateX(80px); } }
        /* Parents jump up and cheer now and then, not nonstop. */
        .os-cheer { animation: oscheer 5s infinite; } .os-cheer.c2 { animation-delay: -2.2s; animation-duration: 6s; }
        @keyframes oscheer {
          0%, 52%, 100% { transform: translateY(0); }
          56% { transform: translateY(-12px); animation-timing-function: cubic-bezier(.5,0,.8,.4); }
          60% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); }
          64% { transform: translateY(-9px); animation-timing-function: cubic-bezier(.5,0,.8,.4); }
          68% { transform: translateY(0); }
        }
        .os-wag { animation: oswag .3s ease-in-out infinite alternate; }
        @keyframes oswag { from { transform: rotate(-20deg); } to { transform: rotate(20deg); } }
        .ak-steam { animation: steam 3s ease-in-out infinite; }`
    });
  }
})();
