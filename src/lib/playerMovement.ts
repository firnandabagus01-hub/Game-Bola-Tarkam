/**
 * Resolves the facing vector used by the character rig.
 * Prefer actual planar travel while momentum is present; use movement intent only
 * near standstill so a player can turn before accelerating in the new direction.
 */
export interface FacingDirection {
  x: number;
  z: number;
}

export function resolveFacingDirection(
  velocityX: number,
  velocityZ: number,
  intentX: number,
  intentZ: number,
  minTravelSpeed = 0.65,
): FacingDirection | null {
  if (![velocityX, velocityZ, intentX, intentZ, minTravelSpeed].every(Number.isFinite) || minTravelSpeed < 0) {
    return null;
  }

  const velocityLength = Math.hypot(velocityX, velocityZ);
  if (velocityLength > minTravelSpeed) {
    return { x: velocityX / velocityLength, z: velocityZ / velocityLength };
  }

  const intentLength = Math.hypot(intentX, intentZ);
  if (intentLength <= 0.1) return null;
  return { x: intentX / intentLength, z: intentZ / intentLength };
}
