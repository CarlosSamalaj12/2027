/**
 * Ilustraciones SVG de demostración para `npm run seed`.
 * Se rasterizan y pasan por el mismo pipeline WebP que cualquier subida del anfitrión.
 */

function stars(seed = 1, count = 46) {
  let value = seed * 9301 + 49297;
  const random = () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
  const dots = [];
  for (let index = 0; index < count; index += 1) {
    const x = Math.round(50 + random() * 1100);
    const y = Math.round(40 + random() * 520);
    const radius = (0.8 + random() * 2.2).toFixed(1);
    const opacity = (0.25 + random() * 0.65).toFixed(2);
    dots.push(`<circle cx="${x}" cy="${y}" r="${radius}" fill="#f6dfab" opacity="${opacity}"/>`);
  }
  return dots.join('');
}

export function goldenNightArt() {
  const starField = stars(7, 58);
  const flutes = [130, 155, 180, 205].map(
    (x) => `<line x1="${x}" y1="430" x2="${x}" y2="905" stroke="#061411" stroke-opacity="0.45" stroke-width="3"/>`,
  ).join('');
  const rightFlutes = [995, 1020, 1045, 1070].map(
    (x) => `<line x1="${x}" y1="430" x2="${x}" y2="905" stroke="#061411" stroke-opacity="0.45" stroke-width="3"/>`,
  ).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#051820"/>
      <stop offset="0.5" stop-color="#0d3638"/>
      <stop offset="1" stop-color="#1d4034"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.42" r="0.62">
      <stop offset="0" stop-color="#fff3cf"/>
      <stop offset="0.42" stop-color="#efc36f"/>
      <stop offset="0.8" stop-color="#c98a3d"/>
      <stop offset="1" stop-color="#9b5f2c"/>
    </radialGradient>
    <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.45" stop-color="#f3cd82" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#f3cd82" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#18362c"/>
      <stop offset="1" stop-color="#060f0d"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6dfa8"/>
      <stop offset="0.5" stop-color="#d2a85c"/>
      <stop offset="1" stop-color="#936a31"/>
    </linearGradient>
    <linearGradient id="column" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0b201b"/>
      <stop offset="0.5" stop-color="#25463a"/>
      <stop offset="1" stop-color="#07130f"/>
    </linearGradient>
    <linearGradient id="glint" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#f3cc7c" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#f3cc7c" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#f3cc7c" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="1200" fill="url(#sky)"/>
  ${starField}
  <circle cx="600" cy="500" r="470" fill="url(#halo)"/>
  <circle cx="600" cy="500" r="330" fill="none" stroke="#dcb86a" stroke-opacity="0.3" stroke-width="3"/>
  <circle cx="600" cy="500" r="292" fill="none" stroke="#dcb86a" stroke-opacity="0.22" stroke-width="12" stroke-dasharray="4 22" stroke-linecap="round"/>
  <circle cx="600" cy="495" r="225" fill="url(#sun)"/>
  <circle cx="600" cy="495" r="243" fill="none" stroke="#f5d99c" stroke-opacity="0.55" stroke-width="3"/>

  <!-- Arquitectura de galería -->
  <path d="M 300 930 L 300 525 A 300 300 0 0 1 900 525 L 900 930" fill="none" stroke="url(#gold)" stroke-width="24"/>
  <path d="M 348 930 L 348 535 A 252 252 0 0 1 852 535 L 852 930" fill="none" stroke="#e7c47b" stroke-opacity="0.65" stroke-width="4"/>
  <path d="M 600 930 L 600 560" stroke="#e7c47b" stroke-opacity="0.25" stroke-width="3"/>

  <rect x="105" y="360" width="125" height="570" fill="url(#column)"/>
  <rect x="88" y="330" width="159" height="36" rx="4" fill="url(#gold)"/>
  <rect x="82" y="902" width="171" height="32" rx="4" fill="url(#gold)"/>
  ${flutes}
  <rect x="970" y="360" width="125" height="570" fill="url(#column)"/>
  <rect x="953" y="330" width="159" height="36" rx="4" fill="url(#gold)"/>
  <rect x="947" y="902" width="171" height="32" rx="4" fill="url(#gold)"/>
  ${rightFlutes}

  <!-- Suelo y reflejo -->
  <rect x="0" y="930" width="1200" height="270" fill="url(#floor)"/>
  <path d="M 0 1200 L 505 930 L 695 930 L 1200 1200 Z" fill="#17352d" opacity="0.65"/>
  <line x1="0" y1="930" x2="1200" y2="930" stroke="#d8ae64" stroke-opacity="0.5" stroke-width="4"/>
  <ellipse cx="600" cy="972" rx="300" ry="20" fill="#f3cc7c" opacity="0.26"/>
  <ellipse cx="600" cy="1022" rx="235" ry="15" fill="#f3cc7c" opacity="0.2"/>
  <ellipse cx="600" cy="1070" rx="170" ry="11" fill="#f3cc7c" opacity="0.14"/>
  <ellipse cx="600" cy="1112" rx="105" ry="8" fill="#f3cc7c" opacity="0.1"/>
  <rect x="250" y="930" width="700" height="5" fill="url(#glint)"/>

  <!-- Destellos -->
  <g fill="#fff1cf">
    <path d="M 420 268 l 7 20 20 7 -20 7 -7 20 -7 -20 -20 -7 20 -7 z" opacity="0.9"/>
    <path d="M 790 330 l 5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5 z" opacity="0.75"/>
    <path d="M 392 720 l 4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4 z" opacity="0.55"/>
    <path d="M 814 760 l 4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4 z" opacity="0.5"/>
  </g>
</svg>`;
}

function frond({ x, y, rotation, scale = 1, color = '#d6b06a', opacity = 1 }) {
  const leaves = [];
  for (let index = 0; index < 7; index += 1) {
    const offset = index * 44;
    const width = 44 - index * 3;
    const left = `<ellipse cx="${-width * 0.95}" cy="${offset}" rx="${width}" ry="13" transform="rotate(-28 ${-width * 0.95} ${offset})" fill="${color}"/>`;
    const right = `<ellipse cx="${width * 0.95}" cy="${offset + 12}" rx="${width}" ry="13" transform="rotate(28 ${width * 0.95} ${offset + 12})" fill="${color}"/>`;
    leaves.push(left, right);
  }
  return `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})" opacity="${opacity}">
    <path d="M 0 0 C 14 -120 10 -250 0 -360" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/>
    ${leaves.join('')}
    <ellipse cx="0" cy="-380" rx="16" ry="36" fill="${color}"/>
  </g>`;
}

export function secretGardenArt() {
  const starField = stars(19, 42);
  const fronds = [
    { x: 130, y: 1240, rotation: 16, scale: 1.28, color: '#d9b56c', opacity: 0.95 },
    { x: 70, y: 1160, rotation: 38, scale: 1.04, color: '#4f9b82', opacity: 0.88 },
    { x: 1070, y: 1240, rotation: -16, scale: 1.28, color: '#d9b56c', opacity: 0.95 },
    { x: 1130, y: 1160, rotation: -38, scale: 1.04, color: '#4f9b82', opacity: 0.88 },
    { x: 360, y: 1250, rotation: 5, scale: 0.82, color: '#2f7561', opacity: 0.9 },
    { x: 840, y: 1250, rotation: -5, scale: 0.82, color: '#2f7561', opacity: 0.9 },
  ]
    .map(frond)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">
  <defs>
    <linearGradient id="garden" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#051a17"/>
      <stop offset="0.48" stop-color="#0f4037"/>
      <stop offset="1" stop-color="#06110f"/>
    </linearGradient>
    <radialGradient id="moon" cx="0.42" cy="0.38" r="0.68">
      <stop offset="0" stop-color="#fff7dc"/>
      <stop offset="0.55" stop-color="#efd08c"/>
      <stop offset="1" stop-color="#b98745"/>
    </radialGradient>
    <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0.35" stop-color="#f5d999" stop-opacity="0.46"/>
      <stop offset="1" stop-color="#f5d999" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="path" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e5bf74" stop-opacity="0.7"/>
      <stop offset="1" stop-color="#e5bf74" stop-opacity="0.06"/>
    </linearGradient>
    <linearGradient id="leafShine" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7ac5a6" stop-opacity="0.7"/>
      <stop offset="1" stop-color="#1c5e4c" stop-opacity="0.9"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="1200" fill="url(#garden)"/>
  ${starField}
  <circle cx="760" cy="360" r="330" fill="url(#moonGlow)"/>
  <circle cx="760" cy="360" r="168" fill="url(#moon)"/>
  <circle cx="760" cy="360" r="190" fill="none" stroke="#efd18e" stroke-opacity="0.45" stroke-width="3"/>

  <!-- Colinas y sendero -->
  <path d="M 0 840 C 190 720 350 800 520 768 C 730 728 880 800 1200 706 L 1200 1200 L 0 1200 Z" fill="#08251f"/>
  <path d="M 0 960 C 240 860 420 900 600 860 C 820 812 1020 900 1200 850 L 1200 1200 L 0 1200 Z" fill="#051612"/>
  <path d="M 560 1200 C 570 1050 585 960 600 870 C 615 960 630 1050 640 1200 Z" fill="url(#path)"/>

  <!-- Puerta secreta -->
  <path d="M 500 880 L 500 760 A 100 100 0 0 1 700 760 L 700 880 Z" fill="#081c17" stroke="url(#moon)" stroke-width="10"/>
  <path d="M 536 880 L 536 768 A 64 64 0 0 1 664 768 L 664 880 Z" fill="#d3aa61" opacity="0.3"/>
  <circle cx="600" cy="760" r="24" fill="#f6dfa8" opacity="0.85"/>

  <!-- Follaje decorativo -->
  ${fronds}

  <!-- Flores geométricas -->
  <g opacity="0.92">
    <g transform="translate(260 860)">
      <circle r="15" fill="#e4bd74"/>
      ${[0, 60, 120, 180, 240, 300]
        .map((angle) => `<ellipse cx="0" cy="-38" rx="17" ry="32" fill="#dfb56d" transform="rotate(${angle})"/>`)
        .join('')}
    </g>
    <g transform="translate(930 890) scale(0.85)">
      <circle r="15" fill="#f0d18e"/>
      ${[30, 90, 150, 210, 270, 330]
        .map((angle) => `<ellipse cx="0" cy="-38" rx="17" ry="32" fill="#caa25c" transform="rotate(${angle})"/>`)
        .join('')}
    </g>
    <g transform="translate(420 1010) scale(0.65)">
      <circle r="15" fill="#f0d18e"/>
      ${[0, 72, 144, 216, 288]
        .map((angle) => `<ellipse cx="0" cy="-38" rx="18" ry="34" fill="#6bb89a" transform="rotate(${angle})"/>`)
        .join('')}
    </g>
  </g>

  <!-- Luciérnagas -->
  <g fill="#ffe7ad">
    <circle cx="330" cy="560" r="5" opacity="0.9"/>
    <circle cx="455" cy="430" r="3" opacity="0.7"/>
    <circle cx="905" cy="640" r="4.5" opacity="0.85"/>
    <circle cx="985" cy="520" r="3" opacity="0.65"/>
    <circle cx="190" cy="690" r="3" opacity="0.6"/>
    <circle cx="720" cy="610" r="2.5" opacity="0.7"/>
  </g>
</svg>`;
}

