/**
 * Fair loose-ball trapping and possession challenge rules.
 * A fast pass may be intercepted by a defender only when they face the ball;
 * the intended receiver keeps priority and slow loose balls remain playable.
 */
export function getBallTrapRadius(
  isIntendedReceiver: boolean,
  isFastBall: boolean,
  ballHeight = 0
): number {
  const baseRadius = isIntendedReceiver ? 1.02 : isFastBall ? 0.56 : 0.76;
  if (!Number.isFinite(ballHeight) || ballHeight < 0) return baseRadius;
  // High balls need a real step/jump into the control zone; do not let the
  // receiver claim them from the same generous ground-ball distance.
  if (ballHeight >= 1.55) return baseRadius * 0.84;
  if (ballHeight >= 1.05) return baseRadius * 0.93;
  return baseRadius;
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
  if (!isFastBall) return true;
  // Intended receivers may cushion a fast pass from the side, but cannot magnetically
  // absorb it while facing completely away from the incoming ball.
  return facingBallDot > (isIntendedReceiver ? -0.25 : 0.35);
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
