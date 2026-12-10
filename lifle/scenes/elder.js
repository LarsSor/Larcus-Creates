/* LIFLE scenes: ELDERLY (age 80). See scenes/kit.js for how a scene is built. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, P = K.person, T = K.times;
  const SERIF = 'Georgia, serif';

  /* ===================== 1. Bingo night at the community hall ===================== */
  {
    // The bingo cage: a tiny physics simulation (gravity, bounces off the cage wall, and the wall
    // dragging balls round as it turns), worked out once here and turned into CSS keyframes.
    const ballPaths = (() => {
      const R = 36, g = 600, spin = (2 * Math.PI) / 2.2, dt = 1 / 120, total = 8, rr = K.rng(77);
      const balls = Array.from({ length: 7 }, (_, i) => ({ x: (rr() - 0.5) * 30, y: 10 + rr() * 20, vx: (rr() - 0.5) * 60, vy: 0, path: [] }));
      for (let step = 0, t = 0; t <= total + 1e-9; step++, t = step * dt) {
        balls.forEach((b) => {
          if (step % 24 === 0) b.path.push([b.x, b.y]); // a keyframe every 0.2s
          b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          const d = Math.hypot(b.x, b.y);
          if (d > R) { // hit the wall: bounce, and the turning wall drags the ball along
            const nx = b.x / d, ny = b.y / d, vn = b.vx * nx + b.vy * ny;
            b.x = nx * R; b.y = ny * R;
            if (vn > 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; }
            const wx = -ny * spin * R, wy = nx * spin * R; // wall speed (clockwise turn)
            b.vx += (wx - b.vx) * 0.12; b.vy += (wy - b.vy) * 0.12;
          }
        });
      }
      return balls.map((b, i) => {
        const n = b.path.length - 1, [x0, y0] = b.path[0];
        return `@keyframes ebt${i} {` + b.path.map(([x, y], k) => {
          const blend = Math.max(0, (k - n * 0.92) / (n * 0.08)); // ease back to the start so the loop is seamless
          return `${((k / n) * 100).toFixed(2)}% { transform: translate(${(x + (x0 - x) * blend).toFixed(1)}px, ${(y + (y0 - y) * blend).toFixed(1)}px); }`;
        }).join(' ') + '}';
      }).join('\n        ');
    })();
    const r = K.rng(81);
    // The number board: B I N G O rows, 15 numbers each.
    let board = '';
    'BINGO'.split('').forEach((L, row) => {
      const y = 150 + row * 44;
      board += `<text x="470" y="${y + 8}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="28" fill="#f6d27a">${L}</text>`;
      for (let c = 0; c < 15; c++) {
        const n = row * 15 + c + 1, x = 510 + c * 38;
        board += `<circle class="eb-cell" data-n="${n}" cx="${x}" cy="${y}" r="15"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="12" fill="#1b2a22">${n}</text>`;
      }
    });
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#8a6a4a"/>
      <!-- wood panelling + wallpaper -->
      <rect width="1600" height="420" fill="url(#eb-paper)"/>
      <rect y="420" width="1600" height="480" fill="#6a4a30"/>${T(20, (i) => `<rect x="${i * 80}" y="420" width="4" height="480" fill="#5a3c26"/>`)}
      <rect y="412" width="1600" height="14" fill="#4a3020"/>
      <!-- bunting + hanging lights -->
      <path d="M0 40 Q 400 100 800 40 T 1600 40" fill="none" stroke="#5a4030" stroke-width="2"/>
      ${T(16, (i) => { const x = 50 + i * 100, y = 40 + Math.sin((x / 1600) * Math.PI * 2) * -30 + 30; return `<path d="M${x - 22} ${y - 6} l 44 0 l -22 34 Z" fill="${['#e85a5a', '#ffd23f', '#5ab0e8', '#7ac85a'][i % 4]}"/>`; })}
      <!-- the board -->
      <rect x="430" y="110" width="640" height="236" rx="10" fill="#1e3a2c" stroke="#a0784a" stroke-width="10"/>
      ${board}
      <!-- the caller on the stage -->
      <rect x="1120" y="330" width="420" height="40" fill="#5a3a24"/>
      ${P({ x: 1330, y: 340, h: 190, age: 'elder', hairStyle: 'bald', hair: '#d9d9d9', top: '#7a2a3a', bottom: '#2b2b33', glasses: true })}
      <rect x="1348" y="236" width="6" height="104" fill="#333"/><ellipse cx="1351" cy="234" rx="10" ry="14" fill="#222"/>
      <!-- the cage that tumbles the balls -->
      <g transform="translate(1210 290)">
        <rect x="-6" y="0" width="12" height="44" fill="#a08a5a"/><rect x="-46" y="40" width="92" height="12" rx="4" fill="#7a5a34"/>
        <!-- The balls tumble loose inside the turning cage (see ballPaths below), then the cage wires on top -->
        ${T(7, (i) => `<circle class="eb-tball" style="animation-name:ebt${i}" r="8" fill="${['#e85a5a', '#ffd23f', '#5ab0e8', '#7ac85a', '#fff'][i % 5]}"/>`)}
        <g class="eb-cage"><circle r="46" fill="#f8e6b0" opacity=".25" stroke="#d4a64a" stroke-width="5"/><path d="M-46 0 H46 M0 -46 V46 M-32 -32 L32 32 M-32 32 L32 -32" stroke="#d4a64a" stroke-width="3"/></g>
      </g>
      <!-- the called ball, big -->
      <g transform="translate(250 220)"><g class="eb-ball"><circle r="96" fill="#fffdf6" stroke="#c0392b" stroke-width="14"/><circle r="70" fill="none" stroke="#f0e2c8" stroke-width="3"/>
        <text id="eb-letter" y="-30" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="36" fill="#c0392b">B</text>
        <text id="eb-num" y="44" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="86" fill="#2a2a2a">7</text>
        <ellipse cx="-38" cy="-50" rx="22" ry="12" fill="#fff" opacity=".7" transform="rotate(-30 -38 -50)"/></g></g>
      <!-- tables of players -->
      ${T(2, (row) => T(7, (i) => { const x = 60 + i * 230 + row * 110 + r() * 30; return P({ x, y: 520 + row * 50, h: 150 + row * 12, age: 'elder', sit: true, view: 'back', hairStyle: ['bun', 'short', 'bald', 'curly', 'short'][(i + row) % 5], hair: ['#e8e8e8', '#cfcfcf', '#bdbdbd', '#f2f2f2', '#9a9a9a'][(i + row * 2) % 5], top: ['#8a5aa8', '#5a8ab8', '#c86a5a', '#6aa87a', '#d8b05a', '#a85a7a'][(i + row) % 6] }); }) +
        `<rect x="-20" y="${478 + row * 50}" width="1640" height="${50 + row * 26}" fill="${row ? '#e2d8c8' : '#d2c6b4'}"/><rect x="-20" y="${474 + row * 50}" width="1640" height="8" fill="#f2ece0"/>`)}
    `, `<pattern id="eb-paper" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#e6d6b0"/><path d="M30 8 q 8 14 0 22 q -8 -8 0 -22 M8 38 q 8 14 0 22 q -8 -8 0 -22 M52 38 q 8 14 0 22 q -8 -8 0 -22" fill="#d4bd8e"/></pattern>`);
    const fg = K.svg(`
      <!-- your table: card, dabber, tea, biscuits -->
      <polygon points="0,640 1600,640 1600,900 0,900" fill="#efe7da"/><rect y="630" width="1600" height="14" fill="#d9cfc0"/>
      <g transform="translate(800 770) rotate(-2)">
        <rect x="-300" y="-110" width="600" height="230" rx="10" fill="#fff8ea" stroke="#c0392b" stroke-width="6"/>
        ${'BINGO'.split('').map((L, c) => `<text x="${-240 + c * 120}" y="-72" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="32" fill="#c0392b">${L}</text>`).join('')}
        ${T(3, (row) => T(5, (c) => { const n = c * 15 + 1 + Math.floor(r() * 15); const dab = r() < 0.35; return `<rect x="${-295 + c * 120}" y="${-58 + row * 56}" width="110" height="52" fill="none" stroke="#e0c8b0" stroke-width="2"/><text x="${-240 + c * 120}" y="${-22 + row * 56}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="26" fill="#333">${n}</text>${dab ? `<circle cx="${-240 + c * 120}" cy="${-32 + row * 56}" r="22" fill="#e83a8a" opacity=".65"/>` : ''}`; }))}
      </g>
      <g transform="translate(1230 780) rotate(20)"><rect x="-24" y="-90" width="48" height="130" rx="14" fill="#e83a8a"/><rect x="-24" y="-90" width="48" height="40" rx="14" fill="#b82a6a"/><ellipse cy="40" rx="24" ry="8" fill="#7a1a4a"/></g>
      <g transform="translate(250 760)"><ellipse cy="50" rx="110" ry="22" fill="#fff" stroke="#c9d6e8" stroke-width="4"/><path d="M-70 -40 h 140 l -14 90 h -112 Z" fill="#fff" stroke="#9ab0d0" stroke-width="4"/><path d="M70 -20 q 40 0 40 30 q 0 30 -40 30" fill="none" stroke="#9ab0d0" stroke-width="10"/><ellipse cy="-40" rx="70" ry="12" fill="#a8703a"/>
        <path d="M-40 -10 q 20 10 40 0 q 20 -10 40 0" stroke="#5a8ab8" stroke-width="4" fill="none"/></g>
      <g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".55"><path class="eb-steam" d="M235 700 q -14 -22 0 -44 q 14 -22 0 -44"/><path class="eb-steam s2" d="M265 700 q 14 -22 0 -44 q -14 -22 0 -44"/></g>
      <g>${T(3, (i) => `<ellipse cx="${1420 + i * 40}" cy="${810 - i * 8}" rx="34" ry="18" fill="#d9a35a" stroke="#b47a38" stroke-width="3"/>`)}</g>
      <rect width="1600" height="900" fill="url(#eb-vig)"/>
    `, K.vignette('eb-vig', '#2a1a10', 0.4));
    let called = [];
    K.add('elder', {
      id: 'bingo', name: 'Bingo night', sound: 'bingo', focus: 1000,
      layers: [{ svg: bg, depth: 0.15, blur: 1.2 }, { svg: fg, depth: 0.45 }],
      css: `
        .eb-cell { fill: #cfe3d6; transition: fill .4s; } .eb-cell.lit { fill: #ffd23f; }
        .eb-cage { animation: spin 2.2s linear infinite; }
        /* Loose balls: they pile up at the bottom, get dragged up the rising side by the turning cage, and fall back */
        .eb-tball { animation-duration: 8s; animation-timing-function: linear; animation-iteration-count: infinite; }
        ${ballPaths}
        .eb-ball.pop { animation: ebpop .7s cubic-bezier(.2,1.6,.4,1); }
        @keyframes ebpop { from { transform: scale(.3) rotate(-90deg); } to { transform: scale(1) rotate(0); } }
        .eb-steam { animation: steam 3s ease-in-out infinite; } .eb-steam.s2 { animation-delay: -1.5s; }`,
      // A new ball every few seconds. Returns the call so audio.js can say it.
      tick(root) {
        if (called.length >= 40) { called = []; root.querySelectorAll('.eb-cell.lit').forEach((c) => c.classList.remove('lit')); }
        let n;
        do { n = 1 + Math.floor(Math.random() * 75); } while (called.includes(n));
        called.push(n);
        const L = 'BINGO'[Math.floor((n - 1) / 15)];
        root.querySelector('#eb-letter').textContent = L;
        root.querySelector('#eb-num').textContent = n;
        const cell = root.querySelector(`.eb-cell[data-n="${n}"]`);
        if (cell) cell.classList.add('lit');
        const ball = root.querySelector('.eb-ball');
        ball.classList.remove('pop'); void ball.getBoundingClientRect(); ball.classList.add('pop');
        return `${L}, ${n}`;
      }
    });
  }

  /* ===================== 2. Your garden on a spring morning ===================== */
  {
    const r = K.rng(83);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#eg-sky)"/>
      <circle cx="1350" cy="150" r="80" fill="#fff6c8"/><circle cx="1350" cy="150" r="150" fill="#fff6c8" opacity=".25"/>
      ${K.cloud(300, 130, 1, 0.95, 'eg-cloud')}${K.cloud(900, 90, 0.7, 0.85, 'eg-cloud c2')}
      <path d="M0 470 Q 300 380 650 450 T 1600 420 V 600 H0Z" fill="#9cc78a"/>
      ${K.tree(150, 470, 1.2, undefined, 3)}${K.tree(1480, 440, 1.4, undefined, 5)}
      <!-- the neighbours' house + fence -->
      <g><rect x="980" y="300" width="340" height="200" fill="#e8d6c0"/><polygon points="960,310 1150,200 1340,310" fill="#a0503a"/><rect x="1020" y="350" width="70" height="70" fill="#bfe0f5" stroke="#fff" stroke-width="6"/><rect x="1200" y="350" width="70" height="70" fill="#bfe0f5" stroke="#fff" stroke-width="6"/></g>
      <rect x="0" y="470" width="1600" height="16" fill="#c9a070"/>${T(41, (i) => `<path d="M${i * 40} 560 V 430 l 16 -16 l 16 16 V 560 Z" fill="#e8dcc0" stroke="#c9b490" stroke-width="2"/>`)}
      <!-- washing line -->
      <path d="M100 330 Q 520 380 940 330" fill="none" stroke="#666" stroke-width="2"/>
      ${[[230, '#ff9ab0', 70, 80], [380, '#ffffff', 90, 60], [540, '#7ab8e8', 80, 100], [700, '#ffe680', 60, 70]].map(([x, c, w, h], i) => `<g class="eg-wash" style="animation-duration:${[3.1, 3.7, 2.9, 3.4][i]}s;animation-delay:-${i * 1.1}s;transform-origin:${x}px 350px"><rect x="${x - w / 2}" y="${350 + Math.sin(i) * 4}" width="${w}" height="${h}" fill="${c}" stroke="#0001"/><rect x="${x - w / 2 + 6}" y="${344}" width="6" height="14" fill="#c9a070"/><rect x="${x + w / 2 - 12}" y="344" width="6" height="14" fill="#c9a070"/></g>`).join('')}
    `, K.lin('eg-sky', [[0, '#8cc8ff'], [1, '#dff1ff']]));
    const mid = K.svg(`
      <rect y="540" width="1600" height="360" fill="url(#eg-lawn)"/>
      ${K.grass(9, 260, 0, 1600, 560, 900)}
      <!-- flower beds -->
      <path d="M0 640 Q 400 600 800 640 L 800 700 Q 400 660 0 700Z" fill="#7a5a3a"/>
      ${T(26, (i) => K.flower(20 + i * 30, 650 + (i % 3) * 10, 1.2 + r() * 0.4, ['#ff7eb6', '#ffd23f', '#ff6a5a', '#b07aff', '#ffffff'][i % 5], i % 5 === 1 ? '#c06a2a' : '#ffd23f'))}
      ${T(5, (i) => `<g transform="translate(${40 + i * 160} 640)"><rect x="-3" y="-90" width="6" height="90" fill="#4f8a3a"/><ellipse cy="-100" rx="18" ry="28" fill="${['#ff4a6a', '#ffd23f', '#ff8a3a', '#e85aff', '#ff4a6a'][i]}"/><path d="M-18 -100 q 18 -10 36 0" fill="${K.shade(['#ff4a6a', '#ffd23f', '#ff8a3a', '#e85aff', '#ff4a6a'][i], 0.8)}"/></g>`)}
      <!-- bird bath with a visiting bird -->
      <g transform="translate(1040 640)"><rect x="-16" y="-110" width="32" height="110" fill="#c9c2b6"/><ellipse cy="0" rx="50" ry="12" fill="#b4ad9f"/><ellipse cy="-112" rx="90" ry="20" fill="#d6cfc2"/><ellipse cy="-116" rx="72" ry="12" fill="#8ac2e8"/>
        <g class="eg-bird"><ellipse cx="40" cy="-140" rx="22" ry="16" fill="#8a5a3a"/><circle cx="58" cy="-152" r="11" fill="#8a5a3a"/><ellipse cx="44" cy="-136" rx="14" ry="10" fill="#e8703a"/><path d="M68 -152 l 10 3 l -10 3 Z" fill="#e8b03a"/><circle cx="61" cy="-155" r="2.5" fill="#111"/><path d="M18 -142 l -16 -8 l 4 12 Z" fill="#6a4a2a"/></g></g>
      <!-- a garden gnome -->
      <g transform="translate(860 700)"><ellipse cy="0" rx="40" ry="8" fill="#000" opacity=".2"/><path d="M-30 0 q 0 -60 30 -62 q 30 2 30 62Z" fill="#3a6ac8"/><circle cy="-70" r="18" fill="#f1c7a5"/><path d="M-22 -66 q 22 50 44 0 q -22 14 -44 0" fill="#fff"/><path d="M-22 -76 L 0 -140 L 22 -76Z" fill="#d63a3a"/><circle cx="0" cy="-64" r="5" fill="#ff9a8a"/></g>
      <!-- the cat in the sun -->
      <g transform="translate(1300 720)"><ellipse cx="0" cy="0" rx="80" ry="34" fill="#e8a050"/><circle cx="70" cy="-14" r="30" fill="#e8a050"/><path d="M52 -38 l 6 -22 l 14 16 Z M80 -40 l 10 -20 l 8 20 Z" fill="#d08a3a"/><path d="M60 -14 q 6 4 12 0 M80 -14 q 6 4 12 0" stroke="#5a3a1a" stroke-width="3" fill="none"/>
        <path class="eg-tail" d="M-78 0 q -50 -10 -40 -50" stroke="#e8a050" stroke-width="16" fill="none" stroke-linecap="round" style="transform-origin:-78px 0"/>${T(4, (i) => `<path d="M${-50 + i * 30} -30 q 6 10 0 20" stroke="#c07a2a" stroke-width="5" fill="none"/>`)}</g>
      <!-- bees and a butterfly -->
      ${T(3, (i) => `<g class="eg-bee" style="animation-delay:-${i * 1.3}s"><g transform="translate(${200 + i * 220} ${560 - i * 20})"><ellipse rx="10" ry="7" fill="#ffd23f"/><path d="M-3 -7 v14 M3 -7 v14" stroke="#222" stroke-width="3"/><ellipse cx="-2" cy="-9" rx="7" ry="5" fill="#fff" opacity=".8" class="eg-wing"/></g></g>`)}
      <g class="eg-fly"><g transform="translate(620 500)"><ellipse cx="-12" cy="0" rx="14" ry="10" fill="#b07aff" class="eg-wing"/><ellipse cx="12" cy="0" rx="14" ry="10" fill="#b07aff" class="eg-wing"/><rect x="-2" y="-10" width="4" height="20" rx="2" fill="#333"/></g></g>
    `, K.lin('eg-lawn', [[0, '#7ab85a'], [1, '#4f9a3a']]));
    const fg = K.svg(`
      <!-- your hands holding seedlings, a watering can -->
      <g transform="translate(1530 900)"><path d="M-90 0 l 20 -150 h 140 l 20 150 Z" fill="#5aa87a"/><path d="M90 -110 l 120 -80 l 12 14 l -120 86 Z" fill="#4a9a6a"/><path d="M-70 -150 q 70 -80 140 0" fill="none" stroke="#4a9a6a" stroke-width="16"/></g>
      <g transform="translate(820 900)"><path d="M-150 0 q -10 -110 30 -140 q 40 -20 80 20 L -20 0 Z" fill="#e0b090"/><path d="M150 0 q 10 -110 -30 -140 q -40 -20 -80 20 L 20 0 Z" fill="#d8a888"/><path d="M-120 -120 q 10 -10 20 0 M110 -120 q -10 -10 -20 0" stroke="#b88a6a" stroke-width="3" fill="none"/>
        <ellipse cx="0" cy="-130" rx="54" ry="40" fill="#8a5a3a"/><ellipse cx="0" cy="-140" rx="46" ry="26" fill="#b07a4a"/>${T(4, (i) => `<ellipse cx="${-24 + i * 16}" cy="-146" rx="6" ry="9" fill="#ffd23f"/>`)}</g>
    `);
    K.add('elder', {
      id: 'garden', name: 'Your garden', sound: 'garden', focus: 900,
      layers: [{ svg: bg, depth: 0.1, blur: 2.5 }, { svg: mid, depth: 0.35 }, { svg: fg, depth: 0.8, blur: 3 }],
      css: `
        .eg-cloud { animation: drift 60s linear infinite alternate; } .eg-cloud.c2 { animation-duration: 80s; }
        /* Washing on the line: lifted by gusts of wind, then falling back and settling. */
        .eg-wash { animation: egwash 3.2s cubic-bezier(.37,0,.63,1) infinite; }
        @keyframes egwash { 0% { transform: skewX(-2deg) scaleY(1); } 18% { transform: skewX(6deg) scaleY(.96); } 30% { transform: skewX(3deg) scaleY(.98); }
          42% { transform: skewX(8deg) scaleY(.94); } 62% { transform: skewX(-1deg) scaleY(1); } 78% { transform: skewX(-4deg) scaleY(1.01); } 100% { transform: skewX(-2deg) scaleY(1); } }
        /* The bird pivots from its feet: dips its beak to drink (a quick dip, a slower lift), twice, then has a look round. */
        .eg-bird { transform-origin: 36px -126px; animation: egpeck 4.6s ease-in-out infinite; }
        @keyframes egpeck { 0%, 14% { transform: rotate(0); } 19% { transform: rotate(-6deg); } 25%, 31% { transform: rotate(-3deg); }
          50% { transform: rotate(0); } 54% { transform: rotate(32deg); animation-timing-function: cubic-bezier(.2,0,.4,1); } 58% { transform: rotate(30deg); }
          63% { transform: rotate(4deg); } 67% { transform: rotate(33deg); } 71% { transform: rotate(31deg); } 77% { transform: rotate(-2deg); }
          80% { transform: rotate(1deg); } 83% { transform: rotate(-1deg) translateY(-1px); } 86%, 100% { transform: rotate(0); } }
        /* A dozing cat's tail: still for a while, then a lazy lift and a flick. */
        .eg-tail { animation: egtail 6.5s ease-in-out infinite; }
        @keyframes egtail { 0%, 30% { transform: rotate(0); } 42% { transform: rotate(14deg); } 48% { transform: rotate(9deg); } 53% { transform: rotate(18deg); }
          64% { transform: rotate(4deg); } 72% { transform: rotate(-6deg); } 84%, 100% { transform: rotate(0); } }
        /* Bees loop lazily between the flowers on a smooth, wobbly path. */
        .eg-bee { animation: egbee 7s linear infinite; }
        @keyframes egbee { 0.00% { transform: translate(60.0px, 7.0px); } 4.17% { transform: translate(85.4px, -9.2px); } 8.33% { transform: translate(104.0px, -25.1px); } 12.50% { transform: translate(112.3px, -26.9px); } 16.67% { transform: translate(112.0px, -15.6px); } 20.83% { transform: translate(108.1px, -4.2px); } 25.00% { transform: translate(106.0px, -0.0px); } 29.17% { transform: translate(108.1px, 4.2px); } 33.33% { transform: translate(112.0px, 15.6px); } 37.50% { transform: translate(112.3px, 26.9px); } 41.67% { transform: translate(104.0px, 25.1px); } 45.83% { transform: translate(85.4px, 9.2px); } 50.00% { transform: translate(60.0px, -7.0px); } 54.17% { transform: translate(34.6px, -12.8px); } 58.33% { transform: translate(16.0px, -13.0px); } 62.50% { transform: translate(7.7px, -17.1px); } 66.67% { transform: translate(8.0px, -22.6px); } 70.83% { transform: translate(11.9px, -17.8px); } 75.00% { transform: translate(14.0px, -0.0px); } 79.17% { transform: translate(11.9px, 17.8px); } 83.33% { transform: translate(8.0px, 22.6px); } 87.50% { transform: translate(7.7px, 17.1px); } 91.67% { transform: translate(16.0px, 13.0px); } 95.83% { transform: translate(34.6px, 12.8px); } 100.00% { transform: translate(60.0px, 7.0px); } }
        .eg-wing { animation: flap .12s ease-in-out infinite alternate; }
        .eg-fly { animation: flutter 9s linear infinite; }`
    });
  }

  /* ===================== 3. By the fire in your living room ===================== */
  {
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#el-wall)"/>
      <rect y="560" width="1600" height="12" fill="#6a4030"/>
      <!-- photos of a whole life -->
      ${[[120, 140, 150, 120], [300, 110, 120, 160], [460, 150, 170, 120], [1150, 120, 150, 120], [1330, 150, 140, 170]].map(([x, y, w, h], i) => K.frame(x, y, w, h, `<rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" fill="${['#e6d2b4', '#cfe0e8', '#e8d8c8', '#d8e4c8', '#efd8d8'][i]}"/>` +
        T([2, 1, 3, 2, 4][i], (k) => `<circle cx="${x + 30 + k * ((w - 50) / [2, 1, 3, 2, 4][i])}" cy="${y + h * 0.45}" r="${10 - i}" fill="#c8a07a"/><rect x="${x + 22 + k * ((w - 50) / [2, 1, 3, 2, 4][i])}" y="${y + h * 0.45 + 10}" width="16" height="${h * 0.3}" fill="${['#8a6aa8', '#5a8ab8', '#c86a5a', '#6aa87a'][k % 4]}"/>`), i % 2 ? '#c9a24a' : '#6a4030')).join('')}
      <!-- grandfather clock -->
      <g transform="translate(1520 560)"><rect x="-60" y="-480" width="120" height="480" fill="#5a3420"/><rect x="-70" y="-500" width="140" height="40" fill="#4a2a18"/><circle cy="-400" r="44" fill="#f4ead6" stroke="#c9a24a" stroke-width="6"/>
        <line y2="-28" stroke="#333" stroke-width="4" transform="translate(0 -400)"/><line x2="20" y2="-6" stroke="#333" stroke-width="3" transform="translate(0 -400)"/>
        <rect x="-36" y="-330" width="72" height="250" fill="#2a1a10"/><g transform="translate(0 -330)"><g class="el-pend"><line y2="190" stroke="#c9a24a" stroke-width="4"/><circle cy="190" r="22" fill="#e8c060"/></g></g></g>
      <!-- the TV with a game show -->
      <g transform="translate(1210 520)"><rect x="-160" y="0" width="320" height="40" fill="#4a3020"/><rect x="-150" y="-200" width="300" height="200" rx="16" fill="#3a3530"/><rect x="-130" y="-184" width="220" height="168" rx="20" fill="url(#el-tv)"/>
        <g class="el-show"><rect x="-110" y="-150" width="180" height="40" rx="6" fill="#ffd23f"/><text x="-20" y="-122" text-anchor="middle" font-family="Arial" font-weight="900" font-size="22" fill="#7a1a6a">$1,000,000</text>
          ${T(3, (i) => `<rect x="${-110 + i * 64}" y="-96" width="52" height="40" rx="4" fill="#3a5ac8"/><text x="${-84 + i * 64}" y="-70" text-anchor="middle" font-family="Arial" font-weight="700" font-size="18" fill="#fff">${'ABC'[i]}</text>`)}</g>
        <circle cx="122" cy="-150" r="10" fill="#7a6a5a"/><circle cx="122" cy="-110" r="10" fill="#7a6a5a"/>
        <rect x="-130" y="-184" width="220" height="168" rx="20" fill="#fff" opacity=".06" class="el-tvflick"/></g>
    `, K.lin('el-wall', [[0, '#8a5a50'], [0.6, '#a46a5a'], [1, '#5a3a2a']]) + K.lin('el-tv', [[0, '#5a2a8a'], [1, '#c83a8a']]));
    const mid = K.svg(`
      <!-- floor + rug -->
      <rect y="572" width="1600" height="328" fill="#6a4030"/>${T(10, (i) => `<rect y="${580 + i * 34}" width="1600" height="2" fill="#5a3424"/>`)}
      <ellipse cx="640" cy="790" rx="560" ry="110" fill="#8a2a2a"/><ellipse cx="640" cy="790" rx="500" ry="88" fill="none" stroke="#d4a64a" stroke-width="6" stroke-dasharray="20 12"/>
      <!-- the fireplace -->
      <g transform="translate(680 600)"><rect x="-300" y="-330" width="600" height="340" fill="#a85a40"/>${T(7, (row) => T(8, (c) => `<rect x="${-300 + c * 76 + (row % 2) * 38}" y="${-330 + row * 48}" width="72" height="44" fill="${['#b8644a', '#a05038', '#c0705a'][(row + c) % 3]}"/>`))}
        <rect x="-340" y="-350" width="680" height="34" fill="#5a3420"/>
        <path d="M-180 10 V -180 Q 0 -260 180 -180 V 10 Z" fill="#1a0e08"/>
        <g class="el-glow"><ellipse cx="0" cy="-30" rx="170" ry="90" fill="url(#el-fireglow)"/></g>
        <rect x="-110" y="-30" width="220" height="24" rx="12" fill="#5a3420" transform="rotate(-6)"/><rect x="-110" y="-24" width="220" height="24" rx="12" fill="#4a2a18" transform="rotate(8)"/>
        <g class="el-flame f1"><path d="M-70 -20 Q -90 -90 -40 -150 Q -30 -90 -10 -70 Q 10 -130 0 -190 Q 70 -110 60 -20Z" fill="#ff7a1a"/></g>
        <g class="el-flame f2"><path d="M-40 -20 Q -50 -80 -10 -120 Q 0 -80 20 -70 Q 30 -100 40 -130 Q 70 -70 40 -20Z" fill="#ffc83a"/></g>
        <g class="el-flame f3"><path d="M-20 -20 Q -24 -60 0 -84 Q 20 -60 18 -20Z" fill="#fff2a8"/></g>
        ${T(9, (i) => { const w = (k) => (((i * 37 + k * 53) % 70) - 35).toFixed(0) + 'px'; // each ember drifts its own way
          return `<circle class="el-spark" style="--a:${w(1)};--b:${w(2)};--c:${w(3)};animation-duration:${(2.2 + (i % 4) * 0.55).toFixed(2)}s;animation-delay:-${(i * 0.83).toFixed(2)}s" cx="${-50 + i * 12}" cy="-90" r="${i % 3 ? 2.2 : 3.2}" fill="${i % 2 ? '#ffd23f' : '#ff9a3a'}"/>`; })}
        <!-- things on the mantel -->
        <rect x="-280" y="-410" width="40" height="60" fill="#e8e0d0"/><circle cx="-160" cy="-380" r="30" fill="#c9a24a"/><circle cx="-160" cy="-380" r="22" fill="#f4ead6"/>
        ${K.frame(-60, -440, 100, 90, '<rect x="-48" y="-428" width="76" height="66" fill="#e8d8c8"/><circle cx="-24" cy="-400" r="12" fill="#c8a07a"/><circle cx="6" cy="-400" r="12" fill="#c8a07a"/><path d="M-36 -380 h 54 v 18 h -54Z" fill="#fff"/>', '#c9a24a')}
        <path d="M200 -350 q -10 -60 30 -80 q 40 20 30 80Z" fill="#5a8a5a"/></g>
      <!-- the sleeping cat -->
      <g transform="translate(330 770)"><ellipse rx="80" ry="34" fill="#5a5a5a" class="el-breathe"/><circle cx="-62" cy="-6" r="28" fill="#5a5a5a"/><path d="M-80 -28 l 2 -22 l 14 14 Z M-56 -32 l 8 -20 l 8 18 Z" fill="#4a4a4a"/><path d="M-74 -6 q 6 4 12 0 M-56 -6 q 6 4 12 0" stroke="#222" stroke-width="3" fill="none"/><path d="M70 10 q 40 20 10 40" stroke="#5a5a5a" stroke-width="14" fill="none" stroke-linecap="round"/>
        <text x="-20" y="-60" font-family="${SERIF}" font-style="italic" font-size="26" fill="#fff" class="el-zzz">z z z</text></g>
    `, K.rad('el-fireglow', [[0, '#ffb84a', 0.9], [1, '#ff5a1a', 0]]));
    const fg = K.svg(`
      <rect width="1600" height="900" fill="url(#el-warm)"/>
      <!-- your armchair arm, your knitting, your tea -->
      <path d="M1180 900 Q 1170 700 1300 660 H 1600 V 900Z" fill="#6a8a5a"/><path d="M1200 900 Q 1196 720 1310 690 H 1600" fill="none" stroke="#5a7a4a" stroke-width="10"/>
      <g transform="translate(1420 650)"><circle r="70" fill="#c84a6a"/>${T(6, (i) => `<path d="M-60 ${-40 + i * 16} q 60 ${-10 + (i % 2) * 20} 120 0" stroke="#a83a5a" stroke-width="4" fill="none"/>`)}
        <line x1="-100" y1="-120" x2="40" y2="20" stroke="#d9c08a" stroke-width="8" stroke-linecap="round"/><line x1="-40" y1="-130" x2="20" y2="40" stroke="#d9c08a" stroke-width="8" stroke-linecap="round"/>
        <path d="M-70 40 q -120 80 -220 60" stroke="#c84a6a" stroke-width="5" fill="none" class="el-yarn"/></g>
      <g transform="translate(150 820)"><ellipse cy="60" rx="120" ry="26" fill="#f4ead6"/><path d="M-70 -50 h 140 l -10 100 h -120 Z" fill="#f4ead6" stroke="#c9a24a" stroke-width="4"/><path d="M70 -30 q 40 0 40 30 q 0 30 -40 30" fill="none" stroke="#c9a24a" stroke-width="8"/><ellipse cy="-50" rx="70" ry="12" fill="#a8703a"/><path d="M-40 0 q 40 20 80 0" stroke="#6a9ad0" stroke-width="5" fill="none"/></g>
      <g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".5"><path class="el-steam" d="M135 760 q -14 -22 0 -44 q 14 -22 0 -44"/><path class="el-steam s2" d="M165 760 q 14 -22 0 -44 q -14 -22 0 -44"/></g>
      <rect width="1600" height="900" fill="url(#el-vig)"/>
    `, K.rad('el-warm', [[0, '#ffa040', 0.16], [1, '#ffa040', 0]], 0.42, 0.6, 0.6) + K.vignette('el-vig', '#1a0a04', 0.55));
    K.add('elder', {
      id: 'fireside', name: 'By the fire', sound: 'fireside', focus: 760,
      layers: [{ svg: bg, depth: 0.12, blur: 2 }, { svg: mid, depth: 0.35 }, { svg: fg, depth: 0.8, blur: 4 }],
      css: `
        .el-pend { animation: elpend 2s ease-in-out infinite alternate; transform-origin: 0 0; }
        @keyframes elpend { from { transform: rotate(-12deg); } to { transform: rotate(12deg); } }
        /* Flames: three layers licking upward on uneven rhythms that never line up, so the fire never repeats visibly. */
        .el-flame { transform-origin: 0 -20px; animation: elflame 1.31s ease-in-out infinite; }
        .el-flame.f2 { animation-duration: .97s; animation-delay: -.4s; } .el-flame.f3 { animation-duration: .73s; animation-delay: -.2s; }
        @keyframes elflame { 0%, 100% { transform: scale(1, 1) skewX(0); } 13% { transform: scale(.96, 1.08) skewX(3deg); } 27% { transform: scale(1.03, .95) skewX(-2deg); }
          41% { transform: scale(.93, 1.15) skewX(4deg); } 55% { transform: scale(1.02, .97) skewX(-3deg); } 70% { transform: scale(.97, 1.1) skewX(2deg); } 85% { transform: scale(1.01, .96) skewX(-1deg); } }
        /* The glow on the bricks flickers with the flames, never in a steady pulse. */
        .el-glow { animation: elglow 2.3s linear infinite; }
        @keyframes elglow { 0%, 100% { opacity: .85; } 9% { opacity: 1; } 17% { opacity: .78; } 31% { opacity: .95; } 38% { opacity: .7; } 52% { opacity: 1; } 66% { opacity: .82; } 79% { opacity: .96; } 88% { opacity: .75; } }
        /* Embers: carried up by the hot air, wandering side to side, shrinking as they cool. */
        .el-spark { animation: elspark 2.8s cubic-bezier(.3,.1,.6,1) infinite; }
        @keyframes elspark { 0% { transform: translate(0,0) scale(1); opacity: 0; } 8% { opacity: 1; } 35% { transform: translate(var(--a),-80px) scale(.9); }
          65% { transform: translate(var(--b),-160px) scale(.7); opacity: .8; } 100% { transform: translate(var(--c),-250px) scale(.3); opacity: 0; } }
        /* The cat breathes slowly from its belly: a small rise, not a balloon. */
        .el-breathe { animation: elbreathe 3.4s ease-in-out infinite; transform-origin: 0 34px; }
        @keyframes elbreathe { 0%, 100% { transform: scale(1, 1); } 40% { transform: scale(1.012, 1.05); } 55% { transform: scale(1.012, 1.05); } }
        .el-zzz { animation: steam 4s ease-in-out infinite; }
        .el-show { animation: elshow 5s steps(1) infinite; }
        @keyframes elshow { 0%, 60% { opacity: 1; } 61%, 100% { opacity: .2; } }
        .el-tvflick { animation: eltv 2.4s steps(1) infinite; }
        @keyframes eltv { 0%, 100% { opacity: .05; } 30% { opacity: .12; } 55% { opacity: .02; } 80% { opacity: .09; } }
        .el-steam { animation: steam 3s ease-in-out infinite; } .el-steam.s2 { animation-delay: -1.5s; }`
    });
  }
})();
