/* LIFLE scenes: KID (age 7). See scenes/kit.js for how a scene is built. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, P = K.person, T = K.times;

  /* ===================== 1. The playground, sunny morning ===================== */
  {
    const bg = K.svg(`
      <rect width="1600" height="900" fill="url(#kp-sky)"/>
      <circle cx="1330" cy="150" r="220" fill="url(#kp-sun)"/>
      <circle cx="1330" cy="150" r="62" fill="#fff6c8"/>
      ${K.cloud(240, 150, 1.1, 0.95, 'kp-c1')}${K.cloud(760, 95, 0.8, 0.9, 'kp-c2')}${K.cloud(1080, 230, 0.6, 0.8, 'kp-c1')}
      <path d="M0 560 Q 200 470 420 520 T 860 500 T 1300 490 T 1600 520 V 900 H0Z" fill="#a6d98a"/>
      <path d="M0 590 Q 300 530 640 570 T 1200 555 T 1600 580 V 900 H0Z" fill="#8fcf72"/>
      ${T(9, (i) => K.tree(60 + i * 190, 598 - (i % 2) * 14, 0.55 + (i % 3) * 0.08, ['#3d7a3a', '#4c8f45', '#5fa552', '#7dbd66'], i + 3))}
      <g fill="#e9e1d2">${T(5, (i) => `<g transform="translate(${180 + i * 330} 540)"><rect x="0" y="0" width="70" height="44" fill="#efe6d6"/><path d="M-6 2 L 35 -26 L 76 2 Z" fill="#c46a4e"/><rect x="26" y="20" width="16" height="24" fill="#8a5a34"/><rect x="8" y="10" width="12" height="12" fill="#9fd3ff"/><rect x="50" y="10" width="12" height="12" fill="#9fd3ff"/></g>`)}</g>
    `, K.lin('kp-sky', [[0, '#3c9cf0'], [0.6, '#8fcaf7'], [1, '#d7efff']]) + K.rad('kp-sun', [[0, '#fff3b0', 0.9], [0.4, '#ffe98a', 0.35], [1, '#ffe98a', 0]]));

    const mid = K.svg(`
      <path d="M0 640 Q 800 600 1600 640 V900 H0Z" fill="url(#kp-grass)"/>
      <path d="M640 900 Q 760 720 900 640 L 960 640 Q 860 740 860 900 Z" fill="#e8d6b0" opacity=".85"/>
      ${K.grass(11, 380, 0, 1600, 650, 900)}
      ${T(14, (i) => K.flower(70 + ((i * 337) % 1500), 690 + ((i * 97) % 180), 0.7, ['#ff7eb6', '#fff', '#ffd23f', '#b08cff'][i % 4]))}
      <!-- slide -->
      <ellipse cx="560" cy="668" rx="260" ry="22" fill="#000" opacity=".12"/>
      <g stroke-linecap="round">
        <line x1="330" y1="668" x2="352" y2="330" stroke="#1f5fbf" stroke-width="16"/><line x1="430" y1="668" x2="448" y2="330" stroke="#2f6fd6" stroke-width="16"/>
        ${T(5, (i) => `<line x1="${336 + i * 3}" y1="${612 - i * 64}" x2="${434 + i * 3}" y2="${612 - i * 64}" stroke="#2f6fd6" stroke-width="9"/>`)}
        <line x1="478" y1="668" x2="482" y2="330" stroke="#1f5fbf" stroke-width="14"/>
      </g>
      <rect x="338" y="318" width="160" height="20" rx="6" fill="#ffc531"/><rect x="338" y="332" width="160" height="8" fill="#d99c12"/>
      <path d="M322 322 L 418 236 L 514 322 Z" fill="#ff7a3d"/><path d="M418 236 L 514 322 L 470 322 Z" fill="#e0602a"/>
      <path d="M486 344 C 590 390 600 600 800 650" fill="none" stroke="#b9282a" stroke-width="66" stroke-linecap="round"/>
      <path d="M486 344 C 590 390 600 600 800 650" fill="none" stroke="#ff5a4e" stroke-width="48" stroke-linecap="round"/>
      <path d="M492 338 C 596 382 606 590 806 640" fill="none" stroke="#ffa094" stroke-width="10" stroke-linecap="round" opacity=".9"/>
      <g class="kp-slider">${P({ x: 0, y: 0, h: 120, age: 'kid', hairStyle: 'pony', hair: '#d9a441', top: '#3fb8a0', bottom: '#3a4a7a', armsUp: true })}</g>
      <!-- swing set -->
      <ellipse cx="1140" cy="676" rx="270" ry="20" fill="#000" opacity=".12"/>
      <g stroke-linecap="round"><line x1="900" y1="680" x2="968" y2="282" stroke="#1f5fbf" stroke-width="18"/><line x1="1036" y1="680" x2="968" y2="282" stroke="#2f6fd6" stroke-width="18"/>
        <line x1="1250" y1="680" x2="1318" y2="282" stroke="#1f5fbf" stroke-width="18"/><line x1="1386" y1="680" x2="1318" y2="282" stroke="#2f6fd6" stroke-width="18"/>
        <line x1="955" y1="282" x2="1332" y2="282" stroke="#2457b0" stroke-width="18"/></g>
      <g class="kp-swing s1" style="transform-origin:1080px 288px">
        <line x1="1056" y1="288" x2="1056" y2="540" stroke="#8a8f99" stroke-width="5" stroke-dasharray="7 3"/><line x1="1104" y1="288" x2="1104" y2="540" stroke="#8a8f99" stroke-width="5" stroke-dasharray="7 3"/>
        ${P({ x: 1080, y: 590, h: 130, age: 'kid', sit: true, hairStyle: 'short', hair: '#2b1a10', skin: '#c68a5e', top: '#ff6b5a', bottom: '#2d5aa0' })}
        <rect x="1042" y="538" width="76" height="14" rx="5" fill="#ffb627"/>
      </g>
      <g class="kp-swing s2" style="transform-origin:1230px 288px">
        <line x1="1206" y1="288" x2="1206" y2="552" stroke="#8a8f99" stroke-width="5" stroke-dasharray="7 3"/><line x1="1254" y1="288" x2="1254" y2="552" stroke="#8a8f99" stroke-width="5" stroke-dasharray="7 3"/>
        <rect x="1192" y="550" width="76" height="14" rx="5" fill="#ffb627"/>
      </g>
      <!-- bench with a parent -->
      <g><rect x="120" y="610" width="170" height="12" rx="4" fill="#9c6b3f"/><rect x="120" y="582" width="170" height="10" rx="4" fill="#9c6b3f"/><rect x="130" y="620" width="8" height="40" fill="#5a3b24"/><rect x="272" y="620" width="8" height="40" fill="#5a3b24"/>
        ${P({ x: 200, y: 660, h: 150, sit: true, hairStyle: 'long', hair: '#6b3a1f', top: '#b85c8a', bottom: '#2f3a55' })}</g>
      <!-- kid running across -->
      <g class="kp-runner">${P({ x: 0, y: 0, h: 120, age: 'kid', walk: 'run', hairStyle: 'curly', hair: '#1a1a1a', skin: '#8d5a3b', top: '#ffd23f', bottom: '#4a5a8a' })}</g>
      <g class="kp-ball"><ellipse cx="1480" cy="752" rx="34" ry="7" fill="#000" opacity=".15" class="kp-ballshadow"/><g class="kp-ballb"><circle cx="1480" cy="716" r="34" fill="#ff4d4d"/><path d="M1446 716 Q 1480 696 1514 716" stroke="#fff" stroke-width="7" fill="none"/><circle cx="1468" cy="702" r="8" fill="#fff" opacity=".5"/></g></g>
    `, K.lin('kp-grass', [[0, '#7fd65a'], [1, '#3f9a36']]));

    const fg = K.svg(`
      ${K.grass(21, 120, 0, 380, 820, 905, ['#2f7a2c', '#3f8f3a', '#4fa046'], [40, 90])}
      ${K.grass(22, 120, 1220, 1600, 820, 905, ['#2f7a2c', '#3f8f3a', '#4fa046'], [40, 90])}
      <g class="kp-fly"><g class="kp-wings"><ellipse cx="690" cy="420" rx="14" ry="10" fill="#ff9de2"/><ellipse cx="712" cy="420" rx="14" ry="10" fill="#ffb8f0"/></g><rect x="699" y="410" width="4" height="18" rx="2" fill="#4a2a5a"/></g>
    `);

    K.add('kid', {
      id: 'playground', name: 'The playground', sound: 'playground', focus: 980,
      layers: [{ svg: bg, depth: 0.15, blur: 2.5 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 1, blur: 5 }],
      css: `
        .kp-c1 { animation: drift 46s ease-in-out infinite alternate; } .kp-c2 { animation: drift 60s ease-in-out infinite alternate-reverse; }
        .kp-swing { animation: swing 2.4s ease-in-out infinite alternate; } .kp-swing.s2 { animation-duration: 3.2s; animation-delay: -1.1s; }
        .kp-slider { animation: kpslide 5s infinite; }
        /* Sit at the top, speed up down the slope, slow down along the flat end, hop off. */
        @keyframes kpslide {
          0%, 20% { transform: translate(470px,330px) rotate(0deg); opacity: 1; animation-timing-function: cubic-bezier(.5,0,.9,.6); }
          55% { transform: translate(610px,520px) rotate(14deg); animation-timing-function: linear; }
          63% { transform: translate(720px,612px) rotate(9deg); animation-timing-function: cubic-bezier(.1,.6,.4,1); }
          74% { transform: translate(800px,644px) rotate(3deg); opacity: 1; animation-timing-function: cubic-bezier(.3,.8,.5,1); }
          80% { transform: translate(822px,628px) rotate(0deg); animation-timing-function: cubic-bezier(.5,0,.8,.5); }
          86%, 100% { transform: translate(840px,650px); opacity: 0; }
        }
        .kp-runner { animation: kprun 9s linear infinite; }
        @keyframes kprun { from { transform: translate(-120px, 760px); } to { transform: translate(1720px, 740px); } }
        /* A real bounce: slows to a stop at the top, falls faster and faster, and squashes
           flat for a moment when it hits the ground. The shadow shrinks as the ball rises. */
        .kp-ballb { transform-origin: 1480px 750px; animation: kpbounce 1.1s infinite; }
        @keyframes kpbounce {
          0% { transform: translateY(0) scale(1.18, .8); animation-timing-function: cubic-bezier(.2,.6,.4,1); }
          6% { transform: translateY(-18px) scale(.94, 1.08); animation-timing-function: cubic-bezier(.33,.66,.66,1); }
          50% { transform: translateY(-120px) scale(1, 1); animation-timing-function: cubic-bezier(.33,0,.66,.33); }
          94% { transform: translateY(-14px) scale(.95, 1.06); animation-timing-function: linear; }
          100% { transform: translateY(0) scale(1.18, .8); }
        }
        .kp-ballshadow { transform-origin: 1480px 752px; animation: kpshadow 1.1s infinite; }
        @keyframes kpshadow {
          0%, 100% { transform: scale(1.1); opacity: .2; animation-timing-function: cubic-bezier(.33,.66,.66,1); }
          50% { transform: scale(.5); opacity: .06; animation-timing-function: cubic-bezier(.33,0,.66,.33); }
        }
        .kp-fly { animation: flutter 10s linear infinite; } .kp-wings { transform-origin: 701px 420px; animation: flap .16s linear infinite alternate; }`
    });
  }

  /* ===================== 2. Your bedroom, bedtime ===================== */
  {
    const r = K.rng(7);
    const stars = T(40, () => `<circle cx="${(1010 + r() * 360).toFixed(0)}" cy="${(120 + r() * 230).toFixed(0)}" r="${(1 + r() * 2).toFixed(1)}" fill="#fff" class="kb-tw" style="animation-delay:-${(r() * 3).toFixed(1)}s"/>`);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#3b4a8a"/>
      <rect width="1600" height="900" fill="url(#kb-paper)"/>
      <rect y="560" width="1600" height="340" fill="#6b4a3a"/>
      ${T(17, (i) => `<rect x="${i * 100}" y="560" width="98" height="340" fill="${i % 2 ? '#74503e' : '#6b4a3a'}"/>`)}
      <rect y="548" width="1600" height="16" fill="#e9e2d6"/>
      <!-- window with night sky -->
      <rect x="990" y="100" width="400" height="270" fill="url(#kb-night)"/>${stars}
      <circle cx="1310" cy="170" r="34" fill="#fff6d8"/><circle cx="1296" cy="160" r="34" fill="#22306a"/>
      <rect x="990" y="100" width="400" height="270" fill="none" stroke="#f2ede4" stroke-width="18"/><rect x="1186" y="100" width="10" height="270" fill="#f2ede4"/>
      <path d="M960 80 Q 1000 260 960 420 L 1040 420 Q 1010 250 1040 80 Z" fill="#5fb0a0"/><path d="M1420 80 Q 1380 260 1420 420 L 1340 420 Q 1370 250 1340 80 Z" fill="#5fb0a0"/>
      <rect x="940" y="74" width="500" height="12" rx="6" fill="#c9a06a"/>
      <!-- shelf + toys -->
      <rect x="140" y="220" width="420" height="16" fill="#c9a06a"/><rect x="140" y="236" width="420" height="8" fill="#9c7448"/>
      <g transform="translate(180 220)"><rect x="0" y="-70" width="16" height="70" fill="#e85a5a"/><rect x="18" y="-62" width="14" height="62" fill="#4a90e2"/><rect x="34" y="-76" width="18" height="76" fill="#ffd23f"/><rect x="54" y="-58" width="14" height="58" fill="#5ac98a"/></g>
      <g transform="translate(300 220)"><rect x="-26" y="-74" width="52" height="56" rx="8" fill="#9aa8b8"/><rect x="-18" y="-64" width="36" height="20" rx="4" fill="#2b3a4a"/><circle cx="-8" cy="-54" r="4" fill="#5effc8"/><circle cx="8" cy="-54" r="4" fill="#5effc8"/><rect x="-20" y="-18" width="14" height="18" fill="#7a8898"/><rect x="6" y="-18" width="14" height="18" fill="#7a8898"/><line x1="0" y1="-74" x2="0" y2="-90" stroke="#7a8898" stroke-width="4"/><circle cx="0" cy="-92" r="5" fill="#ff5a5a"/></g>
      <g transform="translate(450 220)"><circle cx="0" cy="-34" r="30" fill="#b07a4a"/><circle cx="-24" cy="-60" r="12" fill="#b07a4a"/><circle cx="24" cy="-60" r="12" fill="#b07a4a"/><circle cx="0" cy="-74" r="24" fill="#c08a5a"/><circle cx="-8" cy="-78" r="3" fill="#222"/><circle cx="8" cy="-78" r="3" fill="#222"/><ellipse cx="0" cy="-68" rx="8" ry="6" fill="#e8c8a0"/></g>
      <!-- dinosaur poster -->
      ${K.frame(620, 140, 230, 170, `<rect x="626" y="146" width="218" height="158" fill="#bfe6c8"/><path d="M660 270 Q 680 210 740 215 Q 770 180 800 190 Q 818 196 808 210 Q 790 214 784 228 Q 800 260 790 270 Z" fill="#4f9a5a"/><circle cx="796" cy="198" r="3" fill="#222"/><path d="M700 220 l 10 -16 l 10 14 l 10 -16 l 10 16" fill="#3f7a48"/><text x="735" y="296" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="20" fill="#2b5a33">RAWR!</text>`, '#e2b04a')}
      <!-- ceiling mobile -->
      <line x1="560" y1="0" x2="560" y2="70" stroke="#ccc" stroke-width="2"/>
      <g class="kb-mobile" style="transform-origin:560px 70px"><line x1="470" y1="70" x2="650" y2="70" stroke="#ddd" stroke-width="3"/>
        <line x1="470" y1="70" x2="470" y2="110" stroke="#ccc" stroke-width="2"/><circle cx="470" cy="122" r="14" fill="#ffd23f"/>
        <line x1="560" y1="70" x2="560" y2="128" stroke="#ccc" stroke-width="2"/><path d="M560 128 l 8 18 l 20 2 l -15 13 l 5 20 l -18 -11 l -18 11 l 5 -20 l -15 -13 l 20 -2 Z" fill="#fff3a0"/>
        <line x1="650" y1="70" x2="650" y2="104" stroke="#ccc" stroke-width="2"/><circle cx="650" cy="118" r="16" fill="#ff8a5c"/><ellipse cx="650" cy="118" rx="26" ry="6" fill="none" stroke="#ffd0a0" stroke-width="3"/></g>
    `, K.lin('kb-night', [[0, '#0d1a4a'], [1, '#2a3f8a']]) + `<pattern id="kb-paper" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M40 18 l 4 9 l 10 1 l -7 7 l 2 10 l -9 -5 l -9 5 l 2 -10 l -7 -7 l 10 -1 Z" fill="#4a5aa0"/><circle cx="10" cy="60" r="3" fill="#4a5aa0"/></pattern>`);

    const mid = K.svg(`
      <!-- warm lamp light -->
      <circle cx="300" cy="470" r="420" fill="url(#kb-glow)" class="kb-glow"/>
      <!-- rug -->
      <ellipse cx="820" cy="790" rx="520" ry="90" fill="#d9675a"/><ellipse cx="820" cy="790" rx="460" ry="72" fill="#f08a6a"/><ellipse cx="820" cy="790" rx="380" ry="54" fill="#ffb48a"/>
      <!-- bed -->
      <rect x="980" y="440" width="560" height="60" rx="10" fill="#8a5a34"/>
      <rect x="1000" y="480" width="540" height="180" rx="20" fill="url(#kb-quilt)"/>
      ${T(6, (i) => T(3, (j) => `<rect x="${1010 + i * 88}" y="${490 + j * 54}" width="84" height="50" rx="6" fill="${['#ff8fa3', '#8fc8ff', '#ffd98f', '#a8e6a3'][(i + j) % 4]}" opacity=".85"/>`))}
      <rect x="1500" y="380" width="40" height="300" rx="8" fill="#9c6b40"/><rect x="980" y="400" width="40" height="280" rx="8" fill="#9c6b40"/>
      <ellipse cx="1110" cy="470" rx="90" ry="36" fill="#f8f4ea"/>
      <g transform="translate(1230 470)"><circle cx="0" cy="-10" r="34" fill="#c08a5a"/><circle cx="-26" cy="-40" r="12" fill="#c08a5a"/><circle cx="26" cy="-40" r="12" fill="#c08a5a"/><circle cx="0" cy="-50" r="28" fill="#d09a6a"/><circle cx="-9" cy="-54" r="3.5" fill="#222"/><circle cx="9" cy="-54" r="3.5" fill="#222"/><ellipse cx="0" cy="-42" rx="9" ry="7" fill="#f0d8b0"/><path d="M-22 -18 q 22 12 44 0" stroke="#e85a5a" stroke-width="6" fill="none"/></g>
      <!-- nightstand + lamp -->
      <rect x="200" y="520" width="200" height="160" rx="8" fill="#c99a62"/><rect x="214" y="560" width="172" height="10" fill="#a87a48"/><circle cx="300" cy="610" r="7" fill="#8a5a34"/>
      <rect x="290" y="440" width="20" height="80" fill="#e8e0d0"/><path d="M240 450 L 270 380 L 330 380 L 360 450 Z" fill="#ffe7a8"/><path d="M240 450 L 270 380 L 285 380 L 262 450 Z" fill="#ffd27a"/>
      <!-- toy train on its track -->
      <ellipse cx="760" cy="780" rx="230" ry="58" fill="none" stroke="#7a6a5a" stroke-width="14"/><ellipse cx="760" cy="780" rx="230" ry="58" fill="none" stroke="#b8a48a" stroke-width="4" stroke-dasharray="6 10"/>
      <g class="kb-train"><g class="kb-chug"><g transform="translate(-40 -36)"><rect x="12" y="-8" width="9" height="18" rx="2" fill="#333"/><rect x="9" y="-12" width="15" height="6" rx="2" fill="#444"/>
        <g fill="#fff">${[0, 1, 2].map((k) => `<circle class="kb-puff" cx="16" cy="-16" r="7" style="animation-delay:-${(k * 0.6).toFixed(1)}s"/>`).join('')}</g>
        <rect x="0" y="10" width="60" height="30" rx="4" fill="#e84a4a"/><rect x="40" y="-6" width="22" height="22" fill="#e84a4a"/><rect x="6" y="0" width="12" height="12" fill="#333"/><circle cx="12" cy="42" r="7" fill="#333"/><circle cx="48" cy="42" r="7" fill="#333"/><rect x="-30" y="16" width="26" height="22" rx="3" fill="#4a90e2"/><circle cx="-22" cy="40" r="6" fill="#333"/></g></g></g>
      <!-- blocks -->
      <g transform="translate(470 760)"><rect x="0" y="-50" width="50" height="50" fill="#ff7a5a"/><text x="25" y="-14" text-anchor="middle" font-family="Arial Black" font-size="32" fill="#fff">A</text><rect x="56" y="-50" width="50" height="50" fill="#4ab0ff"/><text x="81" y="-14" text-anchor="middle" font-family="Arial Black" font-size="32" fill="#fff">B</text><rect x="28" y="-102" width="50" height="50" fill="#ffd23f"/><text x="53" y="-66" text-anchor="middle" font-family="Arial Black" font-size="32" fill="#fff">C</text></g>
    `, K.rad('kb-glow', [[0, '#ffd98a', 0.55], [1, '#ffd98a', 0]]) + K.lin('kb-quilt', [[0, '#fff'], [1, '#e8e0f0']]));

    const fg = K.svg(`
      <rect width="1600" height="900" fill="#0a0f30" opacity=".18"/>
      <g transform="translate(70 860) rotate(-12)"><rect x="0" y="-120" width="120" height="120" rx="8" fill="#5ac98a"/><text x="60" y="-36" text-anchor="middle" font-family="Arial Black" font-size="80" fill="#fff">7</text></g>
      <g transform="translate(1480 900)"><circle cx="0" cy="-40" r="90" fill="#ff8fc8"/><circle cx="-30" cy="-70" r="20" fill="#fff" opacity=".4"/></g>
    `);
    // The toy train follows its oval track: 72 points worked out from the oval itself,
    // so it curves smoothly, turns to follow the track, looks narrower as it heads
    // round each bend, and gets bigger at the front of the oval (closer to you).
    function trainPath() {
      const cx = 760, cy = 780, a = 230, b = 58, n = 72;
      let k = '';
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2;           // starts at the right end, moving towards you
        const x = cx + a * Math.cos(t), y = cy + b * Math.sin(t);
        const dx = -a * Math.sin(t), dy = b * Math.cos(t), len = Math.hypot(dx, dy);
        const faceRight = dx >= 0 ? 1 : -1;
        const side = Math.max(0.45, Math.abs(dx) / len);   // foreshortened at the bends
        const near = 0.82 + 0.18 * Math.sin(t);            // perspective: bigger at the front
        // Lean gently with the curve; at the bends it turns towards you, so it narrows instead of tipping up.
        const lean = (Math.atan2(dy * faceRight, dx * faceRight) * 180) / Math.PI;
        const tilt = Math.max(-16, Math.min(16, lean * side * side));
        k += `${((i / n) * 100).toFixed(2)}% { transform: translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${(faceRight * side * near).toFixed(3)}, ${near.toFixed(3)}); } `;
      }
      return `@keyframes kbtrain { ${k}}`;
    }
    K.add('kid', {
      id: 'bedroom', name: 'Your bedroom', sound: 'musicbox', focus: 820,
      layers: [{ svg: bg, depth: 0.15, blur: 1.5 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 1, blur: 6 }],
      css: `
        .kb-tw { animation: twinkle 2.6s ease-in-out infinite alternate; }
        .kb-mobile { animation: mobile 7s ease-in-out infinite alternate; }
        @keyframes mobile { from { transform: rotate(-8deg); } to { transform: rotate(8deg); } }
        .kb-glow { animation: glow 3s ease-in-out infinite alternate; }
        .kb-train { animation: kbtrain 10s linear infinite; }
        ${trainPath()}
        .kb-chug { animation: kbchug .26s cubic-bezier(.37,0,.63,1) infinite alternate; }
        @keyframes kbchug { from { transform: translateY(0) rotate(0deg); } to { transform: translateY(-1.5px) rotate(-.8deg); } }
        .kb-puff { opacity: 0; animation: kbpuff 1.8s cubic-bezier(.2,.6,.4,1) infinite; transform-origin: 16px -16px; }
        @keyframes kbpuff { 0% { opacity: .85; transform: translate(0, 0) scale(.4); } 100% { opacity: 0; transform: translate(-26px, -46px) scale(2.2); } }`
    });
  }

  /* ===================== 3. Your birthday party ===================== */
  {
    const r = K.rng(12);
    const balloon = (x, y, c, i) => `<g class="kq-bal" style="animation-delay:-${(i * 0.7).toFixed(1)}s"><path d="M${x} ${y + 60} q 10 60 -6 140" stroke="#ddd" stroke-width="2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="44" ry="54" fill="${c}"/><ellipse cx="${x - 14}" cy="${y - 20}" rx="10" ry="16" fill="#fff" opacity=".35"/><path d="M${x - 6} ${y + 54} l 6 10 l 6 -10 Z" fill="${c}"/></g>`;
    const confetti = T(60, (i) => `<rect class="kq-conf" x="${(r() * 1600).toFixed(0)}" y="-20" width="${(6 + r() * 6).toFixed(0)}" height="${(10 + r() * 6).toFixed(0)}" fill="${['#ff5a8a', '#ffd23f', '#4ab0ff', '#5ac98a', '#b08cff'][i % 5]}" style="animation-delay:-${(r() * 6).toFixed(1)}s;animation-duration:${(5 + r() * 4).toFixed(1)}s"/>`);
    const bg = K.svg(`
      <rect width="1600" height="900" fill="#ffe9c9"/>
      ${T(16, (i) => `<rect x="${i * 100}" width="50" height="900" fill="#ffdfb5"/>`)}
      <rect y="600" width="1600" height="300" fill="#b98a5e"/>
      ${K.window(1180, 160, 280, 220, ['#7cc4ff', '#e1f3ff'], '#fff', 'kq-win')}
      <!-- bunting + banner -->
      <path d="M0 60 Q 400 150 800 70 T 1600 60" fill="none" stroke="#c9a06a" stroke-width="3"/>
      ${T(16, (i) => { const x = 50 + i * 100, y = 60 + Math.sin((i / 16) * Math.PI * 2) * 30 + 30; return `<path d="M${x - 30} ${y} l 60 0 l -30 50 Z" fill="${['#ff5a8a', '#ffd23f', '#4ab0ff', '#5ac98a'][i % 4]}"/>`; })}
      <g transform="translate(800 230)"><rect x="-380" y="-56" width="760" height="112" rx="16" fill="#ff5a8a"/><rect x="-370" y="-46" width="740" height="92" rx="12" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="14 10"/>
        <text x="0" y="16" text-anchor="middle" font-family="'Arial Rounded MT Bold','Arial Black',sans-serif" font-size="48" fill="#fff" class="kq-name">HAPPY BIRTHDAY {NAME}!</text></g>
      ${balloon(170, 360, '#ff5a5a', 0)}${balloon(270, 320, '#4ab0ff', 1)}${balloon(1370, 470, '#ffd23f', 2)}${balloon(1480, 430, '#b08cff', 3)}
    `);
    const mid = K.svg(`
      <!-- other kids around the table -->
      ${P({ x: 380, y: 640, h: 170, age: 'kid', hat: '#4ab0ff', hairStyle: 'curly', hair: '#1a1a1a', skin: '#8d5a3b', top: '#ff8a5c', armsUp: true, cls: 'kq-cheer' })}
      ${P({ x: 560, y: 630, h: 160, age: 'kid', hat: '#5ac98a', hairStyle: 'pony', hair: '#d9a441', top: '#b08cff' })}
      ${P({ x: 1040, y: 630, h: 165, age: 'kid', hat: '#ffd23f', hairStyle: 'short', hair: '#6b3a1f', top: '#3fb8a0' })}
      ${P({ x: 1230, y: 640, h: 172, age: 'kid', hat: '#ff5a8a', hairStyle: 'long', hair: '#2b1a10', skin: '#e0ac80', top: '#4a7bd1', armsUp: true, cls: 'kq-cheer d2' })}
      <!-- table -->
      <path d="M180 640 L 1420 640 L 1540 900 L 60 900 Z" fill="#fff"/>
      ${T(13, (i) => `<path d="M${180 + i * 95} 640 L ${275 + i * 95} 640 L ${255 + i * 110} 900 L ${150 + i * 110} 900 Z" fill="#ffd6e4" opacity="${i % 2 ? 0 : 0.8}"/>`)}
      <!-- cake -->
      <ellipse cx="800" cy="700" rx="210" ry="30" fill="#e8e0f0"/>
      <rect x="640" y="590" width="320" height="110" rx="12" fill="#fff4f8"/><rect x="640" y="590" width="320" height="26" rx="12" fill="#ff8fb8"/>
      ${T(8, (i) => `<path d="M${652 + i * 40} 612 q 8 24 16 0" fill="#ff8fb8"/>`)}
      <rect x="690" y="520" width="220" height="80" rx="10" fill="#fff4f8"/><rect x="690" y="520" width="220" height="20" rx="10" fill="#8fd0ff"/>
      ${T(6, (i) => `<path d="M${700 + i * 36} 536 q 7 20 14 0" fill="#8fd0ff"/>`)}
      ${T(7, (i) => { const x = 712 + i * 30; return `<rect x="${x - 4}" y="474" width="8" height="48" fill="${['#ff5a5a', '#4ab0ff', '#ffd23f', '#5ac98a'][i % 4]}"/><path class="kq-flame" style="transform-origin:${x}px 472px;animation-delay:-${(i * 0.13).toFixed(2)}s" d="M${x} 450 q 9 14 0 22 q -9 -8 0 -22" fill="#ffb02e"/><circle cx="${x}" cy="466" r="14" fill="url(#kq-cglow)"/>`; })}
      <!-- presents, plates, cups -->
      <g transform="translate(300 760)"><rect x="-70" y="-60" width="140" height="100" fill="#4ab0ff"/><rect x="-12" y="-60" width="24" height="100" fill="#ffd23f"/><rect x="-70" y="-24" width="140" height="22" fill="#ffd23f"/><path d="M0 -60 q -40 -40 -40 -4 Z M0 -60 q 40 -40 40 -4 Z" fill="#ffd23f"/></g>
      <g transform="translate(1290 780)"><rect x="-60" y="-50" width="120" height="90" fill="#5ac98a"/><rect x="-10" y="-50" width="20" height="90" fill="#ff5a8a"/><rect x="-60" y="-16" width="120" height="18" fill="#ff5a8a"/></g>
      <ellipse cx="560" cy="790" rx="70" ry="16" fill="#fff" stroke="#ffd0e0" stroke-width="4"/><path d="M540 786 l 40 -6 l -10 18 Z" fill="#ff8fb8"/>
      <ellipse cx="1050" cy="790" rx="70" ry="16" fill="#fff" stroke="#ffd0e0" stroke-width="4"/>
      <path d="M940 700 l 40 0 l -6 60 l -28 0 Z" fill="#ff5a8a"/><path d="M640 700 l 40 0 l -6 60 l -28 0 Z" fill="#4ab0ff"/>
    `, K.rad('kq-cglow', [[0, '#fff3b0', 0.8], [1, '#fff3b0', 0]]));
    const fg = K.svg(`${confetti}
      <g transform="translate(120 900) rotate(-30)"><path d="M0 0 L 40 -180 L 60 -180 L 30 0 Z" fill="#ff5a8a"/><path d="M40 -180 q 40 -30 90 -10 q -30 20 -70 22" fill="#ffd23f" class="kq-blower"/></g>`);
    K.add('kid', {
      id: 'party', name: 'Your birthday party', sound: 'party', focus: 800,
      layers: [{ svg: bg, depth: 0.15, blur: 1.5 }, { svg: mid, depth: 0.45 }, { svg: fg, depth: 1, blur: 3 }],
      css: `
        .kq-bal { animation: bob 3s ease-in-out infinite alternate; }
        /* Candle flames: a small, uneven dance (stretching, leaning, shrinking), never a steady wobble. */
        .kq-flame { animation: kqflame .9s ease-in-out infinite; } .kq-flame:nth-of-type(odd) { animation-duration: 1.13s; }
        @keyframes kqflame { 0%, 100% { transform: scale(1, 1) skewX(0); } 14% { transform: scale(.94, 1.1) skewX(-3deg); } 29% { transform: scale(1.02, .96) skewX(2deg); }
          46% { transform: scale(.9, 1.16) skewX(-1deg); } 61% { transform: scale(1, .98) skewX(4deg); } 78% { transform: scale(.95, 1.07) skewX(-2deg); } }
        /* Confetti: each piece spins around its own middle, drifts side to side and tumbles
           (the narrowing is it turning edge-on), like real paper falling. */
        .kq-conf { transform-box: fill-box; transform-origin: center; animation: kqfall linear infinite; }
        @keyframes kqfall { 0% { transform: translate(0.0px, -40px) rotate(0deg) scaleX(1.00); } 5% { transform: translate(10.0px, 10px) rotate(27deg) scaleX(0.59); } 10% { transform: translate(17.8px, 60px) rotate(54deg) scaleX(-0.31); } 15% { transform: translate(21.7px, 110px) rotate(81deg) scaleX(-0.95); } 20% { transform: translate(20.9px, 160px) rotate(108deg) scaleX(-0.81); } 25% { transform: translate(15.6px, 210px) rotate(135deg) scaleX(-0.12); } 30% { transform: translate(6.8px, 260px) rotate(162deg) scaleX(0.81); } 35% { transform: translate(-3.4px, 310px) rotate(189deg) scaleX(0.95); } 40% { transform: translate(-12.9px, 360px) rotate(216deg) scaleX(0.31); } 45% { transform: translate(-19.6px, 410px) rotate(243deg) scaleX(-0.59); } 50% { transform: translate(-22.0px, 460px) rotate(270deg) scaleX(-1.00); } 55% { transform: translate(-19.6px, 510px) rotate(297deg) scaleX(-0.59); } 60% { transform: translate(-12.9px, 560px) rotate(324deg) scaleX(0.31); } 65% { transform: translate(-3.4px, 610px) rotate(351deg) scaleX(0.95); } 70% { transform: translate(6.8px, 660px) rotate(378deg) scaleX(0.81); } 75% { transform: translate(15.6px, 710px) rotate(405deg) scaleX(0.12); } 80% { transform: translate(20.9px, 760px) rotate(432deg) scaleX(-0.81); } 85% { transform: translate(21.7px, 810px) rotate(459deg) scaleX(-0.95); } 90% { transform: translate(17.8px, 860px) rotate(486deg) scaleX(-0.31); } 95% { transform: translate(10.0px, 910px) rotate(513deg) scaleX(0.59); } 100% { transform: translate(0.0px, 960px) rotate(540deg) scaleX(1.00); } }
        .kq-cheer { animation: hop .45s ease-in-out infinite alternate; } .kq-cheer.d2 { animation-delay: -.2s; }
        /* Party blower: rolled up, then a puff shoots it out (overshoots and wobbles), then it curls back up. */
        .kq-blower { transform-origin: 40px -180px; animation: blower 2.6s infinite; }
        @keyframes blower { 0%, 52% { transform: scaleX(.18) rotate(0); animation-timing-function: cubic-bezier(.2,.9,.3,1); }
          60% { transform: scaleX(1.06) rotate(-4deg); } 64% { transform: scaleX(.97) rotate(2deg); } 68% { transform: scaleX(1.02) rotate(-1deg); }
          80% { transform: scaleX(1) rotate(0); animation-timing-function: cubic-bezier(.5,0,.8,.6); } 90%, 100% { transform: scaleX(.18) rotate(0); } }`
    });
  }
})();
