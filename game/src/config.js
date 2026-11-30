// Emberfall Vale — tuning constants. One place for every number the
// designers (and the fixer pass) touch, so balance lives in one file.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  worldWidth: 2400,
  worldHeight: 1600,

  // A full day is 150 seconds: dawn, a long day, a short dusk, a long night.
  dayLengthSec: 150,
  dawnEnd: 0.08,
  dayEnd: 0.62,
  duskEnd: 0.72,
  // t >= duskEnd is night.
  daysToWin: 5,

  playerSpeed: 178,
  playerRadius: 16,
  playerMaxHp: 100,
  playerMaxHunger: 100,
  hungerDrainPerSec: 0.45,
  starveHpPerSec: 2,
  berryHunger: 30,
  berryHeal: 6,
  campfireHealPerSec: 2,
  campfireHealRadius: 190,

  axeRange: 82,
  axeDamage: 12,
  axeSwingSec: 0.34,
  axeCooldownSec: 0.42,
  gatherRange: 78,

  wolfHp: 30,
  wolfSpeed: 152,
  wolfBiteDamage: 9,
  wolfBiteCooldownSec: 1.1,
  wolfAvoidFireRadius: 150,
  wispHp: 12,
  wispSpeed: 112,
  wispTouchDamage: 6,
  wispHungerDrain: 8,

  campfireLightRadius: 270,
  torchLightRadius: 135,
  playerLightRadius: 120,
  spikeDamage: 20,
  spikeCharges: 3,

  // Recipes: key -> { name, wood, stone, ember, blurb }
  recipes: {
    1: { name: 'Campfire', wood: 5, stone: 3, ember: 0, blurb: 'Light that wolves fear. Heals you nearby.' },
    2: { name: 'Torch', wood: 2, stone: 0, ember: 1, blurb: 'A small light to plant in the dark.' },
    3: { name: 'Spike Trap', wood: 4, stone: 2, ember: 0, blurb: 'Wounds wolves that step on it.' },
  },
};

// Phase of the day for a t in [0, 1): dawn, day, dusk or night.
export function dayPhase(t) {
  if (t < CONFIG.dawnEnd) return 'dawn';
  if (t < CONFIG.dayEnd) return 'day';
  if (t < CONFIG.duskEnd) return 'dusk';
  return 'night';
}

// 0 = full daylight, 1 = full night darkness.
export function darkness(t) {
  if (t < CONFIG.dawnEnd) return 0.55 * (1 - t / CONFIG.dawnEnd);
  if (t < CONFIG.dayEnd) return 0;
  if (t < CONFIG.duskEnd) return 0.85 * ((t - CONFIG.dayEnd) / (CONFIG.duskEnd - CONFIG.dayEnd));
  if (t < 0.96) return 0.85;
  return 0.85 * (1 - (t - 0.96) / 0.04) + 0.55 * ((t - 0.96) / 0.04);
}

// Human label for the clock, e.g. "Day 2 · Night".
export function clockLabel(day, t) {
  const phase = dayPhase(t);
  const name = phase === 'dawn' ? 'Dawn' : phase === 'day' ? 'Day' : phase === 'dusk' ? 'Dusk' : 'Night';
  return `Day ${day} · ${name}`;
}
