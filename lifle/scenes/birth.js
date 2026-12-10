/* LIFLE scene: BIRTH. You are lying on your back in a delivery room, eyes just
   opening: the ceiling, the big surgical lamp, and the doctors and a nurse leaning
   over you in masks. game.js pulls this into focus as the eyelids open. */
(function () {
  'use strict';
  const K = window.LIFLE_KIT, T = K.times;

  // A face seen from below/close up: cap, mask, eyes. (x, y) = centre of the face.
  function face(o) {
    const s = o.s || 1, skin = o.skin, skinD = K.shade(skin, 0.82), cap = o.cap, capD = K.shade(cap, 0.8);
    const mask = o.mask || '#8fc4e8', maskD = K.shade(mask, 0.85);
    const eyeY = -20;
    return `<g transform="translate(${o.x} ${o.y}) rotate(${o.rot || 0}) scale(${s})"><g class="${o.cls || ''}">
      <!-- shoulders/scrubs -->
      <path d="M-260 420 Q -250 200 -120 170 L 120 170 Q 250 200 260 420 Z" fill="${o.scrubs}"/>
      <path d="M-60 170 L 0 250 L 60 170" fill="${K.shade(o.scrubs, 0.8)}"/>
      <!-- neck, ears, head -->
      <rect x="-50" y="100" width="100" height="90" fill="${skinD}"/>
      <ellipse cx="-142" cy="${eyeY + 20}" rx="24" ry="40" fill="${skinD}"/><ellipse cx="142" cy="${eyeY + 20}" rx="24" ry="40" fill="${skinD}"/>
      <ellipse cx="0" cy="0" rx="145" ry="175" fill="${skin}"/>
      <ellipse cx="40" cy="10" rx="110" ry="160" fill="${skinD}" opacity=".18"/>
      <!-- surgical cap with folds -->
      <path d="M-152 -40 Q -170 -200 0 -210 Q 170 -200 152 -40 Q 0 -80 -152 -40 Z" fill="${cap}"/>
      <path d="M-152 -40 Q 0 -80 152 -40 L 150 -20 Q 0 -62 -150 -20 Z" fill="${capD}"/>
      ${T(5, (i) => `<path d="M${-110 + i * 55} -170 q 10 50 -4 110" stroke="${capD}" stroke-width="5" fill="none" opacity=".6"/>`)}
      ${o.pattern ? T(10, (i) => `<circle cx="${-120 + (i % 5) * 60}" cy="${-150 + Math.floor(i / 5) * 60}" r="10" fill="${o.pattern}" opacity=".8"/>`) : ''}
      <!-- eyes, brows, crow's feet -->
      ${[-1, 1].map((d) => `<g transform="translate(${d * 58} ${eyeY})">
        <ellipse rx="34" ry="20" fill="#fff"/><circle cx="${-d * 2}" cy="4" r="16" fill="${o.iris}"/><circle cx="${-d * 2}" cy="4" r="8" fill="#111"/><circle cx="${-d * 2 + 5}" cy="-1" r="5" fill="#fff"/>
        <path d="M-36 0 Q 0 -30 36 0" fill="none" stroke="${skinD}" stroke-width="7"/>
        <path d="M-40 -42 Q 0 ${o.worried ? -64 : -54} 40 -40" fill="none" stroke="${o.brow}" stroke-width="12" stroke-linecap="round"/>
        <path d="M${d * 40} 6 l ${d * 16} 4 M${d * 40} 16 l ${d * 14} 10" stroke="${skinD}" stroke-width="3" opacity="${o.old ? 0.8 : 0}"/>
        ${o.glasses ? `<rect x="-46" y="-26" width="92" height="56" rx="22" fill="#cfe8ff" fill-opacity=".18" stroke="#2a2a2a" stroke-width="7"/>` : ''}</g>`).join('')}
      ${o.glasses ? `<path d="M-12 ${eyeY - 4} q 12 -10 24 0" stroke="#2a2a2a" stroke-width="7" fill="none"/>` : ''}
      <!-- mask: pleats, wire over the nose, ear loops -->
      <path d="M-142 30 Q -150 20 -120 14 Q 0 0 120 14 Q 150 20 142 30 L 130 120 Q 0 190 -130 120 Z" fill="${mask}"/>
      ${T(3, (i) => `<path d="M-130 ${52 + i * 26} Q 0 ${40 + i * 34} 130 ${52 + i * 26}" stroke="${maskD}" stroke-width="5" fill="none"/>`)}
      <path d="M-50 16 Q 0 4 50 16" stroke="#e8f4ff" stroke-width="6" fill="none"/>
      <path d="M-140 40 Q -170 0 -150 -30 M140 40 Q 170 0 150 -30" stroke="#f4f4f4" stroke-width="5" fill="none"/>
      <path class="${o.talk ? 'bd-talk' : ''}" d="M-40 92 Q 0 ${o.smile ? 110 : 100} 40 92" stroke="${maskD}" stroke-width="5" fill="none"/>
    </g></g>`;
  }

  // A gloved hand reaching in from the edge.
  function glove(x, y, rot, s, col = '#7ab8f0', cls = '') {
    const d = K.shade(col, 0.82);
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><g class="${cls}">
      <rect x="-70" y="60" width="140" height="300" rx="40" fill="${K.shade(col, 0.92)}"/><rect x="-74" y="60" width="148" height="34" rx="12" fill="${d}"/>
      <path d="M-70 70 Q -80 -10 -40 -30 L 50 -30 Q 80 -10 70 70 Z" fill="${col}"/>
      ${[-48, -16, 16, 46].map((fx, i) => `<rect x="${fx - 14}" y="${-120 + Math.abs(i - 1.5) * 18}" width="28" height="${110 - Math.abs(i - 1.5) * 14}" rx="14" fill="${i % 2 ? col : d}"/>`).join('')}
      <rect x="54" y="-40" width="28" height="80" rx="14" fill="${d}" transform="rotate(30 68 0)"/>
    </g></g>`;
  }

  const ceiling = K.svg(`
    <rect width="1600" height="900" fill="#e9eef0"/>
    <!-- ceiling tiles, seen from below -->
    ${T(9, (c) => T(6, (r) => `<rect x="${c * 190 - 40}" y="${r * 170 - 40}" width="184" height="164" fill="${(r + c) % 2 ? '#f2f5f6' : '#eef2f3'}"/>`))}
    ${T(10, (c) => `<rect x="${c * 190 - 46}" y="0" width="6" height="900" fill="#cfd8dc"/>`)}${T(7, (r) => `<rect x="0" y="${r * 170 - 46}" width="1600" height="6" fill="#cfd8dc"/>`)}
    <rect x="160" y="80" width="300" height="110" rx="6" fill="#ffffff"/><rect x="170" y="90" width="280" height="90" fill="#f7fbff"/>
    <rect x="1180" y="640" width="300" height="110" rx="6" fill="#ffffff"/><rect x="1190" y="650" width="280" height="90" fill="#f7fbff"/>
    <!-- a monitor arm and a drip stand poking in -->
    <rect x="1350" y="0" width="30" height="300" fill="#b0bcc4"/><rect x="1280" y="290" width="200" height="140" rx="10" fill="#2b3338"/><rect x="1292" y="302" width="176" height="116" fill="#0d1a12"/>
    <polyline class="bd-ecg" points="1296,370 1330,370 1340,350 1350,392 1360,360 1370,370 1464,370" fill="none" stroke="#3ae06a" stroke-width="4"/>
    <text x="1460" y="330" text-anchor="end" font-family="Arial" font-weight="700" font-size="26" fill="#3ae06a">♥ 142</text>
    <rect x="70" y="560" width="10" height="340" fill="#b0bcc4"/><path d="M40 560 h 70" stroke="#b0bcc4" stroke-width="8"/><rect x="60" y="580" width="60" height="100" rx="14" fill="#dff1ff" stroke="#9ab8cc" stroke-width="4"/>
  `);
  const lamp = K.svg(`
    <!-- the big surgical lamp -->
    <rect x="770" y="0" width="60" height="140" fill="#b0bcc4"/><rect x="740" y="120" width="120" height="40" rx="14" fill="#9aa8b0"/>
    <g transform="translate(800 330)">
      <circle r="250" fill="url(#bd-halo)"/>
      <circle r="200" fill="#dfe6ea"/><circle r="186" fill="#c9d3d8"/>
      ${T(7, (i) => { const a = (i / 6) * Math.PI * 2, rr = i === 6 ? 0 : 110; return `<g transform="translate(${(Math.cos(a) * rr).toFixed(0)} ${(Math.sin(a) * rr).toFixed(0)})"><circle r="54" fill="#f4f7f8"/><circle r="40" fill="url(#bd-bulb)" class="bd-bulb"/></g>`; })}
      <circle r="18" fill="#9aa8b0"/>
    </g>
  `, K.rad('bd-halo', [[0.6, '#fffbe8', 0.9], [1, '#fffbe8', 0]]) + K.rad('bd-bulb', [[0, '#ffffff'], [0.6, '#fffbe0'], [1, '#ffe9a0']]));
  const people = K.svg(`
    ${face({ x: 260, y: 520, s: 1.25, rot: 28, skin: '#c68a5e', cap: '#4a8a6a', scrubs: '#4a8a6a', iris: '#4a2a14', brow: '#2b1a10', cls: 'bd-lean a', smile: true })}
    ${face({ x: 1330, y: 560, s: 1.35, rot: -30, skin: '#f1c7a5', cap: '#f2a6c4', pattern: '#ffffff', scrubs: '#e98cb2', mask: '#c9e6f8', iris: '#3a7ab8', brow: '#8a5a2a', cls: 'bd-lean b', talk: true, smile: true })}
    ${face({ x: 800, y: 800, s: 1.2, rot: 4, skin: '#e8b48a', cap: '#3a6aa8', scrubs: '#3a6aa8', iris: '#5a3a1a', brow: '#9a9a9a', glasses: true, old: true, cls: 'bd-lean c', talk: true })}
    ${glove(470, 900, 24, 1.1, '#7ab8f0', 'bd-hand a')}${glove(1130, 920, -22, 1.1, '#7ab8f0', 'bd-hand b')}
  `);
  K.add('birth', {
    id: 'delivery', name: 'The delivery room', sound: 'hospital', focus: 800,
    layers: [{ svg: ceiling, depth: 0.05, blur: 4 }, { svg: lamp, depth: 0.12, blur: 2 }, { svg: people, depth: 0.4 }],
    css: `
      /* The doctors lean in for a closer look and settle back, each at their own pace. */
      .bd-lean { animation: bdlean 6.4s ease-in-out infinite; }
      .bd-lean.b { animation-duration: 5.3s; animation-delay: -2s; } .bd-lean.c { animation-duration: 7.1s; animation-delay: -4s; }
      @keyframes bdlean { 0%, 100% { transform: translate(0, 0) rotate(0); } 28% { transform: translate(-6px, -12px) rotate(1.2deg); } 46% { transform: translate(-10px, -18px) rotate(2deg); }
        58% { transform: translate(-9px, -16px) rotate(1.6deg); } 80% { transform: translate(-2px, -4px) rotate(.4deg); } }
      .bd-hand { animation: bdhand 3s ease-in-out infinite alternate; } .bd-hand.b { animation-delay: -1.4s; }
      @keyframes bdhand { from { transform: translateY(0); } to { transform: translateY(-40px); } }
      /* Talking under the mask: uneven syllables in short phrases, with pauses between them. */
      .bd-talk { animation: bdtalk 2.8s linear infinite; }
      @keyframes bdtalk { 0%, 30%, 36%, 100% { transform: translateY(0); } 4% { transform: translateY(6px); } 8% { transform: translateY(1px); } 12% { transform: translateY(8px); }
        16% { transform: translateY(2px); } 20% { transform: translateY(5px); } 25% { transform: translateY(0); } 40% { transform: translateY(7px); } 44% { transform: translateY(2px); }
        49% { transform: translateY(8px); } 54% { transform: translateY(1px); } 58% { transform: translateY(5px); } 63% { transform: translateY(0); } }
      .bd-bulb { animation: glow 3s ease-in-out infinite alternate; }
      .bd-ecg { stroke-dasharray: 260; animation: bdecg 1.1s linear infinite; }
      @keyframes bdecg { from { stroke-dashoffset: 260; } to { stroke-dashoffset: -260; } }`
  });
})();
