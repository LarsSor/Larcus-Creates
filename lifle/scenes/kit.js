/*
  LIFLE SCENE KIT
  ---------------
  Shared drawing helpers used by every scene file (scenes/*.js). Everything is
  SVG markup built from code, in a 1600 x 900 drawing.

  A scene is registered with LIFLE_KIT.add(stageId, {
    id, name, sound,            // sound = an ambience name from audio.js
    focus,                      // x (0-1600) to centre on for tall phone screens
    layers: [{ svg, depth, blur }],  // back to front. depth = parallax amount, blur = depth of field
    css,                        // optional animations for this scene
    tick(root),                 // optional, called every ~2.5s while the scene is on screen
  })
  Text "{NAME}" inside a scene is replaced with the player's name.
*/
(function () {
  'use strict';
  const K = {};
  window.LIFLE_SCENES = { kid: [], teen: [], young: [], older: [], elder: [], birth: [] };
  K.add = (stage, scene) => window.LIFLE_SCENES[stage].push(scene);

  // Repeatable randomness so decorations look the same every time.
  K.rng = function (seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  K.times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

  // Lighten (f > 1) or darken (f < 1) a #rrggbb colour.
  K.shade = function (hex, f) {
    if (hex.length === 4) hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };

  // Gradients and filters scenes can reuse. Call once per scene's first layer.
  K.svg = (body, defs = '') =>
    `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
  K.lin = (id, stops, x2 = 0, y2 = 1) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
  K.rad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) =>
    `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
  // Fine paper/film grain so flat colours look less flat.
  K.grain = (id, opacity = 0.06) =>
    `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${opacity} 0"/></filter>`;
  K.grainRect = (id) => `<rect width="1600" height="900" filter="url(#${id})" pointer-events="none"/>`;
  // Soft vignette to focus the eye on the middle.
  K.vignette = (id, color = '#000', strength = 0.45) =>
    `${K.rad(id, [[0.55, color, 0], [1, color, strength]], 0.5, 0.48, 0.75)}`;

  /* ---------- Nature ---------- */
  K.cloud = (x, y, s = 1, op = 1, cls = '') => `<g class="${cls}" opacity="${op}" transform="translate(${x} ${y}) scale(${s})">
    <ellipse cx="0" cy="18" rx="120" ry="26" fill="#c9d8ea"/>
    <circle cx="-62" cy="0" r="40" fill="#e9f1fa"/><circle cx="-8" cy="-22" r="56" fill="#f6fafe"/><circle cx="52" cy="-4" r="44" fill="#eef4fb"/>
    <circle cx="92" cy="12" r="28" fill="#e3ecf7"/><circle cx="-100" cy="14" r="24" fill="#e3ecf7"/>
    <ellipse cx="-14" cy="-36" rx="30" ry="14" fill="#fff"/></g>`;

  K.tree = (x, y, s = 1, pal = ['#2f6b34', '#3f8a3f', '#5aa84b', '#86c766'], seed = 1) => {
    const r = K.rng(seed);
    let leaves = '';
    for (let layer = 0; layer < 4; layer++) {
      const n = 7 - layer;
      // The two lighter, outer leaf layers rustle on their own on top of the sway.
      if (layer >= 2) leaves += `<g class="k-rustle" style="animation-delay:-${(r() * 3).toFixed(1)}s">`;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.6, d = (1 - layer * 0.22) * 58;
        leaves += `<circle cx="${(Math.cos(a) * d * 1.1).toFixed(1)}" cy="${(-150 + Math.sin(a) * d * 0.8 - layer * 10).toFixed(1)}" r="${(46 - layer * 6 + r() * 10).toFixed(1)}" fill="${pal[layer]}"/>`;
      }
      if (layer >= 2) leaves += '</g>';
    }
    // Wind: the branches and leaves sway from the top of the trunk, each tree on its own timing.
    const wind = `class="k-wind" style="animation-duration:${(5 + r() * 3).toFixed(1)}s;animation-delay:-${(r() * 8).toFixed(1)}s"`;
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="6" cy="2" rx="90" ry="14" fill="#000" opacity=".16"/>
      <path d="M-12 0 Q -8 -60 -16 -110 L 16 -110 Q 8 -60 12 0 Z" fill="#6b4529"/>
      <path d="M2 0 Q 4 -60 0 -110 L 16 -110 Q 8 -60 12 0 Z" fill="#553620"/>
      <g ${wind}><path d="M-4 -95 Q -30 -120 -40 -140 M 6 -100 Q 30 -125 34 -146" stroke="#5a3a22" stroke-width="7" fill="none" stroke-linecap="round"/>
      ${leaves}</g></g>`;
  };
  K.bush = (x, y, s = 1, pal = ['#2f6b34', '#41893f', '#62ad4f']) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="k-bush" style="animation-delay:-${((x * 0.37) % 5).toFixed(1)}s">
    <ellipse cx="0" cy="2" rx="70" ry="10" fill="#000" opacity=".15"/>
    <circle cx="-38" cy="-24" r="30" fill="${pal[0]}"/><circle cx="34" cy="-22" r="32" fill="${pal[0]}"/><circle cx="0" cy="-36" r="38" fill="${pal[1]}"/>
    <circle cx="-14" cy="-50" r="20" fill="${pal[2]}"/><circle cx="22" cy="-42" r="16" fill="${pal[2]}"/></g></g>`;
  // Lots of grass blades between y0 and y1.
  K.grass = (seed, n, x0, x1, y0, y1, cols = ['#3f8f3a', '#5aa84b', '#79c25e'], len = [10, 26]) => {
    const r = K.rng(seed);
    let p = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), sc = 0.5 + (y - y0) / Math.max(1, y1 - y0);
      const l = (len[0] + r() * (len[1] - len[0])) * sc, lean = (r() - 0.5) * 12 * sc;
      p += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q ${(lean / 2).toFixed(1)} ${(-l / 2).toFixed(1)} ${lean.toFixed(1)} ${(-l).toFixed(1)}" stroke="${cols[i % cols.length]}" stroke-width="${(2 * sc).toFixed(1)}" stroke-linecap="round" fill="none"/>`;
    }
    return p;
  };
  K.flower = (x, y, s = 1, petal = '#ff7eb6', center = '#ffd23f') => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 0 Q 3 -18 0 -34" stroke="#3f8a3f" stroke-width="3" fill="none"/><ellipse cx="6" cy="-14" rx="7" ry="3" fill="#4f9a45" transform="rotate(-30 6 -14)"/>
    ${K.times(6, (i) => `<ellipse cx="0" cy="-44" rx="5" ry="9" fill="${petal}" transform="rotate(${i * 60} 0 -36)"/>`)}
    <circle cx="0" cy="-36" r="5" fill="${center}"/></g>`;

  /* ---------- Buildings + things ---------- */
  K.window = (x, y, w, h, sky = ['#7cc4ff', '#d4eeff'], frame = '#f2ede4', id = 'win') => `<g>
    <defs>${K.lin(id, [[0, sky[0]], [1, sky[1]]])}</defs>
    <rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="4" fill="${frame}"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})"/>
    <rect x="${x + w / 2 - 4}" y="${y}" width="8" height="${h}" fill="${frame}"/><rect x="${x}" y="${y + h / 2 - 4}" width="${w}" height="8" fill="${frame}"/>
    <path d="M${x + 12} ${y + h - 12} l ${w * 0.3} ${-h * 0.6}" stroke="#fff" stroke-width="10" opacity=".18"/>
    <rect x="${x - 18}" y="${y + h + 8}" width="${w + 36}" height="12" rx="3" fill="${K.shade(frame, 0.85)}"/></g>`;
  K.frame = (x, y, w, h, inner, wood = '#8a5a34') => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wood}"/>
    <rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" fill="#f4efe6"/>${inner || ''}
    <rect x="${x}" y="${y + h}" width="${w}" height="6" fill="#000" opacity=".12"/></g>`;

  /* ---------- Shared shading for people ----------
     Soft gradients laid over flat colours so bodies look rounded and lit from the
     upper left, instead of flat cartoon cut-outs. They live in one hidden <svg>
     on the page; every scene refers to them by id (url(#k-form) and so on). */
  if (!document.getElementById('k-shading')) {
    document.body.insertAdjacentHTML('afterbegin', `<svg id="k-shading" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="k-form" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".32" stop-color="#fff" stop-opacity="0"/><stop offset=".58" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
      <linearGradient id="k-fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
      <radialGradient id="k-ball" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></radialGradient>
      <radialGradient id="k-contact"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".55" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs></svg>`);
  }
  // Lay a shading gradient over a shape: same shape again, filled with the gradient.
  const shadeOver = (tag, attrs, grad) => `<${tag} ${attrs} fill="url(#${grad})" pointer-events="none"/>`;

  /* ---------- People ----------
     A cartoon person, feet at (x, y), `h` pixels tall.
     o.age: 'kid' | 'teen' | 'adult' | 'elder'   o.view: 'front' | 'back'   o.sit: true for sitting   o.walk: 'walk' | 'run'
     colours: skin, hair, top, bottom, shoes. o.hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly' | 'pony' | 'cap'
     o.glasses, o.hat (party hat colour), o.smile (default true), o.armsUp, o.cls (CSS class), o.flip */
  K.person = function (o) {
    const age = o.age || 'adult', back = o.view === 'back';
    const P = {
      kid: { hr: 14, hy: -48, sy: -72, sw: 11, hipw: 10 },
      teen: { hr: 10.5, hy: -47, sy: -78, sw: 12.5, hipw: 10.5 },
      adult: { hr: 10.5, hy: -46, sy: -79, sw: 14, hipw: 12 },
      elder: { hr: 10.5, hy: -45, sy: -77, sw: 13.5, hipw: 12.5 }
    }[age];
    const skin = o.skin || '#f1c7a5', skinD = K.shade(skin, 0.82), hair = o.hair || '#4a2f1d';
    const top = o.top || '#4a7bd1', topD = K.shade(top, 0.75), bottom = o.bottom || '#33405e', bottomD = K.shade(bottom, 0.75);
    const shoes = o.shoes || '#2b2b2b';
    const headY = P.sy - P.hr - 4, legTop = P.hy;
    // A thin, soft darker edge on every shape keeps people crisp at any size without a cartoon outline.
    const ol = (c) => ` stroke="${K.shade(c, 0.7)}" stroke-width=".7" stroke-opacity=".75" stroke-linejoin="round"`;
    const sit = !!o.sit;
    // Every person moves on their own timing: this number picks their rhythms.
    const pseed = Math.abs(o.x * 1.37 + o.y * 2.11 + (o.h || 0));
    const per = (min, spread, mul = 1) => (min + ((pseed * mul) % (spread * 10)) / 10).toFixed(1); // a duration in [min, min+spread)
    // o.walk: 'walk' or 'run' gives a stride cycle (legs, arm swing, body bob). Not for sitting people.
    const gait = !sit && (o.walk === 'run' || o.walk === 'walk') ? o.walk : null;
    const gaitLen = gait === 'run' ? Number(per(0.46, 0.12, 1.7)) : Number(per(0.95, 0.2, 1.7)); // seconds per full stride
    let g = '';
    // shadow
    g += `<ellipse cx="0" cy="0" rx="${P.sw + 12}" ry="5" fill="url(#k-contact)"/>`;
    // long hair hangs behind the shoulders, so draw it before the body
    if (!back && o.hairStyle === 'long') {
      const lx = (age === 'elder' ? 4.8 : 0) + (sit ? 0 : 0), ly = P.sy - P.hr - 4 + (sit ? 16 : 0);
      g += `<path d="M${lx - P.hr - 1} ${ly - 2} Q ${lx - P.hr - 5} ${ly + P.hr * 2} ${lx - P.hr + 1} ${ly + P.hr * 2.3} L ${lx + P.hr - 1} ${ly + P.hr * 2.3} Q ${lx + P.hr + 5} ${ly + P.hr * 2} ${lx + P.hr + 1} ${ly - 2} Z" fill="${K.shade(hair, 0.8)}"/>`;
    }
    // legs
    if (sit) {
      // knees towards you: short shins, a wide lap
      g += `<rect x="${-P.hipw - 2}" y="${legTop + 16}" width="${P.hipw * 2 + 4}" height="14" rx="6" fill="${bottom}"/>`;
      g += `<rect x="${-P.hipw}" y="${legTop + 26}" width="${P.hipw - 1}" height="${-legTop - 30}" rx="4" fill="${bottomD}"/><rect x="1" y="${legTop + 26}" width="${P.hipw - 1}" height="${-legTop - 30}" rx="4" fill="${bottom}"/>`;
      g += '<g transform="translate(0 16)">';
    } else {
      // Each leg (with its shoe) is its own group pivoting at the hip, so walkers can stride.
      const legCls = (k) => (gait ? `class="k-leg${k ? ' k-leg-b' : ''}" style="transform-origin:${k ? P.hipw / 2 : -P.hipw / 2}px ${legTop}px;animation-duration:${gaitLen}s;animation-name:${gait === 'run' ? 'krunleg' : 'kwalkleg'};animation-delay:-${k ? (gaitLen / 2).toFixed(2) : 0}s"` : '');
      const legShade = (x) => shadeOver('rect', `x="${x}" y="${legTop}" width="${P.hipw - 1}" height="${-legTop - 4}" rx="4"`, 'k-form');
      g += `<g ${legCls(0)}><rect x="${-P.hipw}" y="${legTop}" width="${P.hipw - 1}" height="${-legTop - 4}" rx="4" fill="${bottom}"${ol(bottom)}/>${legShade(-P.hipw)}<ellipse cx="${-P.hipw / 2 - 1}" cy="-3" rx="${P.hipw / 2 + 2.5}" ry="3.6" fill="${shoes}"/></g>`;
      g += `<g ${legCls(1)}><rect x="1" y="${legTop}" width="${P.hipw - 1}" height="${-legTop - 4}" rx="4" fill="${bottomD}"${ol(bottom)}/>${legShade(1)}<ellipse cx="${P.hipw / 2 + 1}" cy="-3" rx="${P.hipw / 2 + 2.5}" ry="3.6" fill="${K.shade(shoes, 0.8)}"/></g>`;
    }
    if (sit) g += `<ellipse cx="${-P.hipw / 2 - 1}" cy="-3" rx="${P.hipw / 2 + 2.5}" ry="3.6" fill="${shoes}"/><ellipse cx="${P.hipw / 2 + 1}" cy="-3" rx="${P.hipw / 2 + 2.5}" ry="3.6" fill="${K.shade(shoes, 0.8)}"/>`;
    // torso (elders lean a little)
    const lean = age === 'elder' ? 3 : 0;
    g += `<path d="M${-P.sw + lean} ${P.sy} Q ${lean} ${P.sy - 4} ${P.sw + lean} ${P.sy} L ${P.hipw + 1} ${legTop + 3} Q 0 ${legTop + 6} ${-P.hipw - 1} ${legTop + 3} Z" fill="${top}"${ol(top)}/>`;
    g += `<path d="M${lean + 3} ${P.sy - 1} Q ${P.sw * 0.6 + lean} ${P.sy - 1} ${P.sw + lean} ${P.sy} L ${P.hipw + 1} ${legTop + 3} Q ${P.hipw / 2} ${legTop + 5} 3 ${legTop + 5} Z" fill="${topD}" opacity=".3"/>`;
    const torsoD = `d="M${-P.sw + lean} ${P.sy} Q ${lean} ${P.sy - 4} ${P.sw + lean} ${P.sy} L ${P.hipw + 1} ${legTop + 3} Q 0 ${legTop + 6} ${-P.hipw - 1} ${legTop + 3} Z"`;
    g += shadeOver('path', torsoD, 'k-form') + shadeOver('path', torsoD, 'k-fall');
    if (!back) g += `<path d="M${lean - 4.5} ${P.sy - 1.5} Q ${lean} ${P.sy + 4} ${lean + 4.5} ${P.sy - 1.5}" fill="none" stroke="${K.shade(top, 0.6)}" stroke-width="1.1" stroke-linecap="round"/>`;
    g += `<path d="M${-P.hipw} ${legTop + 1} Q 0 ${legTop + 4} ${P.hipw} ${legTop + 1}" fill="none" stroke="${K.shade(top, 0.7)}" stroke-width=".8" opacity=".8"/>`;
    // arms
    const armLen = P.hy - P.sy + (age === 'kid' ? 2 : 0);
    if (o.armsUp) {
      g += `<rect x="${-P.sw - 6 + lean}" y="${P.sy - armLen + 4}" width="7" height="${armLen}" rx="3.5" fill="${top}" transform="rotate(-14 ${-P.sw + lean} ${P.sy})"/><circle cx="${-P.sw - 8 + lean}" cy="${P.sy - armLen + 2}" r="4" fill="${skin}"/>`;
      g += `<rect x="${P.sw - 1 + lean}" y="${P.sy - armLen + 4}" width="7" height="${armLen}" rx="3.5" fill="${topD}" transform="rotate(14 ${P.sw + lean} ${P.sy})"/><circle cx="${P.sw + 8 + lean}" cy="${P.sy - armLen + 2}" r="4" fill="${skin}"/>`;
    } else {
      // Resting arms drift a little from the shoulder, each on its own beat.
      const armDur = per(4.2, 3, 1.3);
      // Walkers swing their arms instead, each arm opposite to the leg on its side.
      const swing = (k) => `animation-name:${gait === 'run' ? 'krunarm' : 'kwalkarm'};animation-duration:${gaitLen}s;animation-timing-function:cubic-bezier(.37,0,.63,1);animation-direction:normal;animation-delay:-${k ? 0 : (gaitLen / 2).toFixed(2)}s`;
      g += `<g class="k-arm" style="transform-origin:${-P.sw - 1.5 + lean}px ${P.sy + 2}px;${gait ? swing(0) : `animation-duration:${armDur}s;animation-delay:-${per(0, 4, 2.1)}s`}">`;
      g += `<rect x="${-P.sw - 5 + lean}" y="${P.sy + 1}" width="7" height="${armLen}" rx="3.5" fill="${top}"${ol(top)}/>${shadeOver('rect', `x="${-P.sw - 5 + lean}" y="${P.sy + 1}" width="7" height="${armLen}" rx="3.5"`, 'k-form')}<circle cx="${-P.sw - 1.5 + lean}" cy="${P.sy + armLen + 1}" r="4" fill="${skin}"/></g>`;
      // The right arm's cycle is longer and plays forwards only: it includes one small fidget (see karm-r).
      g += `<g class="k-arm k-arm-r" style="transform-origin:${P.sw + 1.5 + lean}px ${P.sy + 2}px;${gait ? swing(1) : `animation-duration:${(armDur * 2.6).toFixed(1)}s;animation-direction:normal;animation-delay:-${per(0, 9, 3.7)}s`}">`;
      g += `<rect x="${P.sw - 2 + lean}" y="${P.sy + 1}" width="7" height="${armLen}" rx="3.5" fill="${topD}"${ol(top)}/>${shadeOver('rect', `x="${P.sw - 2 + lean}" y="${P.sy + 1}" width="7" height="${armLen}" rx="3.5"`, 'k-form')}<circle cx="${P.sw + 1.5 + lean}" cy="${P.sy + armLen + 1}" r="4" fill="${skinD}"/></g>`;
    }
    // neck + head
    const hx = lean * 1.6;
    g += `<rect x="${hx - 3.5}" y="${headY + P.hr - 3}" width="7" height="${P.sy - headY - P.hr + 5}" fill="${skinD}"/>`;
    // The head (ears, hair, face, hat) tilts and nods slowly, pivoting at the neck.
    g += `<g class="k-head" style="transform-origin:${hx}px ${headY + P.hr}px;animation-duration:${per(5.5, 4, 1.9)}s;animation-delay:-${per(0, 8, 2.9)}s">`;
    g += `<circle cx="${hx - P.hr}" cy="${headY + 1}" r="${P.hr * 0.28}" fill="${skinD}"/><circle cx="${hx + P.hr}" cy="${headY + 1}" r="${P.hr * 0.28}" fill="${skinD}"/>`;
    g += `<ellipse cx="${hx}" cy="${headY}" rx="${P.hr}" ry="${P.hr * 1.08}" fill="${skin}"${ol(skin)}/>`;
    g += `<path d="M${hx + P.hr * 0.2} ${headY - P.hr} A ${P.hr} ${P.hr * 1.08} 0 0 1 ${hx + P.hr * 0.2} ${headY + P.hr * 1.08} A ${P.hr * 0.7} ${P.hr} 0 0 0 ${hx + P.hr * 0.2} ${headY - P.hr}" fill="${skinD}" opacity=".15"/>`;
    g += shadeOver('ellipse', `cx="${hx}" cy="${headY}" rx="${P.hr}" ry="${P.hr * 1.08}"`, 'k-ball');
    // hair
    const hs = o.hairStyle || 'short', hr = P.hr;
    const hairTop = `M${hx - hr - 0.5} ${headY + 1} Q ${hx - hr - 1} ${headY - hr * 1.25} ${hx} ${headY - hr * 1.2} Q ${hx + hr + 1} ${headY - hr * 1.25} ${hx + hr + 0.5} ${headY + 1}`;
    if (back) {
      if (hs !== 'bald') g += `<ellipse cx="${hx}" cy="${headY - 1}" rx="${hr + 0.8}" ry="${hr * 1.1}" fill="${hair}"/>`;
      else g += `<path d="M${hx - hr} ${headY + 2} Q ${hx} ${headY + hr * 0.6} ${hx + hr} ${headY + 2}" fill="${hair}"/>`;
      if (hs === 'long' || hs === 'pony') g += `<path d="M${hx - hr} ${headY} Q ${hx} ${headY + hr * 3.2} ${hx + hr} ${headY} Z" fill="${hair}"/>`;
      if (hs === 'bun') g += `<circle cx="${hx}" cy="${headY - hr * 0.9}" r="${hr * 0.5}" fill="${K.shade(hair, 0.85)}"/>`;
    } else {
      if (hs === 'bald') g += `<path d="M${hx - hr - 0.5} ${headY + 2} Q ${hx - hr - 1} ${headY - hr * 0.4} ${hx - hr * 0.5} ${headY - hr * 0.5} L ${hx - hr * 0.6} ${headY + 1} Z M${hx + hr + 0.5} ${headY + 2} Q ${hx + hr + 1} ${headY - hr * 0.4} ${hx + hr * 0.5} ${headY - hr * 0.5} L ${hx + hr * 0.6} ${headY + 1} Z" fill="${hair}"/>`;
      else if (hs === 'curly') g += K.times(9, (i) => `<circle cx="${(hx - hr + (i % 5) * hr * 0.5).toFixed(1)}" cy="${(headY - hr * (i < 5 ? 0.75 : 1.05)).toFixed(1)}" r="${(hr * 0.42).toFixed(1)}" fill="${hair}"/>`);
      else if (hs === 'cap') g += `<path d="${hairTop} Z" fill="${o.capColor || '#d63a3a'}"/><path d="M${hx - 2} ${headY - hr * 0.35} q ${hr * 1.4} -2 ${hr * 1.9} ${hr * 0.25} l ${-hr * 1.9} 0 Z" fill="${K.shade(o.capColor || '#d63a3a', 0.75)}"/>`;
      else g += `<path d="${hairTop} Q ${hx + hr * 0.4} ${headY - hr * 0.55} ${hx - hr * 0.2} ${headY - hr * 0.45} Q ${hx - hr * 0.7} ${headY - hr * 0.2} ${hx - hr - 0.5} ${headY + 1} Z" fill="${hair}"${ol(hair)}/>`;
      if (hs !== 'bald' && hs !== 'cap') g += `<path d="M${hx - hr * 0.55} ${headY - hr * 0.95} Q ${hx} ${headY - hr * 1.18} ${hx + hr * 0.45} ${headY - hr * 0.98}" fill="none" stroke="${K.shade(hair, 1.45)}" stroke-width="${hr * 0.12}" stroke-linecap="round" opacity=".55"/>`;
      if (hs === 'pony') g += `<ellipse cx="${hx + hr + 2}" cy="${headY + hr * 0.6}" rx="${hr * 0.35}" ry="${hr * 0.9}" fill="${hair}"/>`;
      if (hs === 'bun') g += `<circle cx="${hx}" cy="${headY - hr * 1.15}" r="${hr * 0.45}" fill="${hair}"/>`;
      // face
      const ey = headY + hr * 0.05, ex = hr * 0.38;
      // Eyes blink now and then, each person on their own rhythm.
      // Each person gets their own blink rhythm (3.6-6.4s), and about a third of
      // people sometimes double-blink. Their eyes also glance left or right now and then.
      const seed = Math.abs(o.x * 7.31 + o.y * 3.7);
      const blinkCls = Math.floor(seed) % 3 === 0 ? 'k-blink k-blink2' : 'k-blink';
      const blinkLen = (3.6 + (seed % 28) / 10).toFixed(1), lookDir = Math.floor(seed / 3) % 2 ? 1 : -1;
      g += `<g class="${blinkCls}" style="transform-origin:${hx}px ${ey}px;animation-duration:${blinkLen}s;animation-delay:-${((seed % 47) / 10).toFixed(1)}s">`;
      g += `<g class="k-look" style="--lk:${(lookDir * hr * 0.07).toFixed(2)}px;animation-delay:-${((seed * 1.7) % 9).toFixed(1)}s">`;
      g += `<ellipse cx="${hx - ex}" cy="${ey}" rx="${hr * 0.12}" ry="${hr * 0.16}" fill="#2a1a12"/><ellipse cx="${hx + ex}" cy="${ey}" rx="${hr * 0.12}" ry="${hr * 0.16}" fill="#2a1a12"/>`;
      g += `<circle cx="${hx - ex + hr * 0.04}" cy="${ey - hr * 0.06}" r="${hr * 0.045}" fill="#fff"/><circle cx="${hx + ex + hr * 0.04}" cy="${ey - hr * 0.06}" r="${hr * 0.045}" fill="#fff"/></g></g>`;
      g += `<path d="M${hx - ex - hr * 0.15} ${ey - hr * 0.32} l ${hr * 0.3} -${hr * 0.05} M${hx + ex - hr * 0.15} ${ey - hr * 0.37} l ${hr * 0.3} ${hr * 0.05}" stroke="${K.shade(hair, 0.8)}" stroke-width="${hr * 0.09}" stroke-linecap="round"/>`;
      g += `<path d="M${hx} ${ey + hr * 0.12} q ${hr * 0.08} ${hr * 0.18} ${-hr * 0.05} ${hr * 0.22}" stroke="${skinD}" stroke-width="${hr * 0.08}" fill="none" stroke-linecap="round"/>`;
      if (o.smile !== false) g += `<path d="M${hx - hr * 0.3} ${ey + hr * 0.48} q ${hr * 0.3} ${hr * 0.25} ${hr * 0.6} 0" stroke="#8a3b2e" stroke-width="${hr * 0.1}" fill="none" stroke-linecap="round"/>`;
      else g += `<path d="M${hx - hr * 0.22} ${ey + hr * 0.55} h ${hr * 0.44}" stroke="#8a3b2e" stroke-width="${hr * 0.09}" stroke-linecap="round"/>`;
      if (age === 'kid') g += `<circle cx="${hx - hr * 0.55}" cy="${ey + hr * 0.35}" r="${hr * 0.15}" fill="#ff8f8f" opacity=".25"/><circle cx="${hx + hr * 0.55}" cy="${ey + hr * 0.35}" r="${hr * 0.15}" fill="#ff8f8f" opacity=".25"/>`;
      if (age === 'elder') g += `<path d="M${hx - hr * 0.62} ${ey + hr * 0.02} l -${hr * 0.12} ${hr * 0.06} M${hx + hr * 0.62} ${ey + hr * 0.02} l ${hr * 0.12} ${hr * 0.06}" stroke="${skinD}" stroke-width="${hr * 0.06}"/>`;
      if (o.glasses) g += `<g fill="none" stroke="#3a2a20" stroke-width="${hr * 0.07}"><circle cx="${hx - ex}" cy="${ey}" r="${hr * 0.27}"/><circle cx="${hx + ex}" cy="${ey}" r="${hr * 0.27}"/><path d="M${hx - ex + hr * 0.27} ${ey} h ${2 * ex - hr * 0.54}"/></g>`;
    }
    if (o.hat) g += `<path d="M${hx - hr * 0.6} ${headY - hr * 0.8} L ${hx + hr * 0.1} ${headY - hr * 2.6} L ${hx + hr * 0.7} ${headY - hr * 0.75} Z" fill="${o.hat}"/><circle cx="${hx + hr * 0.1}" cy="${headY - hr * 2.6}" r="${hr * 0.22}" fill="#fff"/><path d="M${hx - hr * 0.35} ${headY - hr * 1.4} l ${hr * 0.85} ${-hr * 0.15}" stroke="#fff" stroke-width="${hr * 0.15}" opacity=".7"/>`;
    g += '</g>'; // end of head
    if (sit) g += '</g>';
    const s = o.h / 100;
    // Animated people get an outer group, so a CSS animation never replaces their position.
    // Everyone breathes: a tiny rise and fall from the feet up.
    // Each person breathes at their own pace (3.4-4.8s per breath).
    const bseed = Math.abs(o.x * 3.17 + o.y);
    const br = `style="animation-duration:${(3.4 + (bseed % 15) / 10).toFixed(1)}s;animation-delay:-${((bseed % 31) / 10).toFixed(1)}s"`;
    // Standing people shift their weight from foot to foot; sitting people barely move.
    // Walkers instead bob up and down twice per stride (once per footstep).
    const sway = gait
      ? `class="k-bob" style="animation-name:${gait === 'run' ? 'krunbob' : 'kwalkbob'};animation-duration:${(gaitLen / 2).toFixed(2)}s"`
      : `class="k-sway${sit ? ' k-sway-sit' : ''}" style="animation-duration:${per(6.5, 4, 1.1)}s;animation-delay:-${per(0, 9, 3.3)}s"`;
    // Walkers and runners also sway at the hips, once per stride.
    const inner = gait ? `<g class="k-hips" style="animation-name:${gait === 'run' ? 'krunsway' : 'kwalksway'};animation-duration:${gaitLen}s">${g}</g>` : g;
    const body = `<g transform="translate(${o.x} ${o.y}) scale(${o.flip ? -s : s} ${s})"><g ${sway}><g class="k-breathe" ${br}>${inner}</g></g></g>`;
    return o.cls ? `<g class="${o.cls}">${body}</g>` : body;
  };

  window.LIFLE_KIT = K;
})();
