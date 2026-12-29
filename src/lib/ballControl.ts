/**
 * Fair loose-ball trapping and possession challenge rules.
 * A fast pass may be intercepted by a defender only when they face the ball;
 * the intended receiver keeps priority and slow loose balls remain playable.
 */
export function getBallTrapRadius(isIntendedReceiver: boolean, isFastBall: boolean): number {
  if (isIntendedReceiver) return 1.02;
  return isFastBall ? 0.56 : 0.76;
}

export function canTrapBall(
  distance: number,
  trapRadius: number,
  isFastBall: boolean,
  facingBallDot: number,
  isIntendedReceiver: boolean
): boolean {
  if (!Number.isFinite(distance) || !Number.isFinite(trapRadius) || distance < 0 || trapRadius < 0) return false;
  if (distance > trapRadius) return false;
  return isIntendedReceiver || !isFastBall || facingBallDot > 0.35;
}

/**
 * A standing possession challenge must look intentional: close enough to make
 * contact and the challenger must be oriented toward the ball carrier.
 * Slide tackles use their own reach/foul rules and do not pass through here.
 */
export function canChallengeForPossession(
  distance: number,
  facingCarrierDot: number,
  lockTimer: number
): boolean {
  if (
    !Number.isFinite(distance) ||
    !Number.isFinite(facingCarrierDot) ||
    !Number.isFinite(lockTimer) ||
    distance < 0 ||
    lockTimer > 0
  ) return false;
  return distance <= 0.94 && facingCarrierDot > 0.18;
}
