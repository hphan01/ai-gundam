// Game constants, chip loadouts, weapon specs, and handcrafted 3-Area stage
const GAME_W = 1280;
const GAME_H = 720;
const GRAVITY = 2150;
const MAX_FALL = 980;
const FLOOR_Y = 610;

const CHIPS = {
  attack: {
    id: 'attack',
    name: 'ATTACK FOCUS',
    short: 'DOUBLE BLAST · +22% KATANA',
    maxHp: 100,
    autoCharge: false,
    doubleCharge: true,
    katanaMult: 1.22,
    shieldCd: 0,
    eTank: false,
    slideSpeed: 640,
    scoreMult: 1.0,
    accent: '#ef476f'
  },
  survival: {
    id: 'survival',
    name: 'SURVIVAL FOCUS',
    short: 'BARRIER · +25 HP · E-TANK',
    maxHp: 125,
    autoCharge: false,
    doubleCharge: false,
    katanaMult: 1.0,
    shieldCd: 13.0,
    eTank: true,
    slideSpeed: 640,
    scoreMult: 1.0,
    accent: '#1ec996'
  },
  classic: {
    id: 'classic',
    name: 'CLASSIC FOCUS',
    short: 'FAST SLIDE · 1.5× SCORE',
    maxHp: 100,
    autoCharge: false,
    doubleCharge: false,
    katanaMult: 1.08,
    shieldCd: 0,
    eTank: false,
    slideSpeed: 760,
    scoreMult: 1.5,
    accent: '#3d95f5'
  }
};

const WEAPONS = [
  {
    id: 'katana',
    name: 'Z-KATANA WAVE',
    short: 'KATANA',
    color: '#2be0a6',
    dark: '#0f6a54',
    cost: 12
  },
  {
    id: 'astro',
    name: 'ZAKU COMET',
    short: 'COMET',
    color: '#ff758f',
    dark: '#7f1d2e',
    cost: 18
  }
];

