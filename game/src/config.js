// Solstice XI core configuration: pitch dimensions, 3D ball & player physics,
// 7v7 tactical formations (2-3-1, 3-2-1, 2-2-2), mentalities, and original club rosters.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PITCH = {
  left: 128, right: 1152, top: 114, bottom: 618, width: 1024, height: 504,
  cx: 640, cy: 366, centerRadius: 68, penaltyDepth: 162, penaltyHalfHeight: 148,
  goalBoxDepth: 60, goalBoxHalfHeight: 88, penaltySpotOffset: 114, cornerRadius: 18,
};

export const GOAL = { halfWidth: 68, top: 298, bottom: 434, width: 136, depth: 50, crossbarZ: 64, postRadius: 5 };

export const PHYSICS = {
  gravity: 840, ballRadius: 9, groundDrag: 1.52, airDrag: 0.3, bounceRestitution: 0.58,
  magnusFactor: 1.55, maxShotSpeed: 710, minShotSpeed: 380, passSpeed: 475, throughSpeed: 520,
  playerRadius: 15.5, controlRadius: 24, tackleReach: 38, baseSpeed: 194, sprintBonus: 82,
  dribbleSpeedFactor: 0.89, chargeTimeMax: 0.72,
};

export const MATCH_RULES = {
  halfDuration: 60, fullDuration: 120, kickoffFreeze: 0.65, goalCelebrateDuration: 2.75,
  halftimePauseDuration: 1.8, restartDelay: 0.65,
};

export const MENTALITIES = [
  { id: 'defend', label: 'LOW BLOCK', shiftX: -66, pressRange: 175, runAggression: 0.58 },
  { id: 'balanced', label: 'BALANCED', shiftX: 0, pressRange: 235, runAggression: 0.88 },
  { id: 'attack', label: 'HIGH PRESS', shiftX: 70, pressRange: 310, runAggression: 1.2 },
];

export const FORMATIONS = [
  {
    id: '2-3-1', label: '2-3-1', desc: 'Wing Overlaps',
    slots: { GK: { x: 0.052, y: 0.5 }, LD: { x: 0.24, y: 0.3 }, RD: { x: 0.24, y: 0.7 }, LW: { x: 0.52, y: 0.19 }, CM: { x: 0.45, y: 0.5 }, RW: { x: 0.52, y: 0.81 }, ST: { x: 0.72, y: 0.47 } },
  },
  {
    id: '3-2-1', label: '3-2-1', desc: 'Compact Pivot',
    slots: { GK: { x: 0.052, y: 0.5 }, LD: { x: 0.23, y: 0.24 }, RD: { x: 0.23, y: 0.76 }, CM: { x: 0.29, y: 0.5 }, LW: { x: 0.51, y: 0.32 }, RW: { x: 0.51, y: 0.68 }, ST: { x: 0.73, y: 0.5 } },
  },
  {
    id: '2-2-2', label: '2-2-2', desc: 'Twin Strikers',
    slots: { GK: { x: 0.052, y: 0.5 }, LD: { x: 0.24, y: 0.32 }, RD: { x: 0.24, y: 0.68 }, CM: { x: 0.46, y: 0.36 }, RW: { x: 0.46, y: 0.64 }, LW: { x: 0.69, y: 0.31 }, ST: { x: 0.71, y: 0.67 } },
  },
];

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', aiSpeed: 0.86, aiReaction: 0.6, gkReflex: 0.75, shotAccuracy: 0.72 },
  { id: 'pro', label: 'PRO', aiSpeed: 0.96, aiReaction: 0.8, gkReflex: 0.89, shotAccuracy: 0.86 },
  { id: 'legend', label: 'LEGEND', aiSpeed: 1.03, aiReaction: 0.94, gkReflex: 0.96, shotAccuracy: 0.95 },
];

export const MODES = [
  { id: 'quick', label: 'QUICK MATCH', subtitle: '2:00 Tactical Match' },
  { id: 'golden', label: 'GOLDEN GOAL', subtitle: 'Next Goal Wins' },
  { id: 'cup', label: 'SOLSTICE CUP', subtitle: '3-Match Knockout' },
];

export const TEAMS = {
  home: {
    id: 'home', code: 'SOL', name: 'SOLARIS FC', primary: '#dc143c', secondary: '#fbbf24', accent: '#9f1239',
    shorts: '#1e1b4b', socks: '#fbbf24', boots: '#111827', numberColor: '#ffffff',
    gkPrimary: '#84cc16', gkSecondary: '#14532d', gkGloves: '#fef08a',
    crowdColors: ['#e11d48', '#fbbf24', '#fda4af', '#f97316', '#ffffff'],
    roster: [
      { number: 1, name: 'VERA', role: 'GK', hair: '#291d16', skin: '#e8b896' },
      { number: 4, name: 'KOVA', role: 'LD', hair: '#18181b', skin: '#d89b72' },
      { number: 5, name: 'DARO', role: 'RD', hair: '#4a2c1a', skin: '#8d5524' },
      { number: 6, name: 'TALI', role: 'LW', hair: '#1c1917', skin: '#e0ac69' },
      { number: 8, name: 'LENO', role: 'CM', hair: '#d97706', skin: '#f1c6a5' },
      { number: 11, name: 'VEX', role: 'RW', hair: '#27272a', skin: '#a5694f' },
      { number: 9, name: 'SORA', role: 'ST', hair: '#111827', skin: '#c68642' },
    ],
  },
  away: {
    id: 'away', code: 'AZR', name: 'AZURIA SC', primary: '#f8fafc', secondary: '#1d4ed8', accent: '#1e3a8a',
    shorts: '#1e3a8a', socks: '#38bdf8', boots: '#0f172a', numberColor: '#0f172a',
    gkPrimary: '#9333ea', gkSecondary: '#e9d5ff', gkGloves: '#f8fafc',
    crowdColors: ['#2563eb', '#f8fafc', '#38bdf8', '#1e40af', '#93c5fd'],
    roster: [
      { number: 1, name: 'MIRA', role: 'GK', hair: '#78350f', skin: '#f1c27d' },
      { number: 3, name: 'BREN', role: 'LD', hair: '#1f2937', skin: '#e0ac69' },
      { number: 6, name: 'TARO', role: 'RD', hair: '#0f172a', skin: '#a5694f' },
      { number: 14, name: 'KAI', role: 'LW', hair: '#451a03', skin: '#d89b72' },
      { number: 7, name: 'VELD', role: 'CM', hair: '#b45309', skin: '#f5cfa0' },
      { number: 11, name: 'ROK', role: 'RW', hair: '#18181b', skin: '#8d5524' },
      { number: 10, name: 'NEXO', role: 'ST', hair: '#27272a', skin: '#d2996c' },
    ],
  },
};

export const CUP_OPPONENTS = [
  { code: 'VLN', name: 'VALEN UNITED', primary: '#ecfeff', secondary: '#0d9488', accent: '#115e59', shorts: '#115e59', socks: '#2dd4bf' },
  { code: 'NRD', name: 'NORDIA ATHLETIC', primary: '#fefce8', secondary: '#6366f1', accent: '#312e81', shorts: '#312e81', socks: '#818cf8' },
  { code: 'AZR', name: 'AZURIA SC', primary: '#f8fafc', secondary: '#1d4ed8', accent: '#1e3a8a', shorts: '#1e3a8a', socks: '#38bdf8' },
];
