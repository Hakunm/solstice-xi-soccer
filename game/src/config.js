// Solstice XI core dimensions, physics constants, original club rosters, and match rules.

export const VIEW = {
  width: 1280,
  height: 720,
};

export const STEP = 1 / 60;

export const PITCH = {
  left: 132,
  right: 1148,
  top: 116,
  bottom: 616,
  width: 1016,
  height: 500,
  cx: 640,
  cy: 366,
  centerRadius: 68,
  penaltyDepth: 158,
  penaltyHalfHeight: 146,
  goalBoxDepth: 58,
  goalBoxHalfHeight: 88,
  penaltySpotOffset: 112,
  cornerRadius: 18,
};

export const GOAL = {
  halfWidth: 68,
  top: 366 - 68,
  bottom: 366 + 68,
  width: 136,
  depth: 48,
  crossbarZ: 58,
  postRadius: 5,
};

export const PHYSICS = {
  gravity: 860,
  ballRadius: 8.5,
  groundDrag: 1.55,
  airDrag: 0.34,
  bounceRestitution: 0.56,
  magnusFactor: 1.38,
  maxShotSpeed: 690,
  minShotSpeed: 370,
  passSpeed: 470,
  throughSpeed: 505,
  playerRadius: 15,
  controlRadius: 24,
  tackleReach: 34,
  baseSpeed: 192,
  sprintBonus: 78,
  dribbleSpeedFactor: 0.88,
  chargeTimeMax: 0.72,
};

export const MATCH_RULES = {
  halfDuration: 60,
  fullDuration: 120,
  kickoffFreeze: 0.65,
  goalCelebrateDuration: 2.6,
  halftimePauseDuration: 1.8,
  restartDelay: 0.65,
};

export const MENTALITIES = [
  { id: 'defend', label: 'LOW BLOCK', shiftX: -64, pressRange: 175, runAggression: 0.55 },
  { id: 'balanced', label: 'BALANCED', shiftX: 0, pressRange: 235, runAggression: 0.85 },
  { id: 'attack', label: 'HIGH PRESS', shiftX: 68, pressRange: 300, runAggression: 1.15 },
];

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', aiSpeed: 0.86, aiReaction: 0.58, gkReflex: 0.74, shotAccuracy: 0.72 },
  { id: 'pro', label: 'PRO', aiSpeed: 0.96, aiReaction: 0.78, gkReflex: 0.88, shotAccuracy: 0.86 },
  { id: 'legend', label: 'LEGEND', aiSpeed: 1.03, aiReaction: 0.93, gkReflex: 0.96, shotAccuracy: 0.95 },
];

export const MODES = [
  { id: 'quick', label: 'QUICK MATCH', subtitle: '2:00 Floodlit Match' },
  { id: 'golden', label: 'GOLDEN GOAL', subtitle: 'Next Goal Wins' },
  { id: 'cup', label: 'SOLSTICE CUP', subtitle: '3-Match Knockout' },
];

export const TEAMS = {
  home: {
    id: 'home',
    code: 'SOL',
    name: 'SOLARIS FC',
    primary: '#e11d48',
    secondary: '#fbbf24',
    shorts: '#1e1b4b',
    socks: '#fbbf24',
    numberColor: '#ffffff',
    gkPrimary: '#84cc16',
    gkSecondary: '#14532d',
    gkGloves: '#111827',
    crowdColors: ['#e11d48', '#fbbf24', '#fda4af', '#f97316', '#ffffff'],
    roster: [
      { number: 1, name: 'VERA', role: 'GK', hair: '#291d16', skin: '#e8b896', homeX: 0.055, homeY: 0.50 },
      { number: 4, name: 'KOVA', role: 'LD', hair: '#18181b', skin: '#d89b72', homeX: 0.25, homeY: 0.27 },
      { number: 5, name: 'DARO', role: 'RD', hair: '#4a2c1a', skin: '#8d5524', homeX: 0.25, homeY: 0.73 },
      { number: 8, name: 'LENO', role: 'CM', hair: '#d97706', skin: '#f1c6a5', homeX: 0.48, homeY: 0.50 },
      { number: 9, name: 'SORA', role: 'ST', hair: '#111827', skin: '#c68642', homeX: 0.70, homeY: 0.44 },
    ],
  },
  away: {
    id: 'away',
    code: 'AZR',
    name: 'AZURIA SC',
    primary: '#f8fafc',
    secondary: '#1d4ed8',
    shorts: '#1e3a8a',
    socks: '#38bdf8',
    numberColor: '#0f172a',
    gkPrimary: '#9333ea',
    gkSecondary: '#f3e8ff',
    gkGloves: '#ffffff',
    crowdColors: ['#2563eb', '#f8fafc', '#38bdf8', '#1e40af', '#93c5fd'],
    roster: [
      { number: 1, name: 'MIRA', role: 'GK', hair: '#78350f', skin: '#f1c27d', homeX: 0.945, homeY: 0.50 },
      { number: 3, name: 'BREN', role: 'LD', hair: '#1f2937', skin: '#e0ac69', homeX: 0.75, homeY: 0.27 },
      { number: 6, name: 'TARO', role: 'RD', hair: '#0f172a', skin: '#a5694f', homeX: 0.75, homeY: 0.73 },
      { number: 7, name: 'VELD', role: 'CM', hair: '#b45309', skin: '#f5cfa0', homeX: 0.52, homeY: 0.50 },
      { number: 10, name: 'NEXO', role: 'ST', hair: '#27272a', skin: '#d2996c', homeX: 0.30, homeY: 0.56 },
    ],
  },
};

export const CUP_OPPONENTS = [
  { code: 'VLN', name: 'VALEN UNITED', primary: '#ecfeff', secondary: '#0d9488', shorts: '#115e59', socks: '#2dd4bf' },
  { code: 'NRD', name: 'NORDIA ATHLETIC', primary: '#fefce8', secondary: '#6366f1', shorts: '#312e81', socks: '#818cf8' },
  { code: 'AZR', name: 'AZURIA SC', primary: '#f8fafc', secondary: '#1d4ed8', shorts: '#1e3a8a', socks: '#38bdf8' },
];
