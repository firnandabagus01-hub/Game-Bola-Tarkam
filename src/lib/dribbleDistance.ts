/** Count dribble travel only when the same player remains in control. */
export function getDribbleDistanceDelta(
  previousPlayerId: number,
  currentPlayerId: number,
  previousX: number,
  previousZ: number,
  currentX: number,
  currentZ: number,
  isActivelyDribbling: boolean,
): number {
  if (!isActivelyDribbling || previousPlayerId !== currentPlayerId) return 0;
  if (![previousX, previousZ, currentX, currentZ].every(Number.isFinite)) return 0;
  return Math.hypot(currentX - previousX, currentZ - previousZ);
}