export function constellationArt() {
  const starField = stars(31, 80);
  const constellationPoints = [
    [270, 310],
    [360, 240],
    [455, 315],
    [560, 255],
    [668, 340],
    [780, 265],
    [884, 350],
    [930, 470],
  ];
  const constellationLines = constellationPoints
    .slice(0, -1)
    .map(([x1, y1], index) => {
      const [x2, y2] = constellationPoints[index + 1];
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e8c785" stroke-opacity="0.7" stroke-width="3"/>`;
    })
    .join('');
  const constellationDots = constellationPoints
    .map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="${index % 3 === 0 ? 9 : 6}" fill="#fff0cb"/>`)
    .join('');

  const ticks = [];
  for (let index = 0; index < 72; index += 1) {
    const angle = (index * 5 * Math.PI) / 180;
    const inner = index % 6 === 0 ? 296 : 314;
    const outer = 334;
    ticks.push(
      `<line x1="${(600 + Math.cos(angle) * inner).toFixed(1)}" y1="${(560 + Math.sin(angle) * inner).toFixed(1)}" x2="${(600 + Math.cos(angle) * outer).toFixed(1)}" y2="${(560 + Math.sin(angle) * outer).toFixed(1)}" stroke="#e3bd78" stroke-width="${index % 6 === 0 ? 5 : 2}" stroke-opacity="${index % 6 === 0 ? 0.75 : 0.4}"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">
  <defs>
    <linearGradient id="cosmos" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0d122b"/>
      <stop offset="0.5" stop-color="#28203f"/>
      <stop offset="1" stop-color="#141126"/>
    </linearGradient>
    <radialGradient id="nebula" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#d8a95e" stop-opacity="0.35"/>
      <stop offset="0.55" stop-color="#8a4d67" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#8a4d67" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6dea8"/>
      <stop offset="1" stop-color="#a9793b"/>
    </linearGradient>
    <linearGradient id="stage" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b2442"/>
      <stop offset="1" stop-color="#0a0a17"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="1200" fill="url(#cosmos)"/>
  <circle cx="600" cy="560" r="560" fill="url(#nebula)"/>
  ${starField}

  <!-- Órbita art deco -->
  <g>
    <circle cx="600" cy="560" r="430" fill="none" stroke="#c9a15e" stroke-opacity="0.26" stroke-width="2"/>
    <circle cx="600" cy="560" r="398" fill="none" stroke="#c9a15e" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="2 14" stroke-linecap="round"/>
    <circle cx="600" cy="560" r="352" fill="none" stroke="#edcd8e" stroke-opacity="0.55" stroke-width="4"/>
    ${ticks.join('')}
    <circle cx="600" cy="560" r="270" fill="none" stroke="#c9a15e" stroke-opacity="0.45" stroke-width="2"/>
    <circle cx="600" cy="560" r="225" fill="#16162f" fill-opacity="0.55" stroke="#e4bd78" stroke-opacity="0.5" stroke-width="2"/>
  </g>

  <!-- Constelación -->
  ${constellationLines}
  ${constellationDots}
  <path d="M 455 315 L 560 430 L 668 340 L 640 520 L 560 430" fill="none" stroke="#e8c785" stroke-opacity="0.5" stroke-width="2.5"/>
  <circle cx="560" cy="430" r="5" fill="#fff0cb"/>
  <circle cx="640" cy="520" r="4" fill="#fff0cb"/>

  <!-- Sol central -->
  <circle cx="600" cy="560" r="92" fill="none" stroke="url(#arch)" stroke-width="8"/>
  <circle cx="600" cy="560" r="66" fill="url(#arch)" opacity="0.92"/>
  <path d="M 600 494 L 622 538 L 670 560 L 622 582 L 600 626 L 578 582 L 530 560 L 578 538 Z" fill="#17152c"/>

  <!-- Escenario -->
  <rect x="0" y="960" width="1200" height="240" fill="url(#stage)"/>
  <line x1="0" y1="960" x2="1200" y2="960" stroke="#e1bb76" stroke-opacity="0.5" stroke-width="4"/>
  <path d="M 250 960 L 250 760 A 350 350 0 0 1 950 760 L 950 960" fill="none" stroke="url(#arch)" stroke-opacity="0.32" stroke-width="16" transform="translate(0 120) scale(1 0.92)"/>
  <g fill="#dcb36a" opacity="0.75">
    <rect x="150" y="1010" width="120" height="8" rx="4"/>
    <rect x="330" y="1050" width="190" height="8" rx="4"/>
    <rect x="600" y="1100" width="260" height="8" rx="4" opacity="0.65"/>
    <rect x="900" y="1020" width="140" height="8" rx="4"/>
  </g>
  <g fill="#fff0cb">
    <circle cx="120" cy="830" r="5" opacity="0.8"/>
    <circle cx="1050" cy="800" r="4" opacity="0.7"/>
    <circle cx="990" cy="210" r="5" opacity="0.85"/>
    <circle cx="180" cy="170" r="4" opacity="0.7"/>
    <path d="M 1060 580 l 6 17 17 6 -17 6 -6 17 -6 -17 -17 -6 17 -6 z" opacity="0.8"/>
    <path d="M 140 470 l 5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5 z" opacity="0.75"/>
  </g>
</svg>`;
}

export function auroraLogo() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <circle cx="256" cy="256" r="238" fill="#0c1c18" fill-opacity="0.92" stroke="#d8b36a" stroke-width="6"/>
  <circle cx="256" cy="256" r="220" fill="none" stroke="#d8b36a" stroke-width="2" stroke-opacity="0.7"/>
  <path d="M 170 334 V 214 A 86 86 0 0 1 342 214 V 334" fill="none" stroke="#e6c98c" stroke-width="7"/>
  <circle cx="256" cy="222" r="34" fill="#e6c98c"/>
  <g stroke="#e6c98c" stroke-width="5" stroke-linecap="round">
    <line x1="256" y1="158" x2="256" y2="130"/>
    <line x1="215" y1="172" x2="198" y2="150"/>
    <line x1="297" y1="172" x2="314" y2="150"/>
    <line x1="184" y1="207" x2="160" y2="196"/>
    <line x1="328" y1="207" x2="352" y2="196"/>
  </g>
  <line x1="150" y1="334" x2="362" y2="334" stroke="#e6c98c" stroke-width="4"/>
  <text x="256" y="400" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="52" letter-spacing="8" fill="#f5e7c8">AURORA</text>
  <text x="256" y="432" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" letter-spacing="5" fill="#d8b36a">GRAN HOTEL</text>
</svg>`;
}

