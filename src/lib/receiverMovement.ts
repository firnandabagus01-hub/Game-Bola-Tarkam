/**
 * Keep committed pass/throw receivers on one movement policy.
 * Sprint only when the interception point is far enough away and stamina remains.
 */
export function shouldSprintForBallReception(distance: number, stamina: number): boolean {
  if (!Number.isFinite(distance) || !Number.isFinite(stamina)) return false;
  return distance > 2.4 && stamina > 0.05;
}
