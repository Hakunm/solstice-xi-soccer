// Player stamina economy: sprinting, pressing & tackles drain; positional pacing recovers.

export const STAMINA = { max: 100, sprintDrainPerSec: 25, pressDrainPerSec: 14, tackleCost: 15, idleRecoverPerSec: 17, jogRecoverPerSec: 8, exhaustedThreshold: 18 };
export const createStaminaState = () => ({ value: STAMINA.max, exhausted: false, breathTimer: 0 });
export function spendTackleStamina(p) { p.stamina = Math.max(0, p.stamina - STAMINA.tackleCost); if (p.stamina <= STAMINA.exhaustedThreshold) p.exhausted = true; }

export function updatePlayerStamina(p, { sprinting, pressing, movingSpeed }, dt) {
  if (sprinting && movingSpeed > 40 && p.stamina > 2 && !p.exhausted) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrainPerSec * dt);
    if (p.stamina <= 4) p.exhausted = true;
  } else if (pressing && movingSpeed > 50) {
    p.stamina = Math.max(0, p.stamina - STAMINA.pressDrainPerSec * dt);
    if (p.stamina <= STAMINA.exhaustedThreshold * 0.6) p.exhausted = true;
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + (movingSpeed < 25 ? STAMINA.idleRecoverPerSec : STAMINA.jogRecoverPerSec) * dt);
    if (p.exhausted && p.stamina >= STAMINA.exhaustedThreshold + 12) p.exhausted = false;
  }
  p.breathTimer = p.stamina < 32 ? p.breathTimer + dt : 0;
}

export const staminaSpeedFactor = (p) => (p.exhausted ? 0.72 : 0.78 + 0.22 * Math.sqrt(Math.max(0, p.stamina / STAMINA.max)));
export const staminaAccuracyPenalty = (p) => (p.stamina / STAMINA.max > 0.35 ? 0 : (0.35 - p.stamina / STAMINA.max) * 0.42);
