/**
 * Minimum directional alignment for a teammate to claim an assisted pass.
 * A normal pass follows a tighter lane; a through ball allows a little more
 * lateral freedom because the receiver is being led into open space.
 */
export const getPassAimMinDot = (forThrough = false): number => forThrough ? 0.36 : 0.46;

export const isPassTargetInAimCone = (alignment: number, forThrough = false): boolean =>
  Number.isFinite(alignment) && alignment >= getPassAimMinDot(forThrough);

/** Secondary safe hemisphere cone used before treating a pass tap as having no teammate. */
export const isPassTargetInWideFallbackCone = (alignment: number): boolean =>
  Number.isFinite(alignment) && alignment >= 0.08;

/** A receiver in a stun or slide animation cannot reliably respond to a pass. */
export const isAvailableToReceive = (stunTimer: number, slideTimer: number): boolean =>
  Number.isFinite(stunTimer) && Number.isFinite(slideTimer) && stunTimer <= 0 && slideTimer <= 0;


/**
 * Lift a through ball over a defender when its chosen lane is blocked.
 * Accurate mode stays on the ground unless the user explicitly requests a lob.
 */
export const shouldLoftThroughPass = (
  forceLob: boolean,
  accurate: boolean,
  laneBlocked: boolean
): boolean => forceLob || (!accurate && laneBlocked);

/**
 * Resolve standard-pass height using the same priority as the final kick:
 * explicit low input wins, then explicit lob, then automatic distance/lane lift.
 */
export const shouldLoftStandardPass = (
  distance: number,
  laneBlocked: boolean,
  forceLob = false,
  forceLow = false
): boolean => {
  if (forceLow) return false;
  if (forceLob) return true;
  return Number.isFinite(distance) && (distance > 21.0 || laneBlocked);
};
