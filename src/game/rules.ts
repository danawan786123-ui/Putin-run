export const MAX_LIVES = 3;
export const BASE_SPEED = 14.5;
export const SPEED_STEP = 1.85;
export const MAX_SPEED = 32;
export const BOSS_INTERVAL = 1500;
export const BOSS_DURATION = 11.5;

export function clampLane(lane: number, delta: number): number {
  return Math.max(0, Math.min(2, lane + delta));
}

export function computeSpeedLevel(score: number): number {
  return Math.floor(Math.max(0, score) / 500) + 1;
}

export function computeTargetSpeed(speedLevel: number, bossActive: boolean): number {
  return Math.min(
    MAX_SPEED,
    BASE_SPEED + (Math.max(1, speedLevel) - 1) * SPEED_STEP + (bossActive ? 3.2 : 0),
  );
}

export interface VerticalHitBox {
  minY: number;
  maxY: number;
  halfX: number;
  halfZ: number;
}

export function checkObstacleOverlap(
  heroX: number,
  heroMinY: number,
  heroMaxY: number,
  heroHalfX: number,
  obsX: number,
  obsZ: number,
  box: VerticalHitBox,
): boolean {
  const dz = Math.abs(obsZ);
  const dx = Math.abs(obsX - heroX);
  if (dz >= box.halfZ + 0.34 || dx >= box.halfX + heroHalfX * 0.7) {
    return false;
  }
  return heroMaxY > box.minY + 0.12 && heroMinY < box.maxY - 0.12;
}

export function getHeroMaxY(heroY: number, isSliding: boolean): number {
  return heroY + (isSliding ? 0.86 : 1.9);
}

export function shouldTriggerBoss(
  score: number,
  nextBossScore: number,
  bossActive: boolean,
): boolean {
  return !bossActive && score >= nextBossScore;
}
