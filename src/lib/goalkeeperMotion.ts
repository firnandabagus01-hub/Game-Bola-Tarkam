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


/**
 * World-space lateral translation for a keeper's push-off and recovery.
 * The torso should travel toward the shot instead of rotating around planted feet.
 */
export function getKeeperDiveLateralOffset(
  diveProgress: number,
  recoveryProgress: number,
  direction: number,
  distance = 0.78
): number {
  if (!Number.isFinite(direction) || direction === 0) return 0;
  const safeDistance = Number.isFinite(distance) ? Math.max(0, distance) : 0.78;
  const clamp01 = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const smooth = (value: number) => value * value * (3 - 2 * value);
  const recovery = clamp01(recoveryProgress);
  const travel = recovery > 0
    ? smooth(recovery)
    : smooth(clamp01(diveProgress));
  return Math.sign(direction) * safeDistance * travel;
}

/** Small body roll accompanies the lateral leap; it must not look like a foot-pivot fall. */
export function getKeeperDiveBodyRoll(
  diveProgress: number,
  recoveryProgress: number,
  direction: number
): number {
  if (!Number.isFinite(direction) || direction === 0) return 0;
  const clamp01 = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const recovery = clamp01(recoveryProgress);
  if (recovery > 0) return -Math.sign(direction) * 0.1 * recovery;
  const progress = clamp01(diveProgress);
  if (progress <= 0 || progress >= 1) return 0;
  return -Math.sign(direction) * 0.34 * Math.sin(progress * Math.PI);
}
