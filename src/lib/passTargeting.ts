/**
 * Minimum directional alignment for a teammate to claim an assisted pass.
 * A normal pass follows a tighter lane; a through ball allows a little more
 * lateral freedom because the receiver is being led into open space.
 */
export const getPassAimMinDot = (forThrough = false): number => forThrough ? 0.42 : 0.52;

export const isPassTargetInAimCone = (alignment: number, forThrough = false): boolean =>
  Number.isFinite(alignment) && alignment >= getPassAimMinDot(forThrough);


/** A receiver in a stun or slide animation cannot reliably respond to a pass. */
export const isAvailableToReceive = (stunTimer: number, slideTimer: number): boolean =>
  Number.isFinite(stunTimer) && Number.isFinite(slideTimer) && stunTimer <= 0 && slideTimer <= 0;
