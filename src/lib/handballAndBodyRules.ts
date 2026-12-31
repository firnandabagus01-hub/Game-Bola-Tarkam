import { isPenaltyAreaFoul } from './setPieceRules';

export type BodyControlPart = 'head' | 'chest' | 'thigh' | 'foot';

/**
 * Classifies which legal body part controls an incoming ball based on height.
 * Hands/arms are never legal for outfield players.
 */
export function classifyBodyControlPart(ballHeight: number): BodyControlPart {
  if (!Number.isFinite(ballHeight) || ballHeight < 0.55) return 'foot';
  if (ballHeight < 1.05) return 'thigh';
  if (ballHeight < 1.55) return 'chest';
  return 'head';
}

/**
 * Decides whether a goalkeeper can securely catch & hold an incoming shot
 * with both hands instead of parrying it away.
 */
export function shouldKeeperCatchShot(
  shotSpeed: number,
  lateralOffset: number,
  ballHeight: number
): boolean {
  if (![shotSpeed, lateralOffset, ballHeight].every(Number.isFinite)) return false;
  if (shotSpeed > 19.5) return false;
  if (Math.abs(lateralOffset) > 0.92) return false;
  if (ballHeight > 2.35) return false;
  return true;
}

export interface OutfieldHandballInput {
  isKeeper: boolean;
  ballHeight: number;
  distXZ: number;
  lateralOffset: number;
  ballSpeed: number;
  cooldownRemaining: number;
}

/**
 * Deterministic handball contact envelope for outfield players.
 *
 * This is a gameplay approximation of an arm-out contact: the ball must be
 * moving, at plausible arm/torso height, close enough to the player, and
 * outside the central chest corridor. It deliberately has no random roll:
 * identical physical situations always produce the same referee decision.
 * A hand/arm touch is not inferred from a central chest or lower-body contact.
 */
export function isOutfieldHandballContact(input: OutfieldHandballInput): boolean {
  const { isKeeper, ballHeight, distXZ, lateralOffset, ballSpeed, cooldownRemaining } = input;
  if (isKeeper) return false;
  if (![ballHeight, distXZ, lateralOffset, ballSpeed, cooldownRemaining].every(Number.isFinite)) {
    return false;
  }
  if (cooldownRemaining > 0 || ballSpeed < 6.0) return false;
  if (ballHeight < 0.78 || ballHeight > 1.48) return false;
  if (distXZ < 0.30 || distXZ > 0.64) return false;

  // The centerline is treated as legal torso/chest contact. Only a clear
  // lateral arm-span contact is eligible for a handball decision.
  return Math.abs(lateralOffset) >= 0.34;
}

/**
 * Returns true when a goalkeeper uses their hands outside their own penalty box.
 */
export function isKeeperHandlingOutsideBox(
  keeperTeam: 0 | 1,
  x: number,
  z: number,
  pitchHalfLength: number,
  penaltyDepth = 11,
  penaltyHalfWidth = 9.16
): boolean {
  if (![x, z, pitchHalfLength, penaltyDepth, penaltyHalfWidth].every(Number.isFinite)) {
    return false;
  }
  // The keeper's own penalty area ends at the goal line. Do not let a
  // keeper remain "inside" the box after carrying the ball behind that line.
  const ownGoalLineX = keeperTeam === 0 ? -pitchHalfLength : pitchHalfLength;
  const innerBoxEdgeX = keeperTeam === 0
    ? ownGoalLineX + penaltyDepth
    : ownGoalLineX - penaltyDepth;
  const withinGoalLine = keeperTeam === 0 ? x >= ownGoalLineX : x <= ownGoalLineX;
  const withinInnerEdge = keeperTeam === 0 ? x <= innerBoxEdgeX : x >= innerBoxEdgeX;
  const withinWidth = Math.abs(z) <= penaltyHalfWidth;
  return !(withinGoalLine && withinInnerEdge && withinWidth);
}

/**
 * Any handball or foul committed inside the defending team's penalty box awards a penalty;
 * anywhere else awards a free kick.
 */
export function getFoulRestartKind(
  defendingTeam: 0 | 1,
  x: number,
  z: number,
  pitchHalfLength: number,
  penaltyDepth = 11,
  penaltyHalfWidth = 9.16
): 'PENALTY' | 'FREE_KICK' {
  const attackingTeam: 0 | 1 = defendingTeam === 0 ? 1 : 0;
  return isPenaltyAreaFoul(attackingTeam, x, z, pitchHalfLength, penaltyDepth, penaltyHalfWidth)
    ? 'PENALTY'
    : 'FREE_KICK';
}

export interface GoalSeekingShotInput {
  ballX: number;
  ballZ: number;
  attackDir: 1 | -1;
  pitchHalfLength: number;
  goalHalfWidth: number;
  keeperZ: number;
  userAimX?: number;
  userAimZ?: number;
  /** Value in [-1, 1] for subtle realistic strike variance (may graze posts/just miss). */
  spread?: number;
}

/**
 * Computes a normalized horizontal shot direction that always targets the
 * opponent's goal mouth (biased toward the open corner or user's lateral aim),
 * with small natural variance so shots stay threatening instead of going wildly wide.
 */
export function computeGoalSeekingShotDirection(input: GoalSeekingShotInput): { x: number; z: number } {
  const {
    ballX,
    ballZ,
    attackDir,
    pitchHalfLength,
    goalHalfWidth,
    keeperZ,
    userAimX = 0,
    userAimZ = 0,
    spread = 0,
  } = input;

  const safeGoalX = attackDir * (pitchHalfLength + 0.25);
  const safeHalfW = Math.max(1.2, goalHalfWidth);
  const hasAim = Math.hypot(userAimX, userAimZ) > 0.2;
  const openCornerZ = keeperZ >= 0 ? -safeHalfW * 0.72 : safeHalfW * 0.72;

  let targetZ = openCornerZ;
  if (hasAim) {
    const aimLen = Math.hypot(userAimX, userAimZ);
    const normZ = userAimZ / aimLen;
    // Let the player pick left/right corner while keeping every shot locked toward the goal mouth.
    targetZ = Math.max(-safeHalfW * 0.92, Math.min(safeHalfW * 0.92, normZ * safeHalfW * 0.95));
  }

  // Subtle strike spread (±16% of goal half-width) lets shots occasionally kiss the post/just miss
  // while guaranteeing they never spray wildly toward the sideline.
  const clampedSpread = Math.max(-1, Math.min(1, spread));
  targetZ = Math.max(
    -safeHalfW * 1.12,
    Math.min(safeHalfW * 1.12, targetZ + clampedSpread * safeHalfW * 0.16)
  );

  const dx = safeGoalX - ballX;
  const dz = targetZ - ballZ;
  // Always move forward toward the opponent goal even if somehow right on the goal line.
  const forwardDx = dx * attackDir > 0.35 ? dx : attackDir * 1.0;
  const len = Math.hypot(forwardDx, dz) || 1;
  return { x: forwardDx / len, z: dz / len };
}
