// Player stamina economy: sprinting, coordinated pressing, and tackles drain reserves
// while off-ball pacing and positional spacing recover energy to reward shaping moves.

export const STAMINA = {
  max: 100,
  sprintDrainPerSec: 25,
  pressDrainPerSec: 14,
  tackleCost: 15,
  idleRecoverPerSec: 17,
  jogRecoverPerSec: 8,
  exhaustedThreshold: 18,
};

export function createStaminaState() {
  return {
    value: STAMINA.max,
    exhausted: false,
    breathTimer: 0,
  };
}

export function spendTackleStamina(player) {
  player.stamina = Math.max(0, player.stamina - STAMINA.tackleCost);
  if (player.stamina <= STAMINA.exhaustedThreshold) {
    player.exhausted = true;
  }
}

export function updatePlayerStamina(player, opts, dt) {
  const { sprinting, pressing, movingSpeed } = opts;

  if (sprinting && movingSpeed > 40 && player.stamina > 2 && !player.exhausted) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrainPerSec * dt);
    if (player.stamina <= 4) {
      player.exhausted = true;
    }
  } else if (pressing && movingSpeed > 50) {
    player.stamina = Math.max(0, player.stamina - STAMINA.pressDrainPerSec * dt);
    if (player.stamina <= STAMINA.exhaustedThreshold * 0.6) {
      player.exhausted = true;
    }
  } else {
    const rate = movingSpeed < 25 ? STAMINA.idleRecoverPerSec : STAMINA.jogRecoverPerSec;
    player.stamina = Math.min(STAMINA.max, player.stamina + rate * dt);
    if (player.exhausted && player.stamina >= STAMINA.exhaustedThreshold + 12) {
      player.exhausted = false;
    }
  }

  player.breathTimer = player.stamina < 32 ? player.breathTimer + dt : 0;
}

export function staminaSpeedFactor(player) {
  const ratio = player.stamina / STAMINA.max;
  if (player.exhausted) return 0.72;
  return 0.78 + 0.22 * Math.sqrt(Math.max(0, ratio));
}

export function staminaAccuracyPenalty(player) {
  const ratio = player.stamina / STAMINA.max;
  return ratio > 0.35 ? 0 : (0.35 - ratio) * 0.42;
}
