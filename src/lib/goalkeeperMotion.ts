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
 
export interface GoalkeeperShotThreat {
  timeToGoalLine: number;
  lateralOffset: number;
  ballHeight: number;
  planarSpeed: number;
}

/**
 * Deterministic keeper dive gate. A dive is reserved for a fast shot that is
 * outside the keeper's standing reach but still inside the goal mouth.
 * Avoiding per-frame randomness makes reactions consistent across frame rates.
 */
export function shouldGoalkeeperDiveAtShot(threat: GoalkeeperShotThreat): boolean {
  const values = [threat.timeToGoalLine, threat.lateralOffset, threat.ballHeight, threat.planarSpeed];
  if (!values.every(Number.isFinite)) return false;
  const time = threat.timeToGoalLine;
  const offset = Math.abs(threat.lateralOffset);
  const height = Math.max(0, threat.ballHeight);
  const speed = Math.max(0, threat.planarSpeed);
  const standingReach = height > 1.55 ? 0.72 : 1.05;
  return time >= 0.04 && time <= 0.82 && speed >= 8 && offset > standingReach && offset <= 4.55;
}