export function auroraPromoBanner() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 620" width="1080" height="620">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a1815"/>
      <stop offset="0.55" stop-color="#17392f"/>
      <stop offset="1" stop-color="#0c1a16"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#e8c37a" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#e8c37a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f8e4b4"/>
      <stop offset="1" stop-color="#c1924a"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="620" fill="url(#bg)"/>
  <circle cx="850" cy="300" r="330" fill="url(#glow)"/>
  <g opacity="0.22" fill="none" stroke="#e8c37a" stroke-width="2">
    <circle cx="850" cy="300" r="280"/>
    <circle cx="850" cy="300" r="230"/>
    <circle cx="850" cy="300" r="180"/>
  </g>
  <path d="M 690 520 V 300 A 160 160 0 0 1 1010 300 V 520" fill="none" stroke="url(#gold)" stroke-width="12"/>
  <circle cx="850" cy="318" r="92" fill="url(#gold)"/>
  <circle cx="850" cy="318" r="106" fill="none" stroke="#f4dca6" stroke-opacity="0.6" stroke-width="3"/>
  <line x1="670" y1="520" x2="1030" y2="520" stroke="url(#gold)" stroke-width="4"/>

  <g fill="#e0b970" opacity="0.8">
    <circle cx="620" cy="92" r="3"/>
    <circle cx="1040" cy="140" r="4"/>
    <circle cx="960" cy="70" r="2.5"/>
    <circle cx="640" cy="560" r="3"/>
    <path d="M 1025 545 l 5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5 z" fill="#f4dca6"/>
  </g>

  <text x="70" y="118" font-family="Arial, Helvetica, sans-serif" font-size="19" letter-spacing="6" fill="#d8b36a">GRAN HOTEL AURORA</text>
  <line x1="70" y1="146" x2="210" y2="146" stroke="#d8b36a" stroke-width="2"/>
  <text x="66" y="282" font-family="Georgia, 'Times New Roman', serif" font-size="96" fill="#f5ecd9">Una noche</text>
  <text x="66" y="384" font-family="Georgia, 'Times New Roman', serif" font-size="96" font-style="italic" fill="#e8c37a">para recordar</text>
  <text x="72" y="458" font-family="Arial, Helvetica, sans-serif" font-size="25" letter-spacing="1.5" fill="#d9d2c2">Habitaciones · Spa · Gastronomía</text>
  <rect x="70" y="510" width="230" height="54" rx="27" fill="#e8c37a"/>
  <text x="185" y="544" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="bold" letter-spacing="2" fill="#10231d">DESCUBRE MÁS</text>
</svg>`;
}
