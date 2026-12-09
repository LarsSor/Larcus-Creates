/*
  LIFLE SCENES
  ------------
  The four first-person backgrounds, drawn as SVG (no image files).
  Each is 1600 x 900 and fills the screen ("slice"), so the important
  things sit in the middle where phones can still see them.
  Small animations live in style.css (classes starting with k-, t-, a-, e-),
  and the bingo caller is a tiny script at the bottom.
*/
(function () {
  'use strict';
  const SVG = (id, body) =>
    `<svg class="scene-svg" id="svg-${id}" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;

  /* ---------------- KID: a playground, seen from small-person height ---------------- */
  const kid = SVG('kid', `
    <defs>
      <linearGradient id="k-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fa9ff"/><stop offset="1" stop-color="#c8ecff"/></linearGradient>
      <linearGradient id="k-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd65a"/><stop offset="1" stop-color="#46a83a"/></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#k-sky)"/>
    <g class="k-sun"><circle cx="1380" cy="140" r="70" fill="#ffe14d"/>
      <g class="k-rays" stroke="#ffe14d" stroke-width="10" stroke-linecap="round">
        <line x1="1380" y1="40" x2="1380" y2="10"/><line x1="1380" y1="240" x2="1380" y2="270"/>
        <line x1="1280" y1="140" x2="1250" y2="140"/><line x1="1480" y1="140" x2="1510" y2="140"/>
        <line x1="1310" y1="70" x2="1288" y2="48"/><line x1="1450" y1="210" x2="1472" y2="232"/>
        <line x1="1450" y1="70" x2="1472" y2="48"/><line x1="1310" y1="210" x2="1288" y2="232"/></g></g>
    <g class="k-cloud c1" fill="#fff"><circle cx="260" cy="150" r="46"/><circle cx="320" cy="130" r="60"/><circle cx="385" cy="155" r="44"/><rect x="230" y="150" width="190" height="46" rx="23"/></g>
    <g class="k-cloud c2" fill="#fff" opacity=".9"><circle cx="860" cy="110" r="36"/><circle cx="910" cy="95" r="48"/><circle cx="962" cy="115" r="34"/><rect x="835" y="110" width="150" height="36" rx="18"/></g>
    <path d="M0 610 Q 250 520 520 590 T 1050 580 T 1600 590 V 900 H0Z" fill="#9be07a"/>
    <g fill="#3f8f3a"><circle cx="120" cy="560" r="48"/><circle cx="185" cy="575" r="38"/><circle cx="1480" cy="555" r="52"/><circle cx="1540" cy="575" r="36"/></g>
    <g fill="#7a5134"><rect x="115" y="590" width="12" height="40"/><rect x="1475" y="590" width="12" height="40"/></g>
    <path d="M0 645 Q 800 610 1600 645 V900 H0Z" fill="url(#k-grass)"/>
    <g fill="#fff"><circle cx="210" cy="720" r="6"/><circle cx="1400" cy="760" r="6"/><circle cx="1290" cy="690" r="5"/><circle cx="330" cy="830" r="6"/></g>
    <g fill="#ffd23f"><circle cx="210" cy="720" r="2.5"/><circle cx="1400" cy="760" r="2.5"/><circle cx="1290" cy="690" r="2"/><circle cx="330" cy="830" r="2.5"/></g>
    <!-- slide -->
    <g>
      <line x1="330" y1="660" x2="360" y2="330" stroke="#2f6fd6" stroke-width="14" stroke-linecap="round"/>
      <line x1="420" y1="660" x2="440" y2="330" stroke="#2f6fd6" stroke-width="14" stroke-linecap="round"/>
      <g stroke="#2f6fd6" stroke-width="8"><line x1="337" y1="590" x2="424" y2="590"/><line x1="343" y1="520" x2="430" y2="520"/><line x1="349" y1="450" x2="434" y2="450"/><line x1="355" y1="385" x2="437" y2="385"/></g>
      <rect x="345" y="318" width="140" height="18" rx="6" fill="#ffc531"/>
      <path d="M335 320 L 415 245 L 495 320 Z" fill="#ff7a3d"/>
      <path d="M470 335 C 560 380 560 590 760 640" fill="none" stroke="#c8322f" stroke-width="58" stroke-linecap="round"/>
      <path d="M470 335 C 560 380 560 590 760 640" fill="none" stroke="#ff5a4e" stroke-width="40" stroke-linecap="round"/>
      <path d="M478 340 C 560 390 556 585 752 630" fill="none" stroke="#ff9a8a" stroke-width="8" stroke-linecap="round" opacity=".8"/>
    </g>
    <!-- swing set -->
    <g stroke="#2f6fd6" stroke-width="16" stroke-linecap="round">
      <line x1="890" y1="670" x2="960" y2="280"/><line x1="1030" y1="670" x2="960" y2="280"/>
      <line x1="1240" y1="670" x2="1310" y2="280"/><line x1="1380" y1="670" x2="1310" y2="280"/>
      <line x1="950" y1="280" x2="1320" y2="280"/>
    </g>
    <g class="k-swing s1" style="transform-origin:1075px 285px">
      <line x1="1050" y1="285" x2="1050" y2="530" stroke="#777" stroke-width="5"/><line x1="1100" y1="285" x2="1100" y2="530" stroke="#777" stroke-width="5"/>
      <rect x="1038" y="525" width="74" height="15" rx="5" fill="#ffb627"/>
      <rect x="1058" y="452" width="34" height="74" rx="12" fill="#ff5fa2"/>
      <circle cx="1075" cy="432" r="22" fill="#f1c27d"/><path d="M1053 428 Q 1075 395 1097 428 Z" fill="#6b3b1d"/>
      <rect x="1060" y="535" width="12" height="62" rx="5" fill="#3d5a99"/><rect x="1080" y="535" width="12" height="62" rx="5" fill="#3d5a99"/>
    </g>
    <g class="k-swing s2" style="transform-origin:1225px 285px">
      <line x1="1200" y1="285" x2="1200" y2="540" stroke="#777" stroke-width="5"/><line x1="1250" y1="285" x2="1250" y2="540" stroke="#777" stroke-width="5"/>
      <rect x="1188" y="535" width="74" height="15" rx="5" fill="#ffb627"/>
    </g>
    <!-- bouncing ball -->
    <g class="k-ball"><circle cx="1470" cy="700" r="34" fill="#ff4d4d"/><path d="M1436 700 Q 1470 680 1504 700" stroke="#fff" stroke-width="7" fill="none"/></g>
    <!-- butterfly -->
    <g class="k-fly"><g class="k-wings"><ellipse cx="690" cy="420" rx="13" ry="9" fill="#ff9de2"/><ellipse cx="712" cy="420" rx="13" ry="9" fill="#ffb8f0"/></g><rect x="699" y="412" width="4" height="16" rx="2" fill="#4a2a5a"/></g>
    <!-- sandbox in front of you -->
    <polygon points="470,735 1130,735 1240,900 360,900" fill="#b87a3f"/>
    <polygon points="500,752 1100,752 1195,900 405,900" fill="#f3d58a"/>
    <g fill="#e8c46f"><ellipse cx="640" cy="820" rx="60" ry="10"/><ellipse cx="980" cy="860" rx="80" ry="12"/></g>
    <g><polygon points="660,790 720,790 712,850 668,850" fill="#ff4d4d"/><path d="M662 790 Q 690 755 718 790" stroke="#c93030" stroke-width="5" fill="none"/></g>
    <g><rect x="770" y="800" width="12" height="70" rx="5" fill="#ffd23f" transform="rotate(-25 776 835)"/><path d="M790 860 l 30 -5 l 5 30 l -30 8 z" fill="#3fa0ff"/></g>
    <g fill="#e2b85e"><rect x="900" y="775" width="110" height="60"/><rect x="895" y="760" width="20" height="20"/><rect x="945" y="760" width="20" height="20"/><rect x="995" y="760" width="20" height="20"/><polygon points="940,745 970,745 955,715" fill="#ff7a3d"/></g>
  `);

  /* ---------------- TEEN: a skatepark in late afternoon ---------------- */
  const teen = SVG('teen', `
    <defs>
      <linearGradient id="t-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3a8c"/><stop offset=".55" stop-color="#ff7e5f"/><stop offset="1" stop-color="#ffc56b"/></linearGradient>
      <linearGradient id="t-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5a596"/><stop offset="1" stop-color="#8d7f73"/></linearGradient>
      <linearGradient id="t-warm" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".35"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#t-sky)"/>
    <circle cx="1180" cy="430" r="120" fill="#ffe08a" opacity=".95"/>
    <g fill="#3b2856" opacity=".75"><rect x="40" y="300" width="90" height="140"/><rect x="140" y="250" width="70" height="190"/><rect x="230" y="320" width="120" height="120"/><rect x="1330" y="270" width="80" height="170"/><rect x="1420" y="330" width="140" height="110"/><rect x="960" y="340" width="60" height="100"/></g>
    <g class="t-birds" fill="none" stroke="#2b1a3a" stroke-width="4" stroke-linecap="round"><path d="M600 170 q 14 -12 28 0 q 14 -12 28 0"/><path d="M680 205 q 10 -9 20 0 q 10 -9 20 0"/></g>
    <!-- graffiti wall -->
    <rect x="0" y="420" width="1600" height="200" fill="#8f8e98"/>
    <rect x="0" y="410" width="1600" height="16" fill="#6e6d78"/>
    <g stroke="#7c7b86" stroke-width="3"><line x1="400" y1="426" x2="400" y2="620"/><line x1="800" y1="426" x2="800" y2="620"/><line x1="1200" y1="426" x2="1200" y2="620"/></g>
    <g font-family="Impact, 'Arial Black', sans-serif" paint-order="stroke" stroke="#22152e" stroke-width="10" stroke-linejoin="round">
      <text x="120" y="575" font-size="130" fill="#ff4fa3" transform="rotate(-5 120 575)">RAD</text>
      <text x="1240" y="570" font-size="110" fill="#3ee0d0" transform="rotate(4 1240 570)">SK8</text>
      <text x="560" y="520" font-size="60" fill="#ffd23f" transform="rotate(-3 560 520)">NO SCHOOL</text>
    </g>
    <g fill="#ff4fa3" opacity=".8"><rect x="150" y="585" width="6" height="28" rx="3"/><rect x="235" y="580" width="6" height="36" rx="3"/></g>
    <g fill="none" stroke="#a46bff" stroke-width="8" stroke-linecap="round"><path d="M880 470 l 20 40 l 30 -60 l 20 50"/><circle cx="1050" cy="480" r="30"/><path d="M1038 474 v2 M1062 474 v2 M1036 492 q 14 12 28 0"/></g>
    <!-- ground + ramps -->
    <rect x="0" y="615" width="1600" height="285" fill="url(#t-ground)"/>
    <g stroke="#9c8d80" stroke-width="3"><line x1="800" y1="615" x2="200" y2="900"/><line x1="800" y1="615" x2="1400" y2="900"/><line x1="0" y1="720" x2="1600" y2="720"/><line x1="0" y1="820" x2="1600" y2="820"/></g>
    <path d="M0 400 L 70 400 Q 90 650 420 670 L 420 740 L 0 740 Z" fill="#9a9ca6"/>
    <path d="M70 400 Q 90 650 420 670" fill="none" stroke="#d7d9de" stroke-width="7"/>
    <path d="M1600 400 L 1530 400 Q 1510 650 1180 670 L 1180 740 L 1600 740 Z" fill="#9a9ca6"/>
    <path d="M1530 400 Q 1510 650 1180 670" fill="none" stroke="#d7d9de" stroke-width="7"/>
    <polygon points="620,600 980,600 1050,655 550,655" fill="#a6a9b2"/>
    <g stroke="#e0e2e7" stroke-width="7" stroke-linecap="round"><line x1="640" y1="575" x2="960" y2="575"/><line x1="660" y1="575" x2="660" y2="600"/><line x1="940" y1="575" x2="940" y2="600"/></g>
    <!-- a skater rolling past -->
    <g class="t-skater"><g class="t-bob">
      <rect x="-48" y="0" width="96" height="10" rx="5" fill="#2bd1a0"/><circle cx="-30" cy="14" r="6" fill="#eee"/><circle cx="30" cy="14" r="6" fill="#eee"/>
      <rect x="-22" y="-60" width="12" height="60" rx="5" fill="#1d2440"/><rect x="8" y="-60" width="12" height="60" rx="5" fill="#1d2440"/>
      <rect x="-28" y="-128" width="54" height="72" rx="14" fill="#ff6b3d"/>
      <rect x="-50" y="-120" width="30" height="12" rx="6" fill="#ff6b3d" transform="rotate(25 -35 -114)"/><rect x="20" y="-120" width="30" height="12" rx="6" fill="#ff6b3d" transform="rotate(-25 35 -114)"/>
      <circle cx="0" cy="-152" r="24" fill="#c68a5a"/><path d="M-26 -158 Q 0 -190 26 -158 L 40 -156 L 26 -150 Z" fill="#22152e"/>
    </g></g>
    <rect width="1600" height="900" fill="url(#t-warm)"/>
    <!-- your board, and your sneaker on it -->
    <g class="t-myboard">
      <path d="M630 960 L 630 735 Q 630 630 800 630 Q 970 630 970 735 L 970 960 Z" fill="#7b3fe4"/>
      <path d="M646 960 L 646 738 Q 646 646 800 646 Q 954 646 954 738 L 954 960 Z" fill="#26232b"/>
      <g fill="#3a3640"><circle cx="730" cy="690" r="7"/><circle cx="870" cy="690" r="7"/><circle cx="730" cy="735" r="7"/><circle cx="870" cy="735" r="7"/></g>
      <g transform="rotate(-14 800 830)">
        <path d="M800 700 C 860 700 880 760 878 830 C 876 900 860 960 800 960 C 740 960 724 900 722 830 C 720 760 740 700 800 700 Z" fill="#e8e8ea"/>
        <path d="M800 712 C 850 712 866 764 864 826 C 862 890 850 950 800 950 C 750 950 738 890 736 826 C 734 764 750 712 800 712 Z" fill="#fafafa"/>
        <path d="M748 860 C 770 840 830 840 852 860 L 856 950 L 744 950 Z" fill="#2bd1a0"/>
        <ellipse cx="800" cy="745" rx="36" ry="24" fill="#f0f0f2"/>
        <g stroke="#c4c4cc" stroke-width="6" stroke-linecap="round"><line x1="776" y1="790" x2="824" y2="790"/><line x1="774" y1="812" x2="826" y2="812"/><line x1="774" y1="834" x2="826" y2="834"/></g>
      </g>
    </g>
  `);

  /* ---------------- ADULT: your desk in a cubicle ---------------- */
  const adult = SVG('adult', `
    <defs>
      <pattern id="a-fabric" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#7d8b9c"/><circle cx="2" cy="2" r="1.2" fill="#73808f"/><circle cx="6" cy="6" r="1.2" fill="#87949f"/></pattern>
      <linearGradient id="a-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bdb09d"/><stop offset="1" stop-color="#9c907f"/></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="#cdd3da"/>
    <g fill="#eef3f8"><rect x="160" y="30" width="320" height="34" rx="4"/><rect x="640" y="30" width="320" height="34" rx="4" class="a-flicker"/><rect x="1120" y="30" width="320" height="34" rx="4"/></g>
    <g fill="#a3aebb"><rect x="0" y="230" width="160" height="80"/><rect x="1440" y="220" width="160" height="90"/></g>
    <!-- cubicle walls -->
    <rect x="150" y="170" width="1300" height="460" fill="url(#a-fabric)"/>
    <rect x="150" y="160" width="1300" height="16" fill="#5b6878"/>
    <polygon points="0,110 150,160 150,640 0,720" fill="#6c7a8b"/><polygon points="1600,110 1450,160 1450,640 1600,720" fill="#6c7a8b"/>
    <polygon points="0,100 150,152 150,168 0,118" fill="#4f5b6a"/><polygon points="1600,100 1450,152 1450,168 1600,118" fill="#4f5b6a"/>
    <!-- calendar + notes pinned on the wall -->
    <g transform="rotate(-2 290 300)"><rect x="220" y="220" width="150" height="170" fill="#f5f5f2"/><rect x="220" y="220" width="150" height="34" fill="#8e5a5a"/>
      <g fill="#c9c9c4"><rect x="232" y="268" width="20" height="16"/><rect x="260" y="268" width="20" height="16"/><rect x="288" y="268" width="20" height="16"/><rect x="316" y="268" width="20" height="16"/><rect x="232" y="292" width="20" height="16"/><rect x="260" y="292" width="20" height="16"/><rect x="288" y="292" width="20" height="16"/><rect x="316" y="292" width="20" height="16"/><rect x="232" y="316" width="20" height="16"/><rect x="260" y="316" width="20" height="16"/></g>
      <path d="M286 310 l 26 -16 M286 294 l 26 16" stroke="#c0392b" stroke-width="4"/></g>
    <g transform="rotate(5 1290 280)"><rect x="1230" y="220" width="120" height="110" fill="#b9e3a4"/><text x="1290" y="265" text-anchor="middle" font-family="'Segoe Print','Comic Sans MS',cursive" font-size="22" fill="#3c4a3a">MEETING</text><text x="1290" y="298" text-anchor="middle" font-family="'Segoe Print','Comic Sans MS',cursive" font-size="22" fill="#3c4a3a">2 PM</text></g>
    <!-- desk -->
    <polygon points="0,610 1600,610 1600,900 0,900" fill="url(#a-desk)"/>
    <rect x="0" y="604" width="1600" height="10" fill="#d3c7b4"/>
    <!-- monitor -->
    <rect x="770" y="560" width="60" height="60" fill="#2b2e33"/><ellipse cx="800" cy="622" rx="120" ry="16" fill="#2b2e33"/>
    <rect x="490" y="225" width="620" height="355" rx="14" fill="#1c1f24"/>
    <rect x="510" y="243" width="580" height="318" fill="#eef2f6"/>
    <rect x="510" y="243" width="580" height="30" fill="#4a6fa5"/>
    <g fill="#fff" opacity=".85"><rect x="524" y="252" width="60" height="12" rx="3"/><rect x="596" y="252" width="44" height="12" rx="3"/><rect x="652" y="252" width="52" height="12" rx="3"/></g>
    <g stroke="#cfd7e0" stroke-width="2"><line x1="510" y1="300" x2="1090" y2="300"/><line x1="510" y1="327" x2="1090" y2="327"/><line x1="510" y1="354" x2="1090" y2="354"/><line x1="510" y1="381" x2="1090" y2="381"/><line x1="510" y1="408" x2="1090" y2="408"/><line x1="510" y1="435" x2="1090" y2="435"/><line x1="510" y1="462" x2="1090" y2="462"/><line x1="510" y1="489" x2="1090" y2="489"/><line x1="510" y1="516" x2="1090" y2="516"/><line x1="640" y1="273" x2="640" y2="561"/><line x1="780" y1="273" x2="780" y2="561"/><line x1="920" y1="273" x2="920" y2="561"/></g>
    <g fill="#9aa8b7"><rect x="522" y="307" width="90" height="12" rx="3"/><rect x="652" y="307" width="60" height="12" rx="3"/><rect x="792" y="307" width="80" height="12" rx="3"/><rect x="522" y="334" width="70" height="12" rx="3"/><rect x="652" y="334" width="100" height="12" rx="3"/><rect x="932" y="334" width="60" height="12" rx="3"/><rect x="522" y="361" width="96" height="12" rx="3"/><rect x="792" y="361" width="50" height="12" rx="3"/><rect x="522" y="388" width="60" height="12" rx="3"/><rect x="652" y="388" width="84" height="12" rx="3"/><rect x="932" y="388" width="90" height="12" rx="3"/></g>
    <rect x="522" y="415" width="100" height="12" rx="3" fill="#5b6d80"/><rect x="652" y="415" width="70" height="12" rx="3" fill="#5b6d80"/>
    <rect x="726" y="412" width="3" height="18" fill="#1c1f24" class="a-cursor"/>
    <g class="a-notif"><rect x="880" y="490" width="196" height="58" rx="8" fill="#26303b"/><circle cx="906" cy="519" r="12" fill="#e06c5a"/><rect x="926" y="506" width="120" height="10" rx="3" fill="#fff"/><rect x="926" y="524" width="86" height="9" rx="3" fill="#9aa8b7"/></g>
    <!-- sticky notes on the monitor -->
    <g transform="rotate(-8 480 330)"><rect x="430" y="280" width="100" height="96" fill="#ffb3c7"/><text x="480" y="320" text-anchor="middle" font-family="'Segoe Print','Comic Sans MS',cursive" font-size="18" fill="#5a3340">CALL</text><text x="480" y="348" text-anchor="middle" font-family="'Segoe Print','Comic Sans MS',cursive" font-size="18" fill="#5a3340">BACK!</text></g>
    <g transform="rotate(6 1120 280)"><rect x="1070" y="232" width="100" height="96" fill="#ffe680"/><text x="1120" y="290" text-anchor="middle" font-family="'Segoe Print','Comic Sans MS',cursive" font-size="28" fill="#5a4a20">Q3!!</text></g>
    <!-- keyboard + mouse -->
    <polygon points="520,705 1080,705 1115,800 485,800" fill="#d9dbdf"/>
    <g fill="#f3f4f6">
      ${Array.from({ length: 4 }, (_, r) => Array.from({ length: 13 }, (_, c) =>
        `<rect x="${530 - r * 8 + c * (42 + r * 1.3)}" y="${714 + r * 21}" width="${34 + r}" height="15" rx="3"/>`).join('')).join('')}
    </g>
    <ellipse cx="1190" cy="770" rx="34" ry="48" fill="#e1e3e7"/><line x1="1190" y1="724" x2="1190" y2="756" stroke="#b9bcc2" stroke-width="3"/>
    <!-- coffee mug with steam -->
    <g><rect x="1260" y="600" width="96" height="110" rx="12" fill="#b9573f"/><path d="M1356 625 q 42 0 42 32 q 0 32 -42 32" fill="none" stroke="#b9573f" stroke-width="14"/><ellipse cx="1308" cy="603" rx="46" ry="10" fill="#4a2b1d"/><text x="1308" y="668" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="18" fill="#f4d7c8">MONDAY</text></g>
    <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"><path class="a-steam s1" d="M1292 585 q -14 -22 0 -44 q 14 -22 0 -44"/><path class="a-steam s2" d="M1322 585 q 14 -22 0 -44 q -14 -22 0 -44"/></g>
    <!-- plant + papers -->
    <g><polygon points="230,640 320,640 306,720 244,720" fill="#d9d2c4"/><g fill="#4f8a5b"><ellipse cx="255" cy="600" rx="18" ry="44" transform="rotate(-25 255 600)"/><ellipse cx="290" cy="590" rx="18" ry="50" transform="rotate(15 290 590)"/><ellipse cx="275" cy="610" rx="14" ry="36"/></g></g>
    <g><rect x="60" y="700" width="200" height="140" fill="#f4f4f1" transform="rotate(-6 160 770)"/><rect x="70" y="690" width="200" height="140" fill="#fbfbf8" transform="rotate(3 170 760)"/><g fill="#c9cbd0" transform="rotate(3 170 760)"><rect x="90" y="715" width="150" height="8"/><rect x="90" y="735" width="120" height="8"/><rect x="90" y="755" width="140" height="8"/></g></g>
  `);

  /* ---------------- ELDERLY: a seat in the bingo hall ---------------- */
  // The number board: B I N G O rows, 15 numbers each.
  let board = '';
  'BINGO'.split('').forEach((L, r) => {
    const y = 268 + r * 40;
    board += `<text x="455" y="${y + 6}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="26" fill="#f6d27a">${L}</text>`;
    for (let c = 0; c < 15; c++) {
      const n = r * 15 + c + 1, x = 495 + c * 35;
      board += `<circle class="e-cell" data-n="${n}" cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#1b2a22">${n}</text>`;
    }
  });
  // Other players along two long tables (smaller = further away).
  let people = '';
  const hair = ['#d8d8d8', '#c4bdb5', '#e9e4dc', '#a89f97', '#8a7d72', '#f0ece6'];
  const coat = ['#6e4f6b', '#3f5a73', '#7b5a3a', '#5b6e4c', '#8a3f3f', '#4c4c6b'];
  for (let i = 0; i < 6; i++) {
    const t = i / 5, s = 0.45 + t * 0.75;
    [[620 - t * 470, 1], [980 + t * 470, -1]].forEach(([x], side) => {
      const y = 520 + t * 150, k = (i + side * 3) % 6;
      people += `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-34" y="-40" width="68" height="70" rx="26" fill="${coat[k]}"/><circle cx="0" cy="-66" r="26" fill="#e7c2a0"/><path d="M-27 -70 Q 0 -108 27 -70 Q 22 -86 0 -90 Q -22 -86 -27 -70Z" fill="${hair[k]}"/></g>`;
    });
  }
  // Your own bingo card.
  const cardNums = [[4, 19, 33, 52, 66], [11, 22, 41, 47, 70], [7, 28, 0, 58, 61], [2, 16, 39, 49, 74], [14, 25, 44, 55, 68]];
  const dabbed = { '0,1': 1, '1,3': 1, '2,2': 1, '3,0': 1, '1,1': 1 };
  let card = '';
  cardNums.forEach((row, r) => row.forEach((n, c) => {
    const x = 620 + c * 72, y = 716 + r * 52;
    card += `<rect x="${x}" y="${y}" width="70" height="50" fill="#fff" stroke="#c9b9a0" stroke-width="2"/>`;
    card += `<text x="${x + 35}" y="${y + 34}" text-anchor="middle" font-family="Georgia, serif" font-size="${n ? 26 : 16}" fill="#2d2d2d">${n || 'FREE'}</text>`;
    if (dabbed[r + ',' + c]) card += `<circle cx="${x + 35}" cy="${y + 25}" r="21" fill="#e83e8c" opacity=".55"/>`;
  }));

  const elder = SVG('elder', `
    <defs>
      <linearGradient id="e-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b5a3a"/><stop offset="1" stop-color="#5e3b25"/></linearGradient>
      <radialGradient id="e-glow"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
      <radialGradient id="e-vignette" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#3a1d0a" stop-opacity="0"/><stop offset="1" stop-color="#2a1406" stop-opacity=".55"/></radialGradient>
      <pattern id="e-carpet" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#7a2f2f"/><path d="M20 4 L 36 20 L 20 36 L 4 20 Z" fill="#8c3a36"/><circle cx="20" cy="20" r="4" fill="#c9974a"/></pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#e-wall)"/>
    <rect width="1600" height="110" fill="#3e2718"/>
    <g stroke="#6f4630" stroke-width="4">${Array.from({ length: 20 }, (_, i) => `<line x1="${i * 84}" y1="110" x2="${i * 84}" y2="520"/>`).join('')}</g>
    <rect x="0" y="440" width="1600" height="80" fill="#4f301e"/>
    <!-- number board -->
    <rect x="420" y="228" width="580" height="216" rx="12" fill="#1e3b2c" stroke="#c9a45c" stroke-width="8"/>
    ${board}
    <!-- the ball being called -->
    <text x="1210" y="236" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#f6d27a" letter-spacing="3">NOW CALLING</text>
    <g class="e-ball" style="transform-origin:1210px 340px"><circle cx="1210" cy="340" r="86" fill="#fffdf6" stroke="#c0392b" stroke-width="12"/>
      <text id="e-letter" x="1210" y="310" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="40" fill="#c0392b">B</text>
      <text id="e-num" x="1210" y="380" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="84" fill="#2a2a2a">12</text></g>
    <!-- floor, tables, people -->
    <rect x="0" y="520" width="1600" height="380" fill="url(#e-carpet)"/>
    <polygon points="600,540 680,540 330,780 0,780 0,740" fill="#efe4cf"/>
    <polygon points="1000,540 920,540 1270,780 1600,780 1600,740" fill="#efe4cf"/>
    ${people}
    <!-- hanging lamps -->
    <g class="e-lamp l1" style="transform-origin:250px 0px"><line x1="250" y1="0" x2="250" y2="120" stroke="#2a1a10" stroke-width="4"/><circle cx="250" cy="170" r="170" fill="url(#e-glow)" class="e-glow"/><polygon points="215,120 285,120 310,160 190,160" fill="#d9a441"/></g>
    <g class="e-lamp l2" style="transform-origin:1350px 0px"><line x1="1350" y1="0" x2="1350" y2="120" stroke="#2a1a10" stroke-width="4"/><circle cx="1350" cy="170" r="170" fill="url(#e-glow)" class="e-glow"/><polygon points="1315,120 1385,120 1410,160 1290,160" fill="#d9a441"/></g>
    <!-- your table -->
    <rect x="0" y="690" width="1600" height="210" fill="#e9dcc3"/>
    <rect x="0" y="684" width="1600" height="10" fill="#d6c4a5"/>
    <g transform="rotate(-2 800 800)"><rect x="606" y="662" width="388" height="320" rx="6" fill="#fff" stroke="#c9b9a0" stroke-width="3"/>
      <rect x="606" y="662" width="388" height="52" rx="6" fill="#c0392b"/>
      ${'BINGO'.split('').map((L, i) => `<text x="${655 + i * 72}" y="702" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="34" fill="#fff">${L}</text>`).join('')}
      ${card}</g>
    <g transform="rotate(8 1170 720)"><rect x="1135" y="640" width="72" height="170" rx="18" fill="#d6336c"/><rect x="1130" y="610" width="82" height="44" rx="12" fill="#9b1d4c"/><rect x="1145" y="700" width="52" height="40" rx="6" fill="#fff" opacity=".85"/><text x="1171" y="727" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="16" fill="#9b1d4c">DAB</text></g>
    <g><ellipse cx="360" cy="800" rx="95" ry="22" fill="#f4f1ea" stroke="#d6cdb9" stroke-width="3"/><path d="M305 730 L 415 730 L 400 795 L 320 795 Z" fill="#fff" stroke="#d6cdb9" stroke-width="3"/><path d="M415 745 q 34 2 26 30 q -6 16 -30 12" fill="none" stroke="#fff" stroke-width="10"/><ellipse cx="360" cy="732" rx="55" ry="9" fill="#a0703f"/></g>
    <g fill="none" stroke="#5b3b2a" stroke-width="6"><circle cx="1380" cy="830" r="36"/><circle cx="1470" cy="830" r="36"/><path d="M1416 826 q 9 -10 18 0"/></g>
    <rect width="1600" height="900" fill="url(#e-vignette)"/>
  `);

  window.LIFLE_SCENES = { kid, teen, adult, elder };

  /* The bingo caller: a new ball every few seconds while the hall is on screen. */
  let called = [];
  window.LIFLE_SCENE_TICK = function (root) {
    const svg = root.querySelector('#svg-elder');
    if (!svg) return;
    if (called.length >= 30) { called = []; svg.querySelectorAll('.e-cell.lit').forEach(c => c.classList.remove('lit')); }
    let n;
    do { n = 1 + Math.floor(Math.random() * 75); } while (called.includes(n));
    called.push(n);
    svg.querySelector('#e-letter').textContent = 'BINGO'[Math.floor((n - 1) / 15)];
    svg.querySelector('#e-num').textContent = n;
    const cell = svg.querySelector(`.e-cell[data-n="${n}"]`);
    if (cell) cell.classList.add('lit');
    const ball = svg.querySelector('.e-ball');
    ball.classList.remove('pop'); void ball.getBoundingClientRect(); ball.classList.add('pop');
  };
})();
