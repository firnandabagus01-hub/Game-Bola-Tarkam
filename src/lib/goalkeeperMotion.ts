/**
 * Vertical torso offset during a goalkeeper's lateral dive.
 * The body compresses toward the pitch; save height is supplied by arm reach.
 * Inputs are clamped so malformed animation values cannot lift the keeper.
 */
export function getGroundedKeeperDiveOffset(
  extension: number,
  highReach: number,
  baseDrop = 0.045,
  reachDrop = 0.025
): number {
  const safeExtension = Number.isFinite(extension) ? Math.max(0, Math.min(1, extension)) : 0;
  const safeReach = Number.isFinite(highReach) ? Math.max(0, Math.min(1, highReach)) : 0;
  const safeBase = Number.isFinite(baseDrop) ? Math.max(0, baseDrop) : 0.045;
  const safeReachDrop = Number.isFinite(reachDrop) ? Math.max(0, reachDrop) : 0.025;
  const compression = safeExtension * (safeBase + safeReach * safeReachDrop);

  // Return a canonical positive zero at rest (not JavaScript's -0).
  return compression > 0 ? -compression : 0;
}
