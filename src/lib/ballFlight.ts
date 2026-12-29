/** Shared gravity for all airborne ball motion, in pitch metres per second squared. */
export const BALL_GRAVITY = 9.81;

/**
 * Time until a ball reaches a target height on its descending trajectory.
 * Returns null when the height is unreachable or the inputs are invalid.
 */
export function getBallTimeToHeight(
  currentHeight: number,
  verticalVelocity: number,
  targetHeight: number,
  gravity = BALL_GRAVITY,
): number | null {
  if (![currentHeight, verticalVelocity, targetHeight, gravity].every(Number.isFinite) || gravity <= 0) return null;
  const discriminant = verticalVelocity * verticalVelocity + 2 * gravity * (currentHeight - targetHeight);
  if (discriminant < 0) return null;
  const time = (verticalVelocity + Math.sqrt(discriminant)) / gravity;
  return Number.isFinite(time) && time >= 0 ? time : null;
}
