/** A bicycle kick is only available when the ball is genuinely airborne and reachable. */
export const BICYCLE_KICK_MIN_BALL_HEIGHT = 0.72;
export const BICYCLE_KICK_MAX_DISTANCE = 2.1;

export function canPerformBicycleKick(ballHeight: number, playerBallDistance: number): boolean {
  return Number.isFinite(ballHeight) && Number.isFinite(playerBallDistance) &&
    ballHeight >= BICYCLE_KICK_MIN_BALL_HEIGHT &&
    playerBallDistance >= 0 && playerBallDistance <= BICYCLE_KICK_MAX_DISTANCE;
}
