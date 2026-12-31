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
 
/** Preferred skeletal clips for keeper saves. Never substitute a full-body roll:
 * the keeper's lateral dive is already driven by the procedural grounded pose. */
export function getKeeperSaveAnimationCandidates(): string[] {
  return [
    'Goalkeeper Save 01',
    'Goalkeeper_Save_01',
    'GoalkeeperSave01',
    'Goalkeeper Save',
    'Keeper_Save',
    'CharacterArmature|HitRecieve',
    'CharacterArmature|HitRecieve_2',
    'HitRecieve',
    'CharacterArmature|Idle',
    'Idle',
  ];
}

export function isKeeperSaveIdleFallback(clipName: string): boolean {
  return /idle/i.test(clipName);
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
  const standingReach = height > 1.5 ? 0.5 : 0.72;
  // Earlier commitment gives the keeper time to cover corners instead of reacting at the last instant.
  return time >= 0.025 && time <= 0.92 && speed >= 5.5 && offset > standingReach && offset <= 4.9;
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

/**
 * Parabolic airborne leap height (meters) for a diving goalkeeper so the feet
 * visibly leave the turf on mid/high saves and return flush on landing.
 */
export function getKeeperDiveArcHeight(
  diveProgress: number,
  ballHeightNorm: number
): number {
  if (!Number.isFinite(diveProgress)) return 0;
  const progress = Math.max(0, Math.min(1, diveProgress));
  if (progress <= 0 || progress >= 1) return 0;
  const safeHeight = Number.isFinite(ballHeightNorm) ? Math.max(0, Math.min(1, ballHeightNorm)) : 0.4;
  const peak = 0.38 + safeHeight * 0.48;
  return peak * Math.sin(progress * Math.PI);
}

export interface GoalkeeperInterceptInput {
  goalLineX: number;
  attackDir: 1 | -1;
  ballX: number;
  ballZ: number;
  opponentHasBall: boolean;
  looseBallInBox: boolean;
  goalHalfWidth: number;
  ballVelocityX?: number;
  ballVelocityZ?: number;
  predictionSeconds?: number;
}

export interface GoalkeeperInterceptResult {
  shouldRush: boolean;
  targetX: number;
  targetZ: number;
}

/**
 * Computes a composed sweeper-keeper intercept point: keepers hold their
 * goalmouth angle calmly and only rush out once danger enters close box range.
 */
export function getGoalkeeperInterceptTarget(
  input: GoalkeeperInterceptInput,
): GoalkeeperInterceptResult {
  const goalLineX = Number.isFinite(input.goalLineX) ? input.goalLineX : 0;
  const attackDir = input.attackDir === -1 ? -1 : 1;
  const { ballX, ballZ, opponentHasBall, looseBallInBox, goalHalfWidth } = input;
  if (
    !Number.isFinite(input.goalLineX) ||
    ![ballX, ballZ, goalHalfWidth].every(Number.isFinite)
  ) {
    // Never let malformed match coordinates propagate NaN into the keeper rig.
    return { shouldRush: false, targetX: goalLineX + attackDir * 1.4, targetZ: 0 };
  }
  const velocityX = Number.isFinite(input.ballVelocityX) ? input.ballVelocityX as number : 0;
  const velocityZ = Number.isFinite(input.ballVelocityZ) ? input.ballVelocityZ as number : 0;
  const horizon = Number.isFinite(input.predictionSeconds)
    ? Math.max(0, Math.min(0.72, input.predictionSeconds as number))
    : 0.48;
  // Predict a short, bounded future point so the keeper moves to the cross/
  // through-ball lane instead of chasing where the ball was last frame.
  const predictedBallX = ballX + Math.max(-28, Math.min(28, velocityX)) * horizon;
  const predictedBallZ = ballZ + Math.max(-28, Math.min(28, velocityZ)) * horizon;
  const distFromGoalLine = (predictedBallX - goalLineX) * attackDir;
  const maxWidth = Math.max(2, goalHalfWidth);
  const clampZ = (z: number, limit: number) => Math.max(-limit, Math.min(limit, z));

  if (looseBallInBox && distFromGoalLine >= -0.6 && distFromGoalLine <= 13.0 && Math.abs(predictedBallZ) <= maxWidth + 4.8) {
    return {
      shouldRush: true,
      targetX: goalLineX + attackDir * Math.max(0.45, Math.min(12.2, distFromGoalLine)),
      targetZ: clampZ(predictedBallZ, maxWidth + 4.2),
    };
  }

  if (opponentHasBall && distFromGoalLine >= -0.6 && distFromGoalLine <= 12.8 && Math.abs(predictedBallZ) <= maxWidth + 4.4) {
    // Smart sweeper angle narrowing: step out smoothly to cut down 1v1 shooting angles.
    const rushDepth = Math.max(0.75, Math.min(8.0, distFromGoalLine * 0.72));
    const ratio = distFromGoalLine > 0.2 ? Math.max(0, Math.min(1, rushDepth / distFromGoalLine)) : 1;
    return {
      shouldRush: true,
      targetX: goalLineX + attackDir * rushDepth,
      targetZ: clampZ(predictedBallZ * ratio, maxWidth + 2.4),
    };
  }

  return {
    shouldRush: false,
    targetX: goalLineX + attackDir * 1.35,
    targetZ: clampZ(predictedBallZ * 0.65, Math.max(0.6, maxWidth - 0.55)),
  };
}