function createStageData() {
  // 3 distinct Areas matching Mega Man: Dual Override's segmented exhibition stage!
  // Area 1: Exhibition Skyline (0..2500) -> Mid-Boss ASTRO-R (arena 1520..2500)
  // Area 2: Pyrotechnic Foundry (2500..4700) -> Timed firework orbs, conveyor decks, lasers
  // Area 3: Starlight Arena (4700..6250) -> Launch pad gauntlet + TWINKLE-GIRL (arena 5180..6250)
  const platforms = [
    // --- AREA 1: EXHIBITION SKYLINE ---
    { x: 0, y: FLOOR_Y, w: 860, h: 160, style: 'expo' },
    { x: 420, y: 495, w: 150, h: 24, style: 'skydeck' },
    { x: 640, y: 415, w: 170, h: 24, style: 'skydeck' },
    // Short gap with safety platform below
    { x: 910, y: 560, w: 230, h: 190, style: 'expo' },
    { x: 950, y: 440, w: 150, h: 22, style: 'skydeck' },
    // High bolt route
    { x: 1185, y: 495, w: 170, h: 24, style: 'skydeck' },
    { x: 1140, y: FLOOR_Y, w: 460, h: 160, style: 'expo' },
    // Mid-boss hallway + ASTRO-R Arena (1600..2520)
    { x: 1600, y: FLOOR_Y, w: 960, h: 160, style: 'arena1' },
    { x: 1790, y: 475, w: 130, h: 20, style: 'skydeck' },
    { x: 2210, y: 475, w: 130, h: 20, style: 'skydeck' },

    // --- AREA 2: PYROTECHNIC FOUNDRY ---
    { x: 2560, y: FLOOR_Y, w: 440, h: 160, style: 'foundry' },
    { x: 2740, y: 485, w: 160, h: 24, style: 'girder' },
    // Conveyor belt run with low hanging beam (great for sliding!)
    { x: 3000, y: FLOOR_Y, w: 440, h: 160, style: 'conveyor', push: -135 },
    { x: 3140, y: 445, w: 170, h: 55, style: 'foundryBlock' },
    // Exploding timed firework orb bridge over furnace pit (3440..3960)
    { x: 3440, y: 650, w: 520, h: 90, style: 'lavaHazard' },
    // Solid island + moving lift
    { x: 3960, y: FLOOR_Y, w: 320, h: 160, style: 'foundry' },
    { x: 4030, y: 430, w: 150, h: 22, style: 'girder' },
    { x: 4280, y: FLOOR_Y, w: 440, h: 160, style: 'foundry' },
    { x: 4360, y: 490, w: 140, h: 22, style: 'girder' },

    // --- AREA 3: STARLIGHT LAUNCH PAD ---
    { x: 4720, y: FLOOR_Y, w: 460, h: 160, style: 'star' },
    { x: 4840, y: 495, w: 140, h: 22, style: 'starDeck' },
    { x: 5000, y: 385, w: 150, h: 22, style: 'starDeck' },
    // Boss arena (5180..6300)
    { x: 5180, y: FLOOR_Y, w: 1120, h: 160, style: 'arena3' },
    { x: 5400, y: 465, w: 140, h: 20, style: 'starDeck' },
    { x: 5920, y: 465, w: 140, h: 20, style: 'starDeck' }
  ];

  // Timed exploding orb platforms (Twinkle Girl signature Dual Override gimmick!)
  const timedOrbs = [
    { x: 3530, y: 545, r: 38, respawn: 3.1 },
    { x: 3695, y: 500, r: 38, respawn: 3.1 },
    { x: 3860, y: 545, r: 38, respawn: 3.1 },
    { x: 4910, y: 445, r: 32, respawn: 3.0 }
  ];

  // Bounce / Boost pads (classic Mega Man exhibition spring pads)
  const bouncePads = [
    { x: 350, y: FLOOR_Y - 14, w: 62, h: 14, vy: -900 },
    { x: 1090, y: 560 - 14, w: 54, h: 14, vy: -830 },
    { x: 2630, y: FLOOR_Y - 14, w: 58, h: 14, vy: -870 },
    { x: 4770, y: FLOOR_Y - 14, w: 60, h: 14, vy: -910 }
  ];

  // Moving girder platforms
  const movers = [
    { x: 4160, y: 390, w: 110, h: 20, x1: 4090, x2: 4280, y1: 370, y2: 370, speed: 95, style: 'girder' },
    { x: 1410, y: 470, w: 110, h: 20, x1: 1410, x2: 1410, y1: 390, y2: 530, speed: 80, style: 'skydeck' }
  ];

  // Laser hazard gates in Area 2 (cycle on/off clearly with warning glow)
  const lasers = [
    { x: 2945, y: 410, h: 200, period: 3.0, offset: 0.0, activeFrac: 0.42 },
    { x: 3340, y: 490, h: 120, period: 2.6, offset: 1.1, activeFrac: 0.40 }
  ];

  // Collectible Bolts (6 hidden / Anti-Eddie bolts just like Dual Override!)
  const bolts = [
    { x: 725, y: 368, id: 0 },
    { x: 1270, y: 446, id: 1 },
    { x: 2820, y: 438, id: 2 },
    { x: 3695, y: 420, id: 3 },
    { x: 4105, y: 382, id: 4 },
    { x: 5075, y: 336, id: 5 }
  ];

  // Pickups placed fairly
  const pickups = [
    { x: 1500, y: FLOOR_Y - 26, kind: 'hpBig' },
    { x: 2495, y: FLOOR_Y - 26, kind: 'hpBig' },
    { x: 3995, y: FLOOR_Y - 26, kind: 'energyBig' },
    { x: 4655, y: FLOOR_Y - 26, kind: 'hpBig' },
    { x: 5110, y: FLOOR_Y - 26, kind: 'energyBig' }
  ];

  // Checkpoints (respawn fast right before arenas / new areas)
  const checkpoints = [
    { x: 1545, y: FLOOR_Y, area: 1 },
    { x: 2580, y: FLOOR_Y, area: 2 },
    { x: 4740, y: FLOOR_Y, area: 3 }
  ];

  // Boss shutters (full vertical height sealing the entire arena)
  const gates = [
    { id: 'astro_in', x: 1620, y: 0, w: 34, h: FLOOR_Y, closed: false, triggerX: 1690, boss: 'astro' },
    { id: 'astro_out', x: 2515, y: 0, w: 34, h: FLOOR_Y, closed: true, triggerX: 99999, boss: null },
    { id: 'twinkle_in', x: 5210, y: 0, w: 34, h: FLOOR_Y, closed: false, triggerX: 5280, boss: 'twinkle' }
  ];

  // Enemies across Areas 1, 2, 3
  const enemies = [
    // Area 1
    { type: 'drone', x: 495, y: 420 },
    { type: 'met', x: 640, y: FLOOR_Y },
    { type: 'drone', x: 800, y: 330 },
    { type: 'hopper', x: 1020, y: 560 },
    { type: 'shield', x: 1265, y: FLOOR_Y },
    { type: 'antiEddie', x: 1360, y: FLOOR_Y, boltDrop: false },
    { type: 'drone', x: 1470, y: 390 },

    // Area 2
    { type: 'shield', x: 2790, y: FLOOR_Y },
    { type: 'drone', x: 2880, y: 365 },
    { type: 'met', x: 3110, y: FLOOR_Y },
    { type: 'turret', x: 3230, y: 445 },
    { type: 'hopper', x: 3380, y: FLOOR_Y },
    { type: 'drone', x: 3600, y: 395 },
    { type: 'drone', x: 3820, y: 390 },
    { type: 'shield', x: 4160, y: FLOOR_Y },
    { type: 'antiEddie', x: 4420, y: FLOOR_Y, boltDrop: false },
    { type: 'met', x: 4540, y: FLOOR_Y },

    // Area 3
    { type: 'hopper', x: 4860, y: FLOOR_Y },
    { type: 'shield', x: 5000, y: FLOOR_Y },
    { type: 'drone', x: 4980, y: 315 },
    { type: 'drone', x: 5110, y: 345 }
  ];

  // Area visual boundaries
  const areas = [
    { id: 1, name: 'AREA 1 · EXHIBITION SKYLINE', xStart: 0, xEnd: 2560, music: 'area1' },
    { id: 2, name: 'AREA 2 · PYROTECHNIC FOUNDRY', xStart: 2560, xEnd: 4720, music: 'area2' },
    { id: 3, name: 'AREA 3 · STARLIGHT ARENA', xStart: 4720, xEnd: 6300, music: 'area3' }
  ];

  return {
    worldW: 6300,
    platforms,
    timedOrbs,
    bouncePads,
    movers,
    lasers,
    bolts,
    pickups,
    checkpoints,
    gates,
    enemies,
    areas
  };
}
