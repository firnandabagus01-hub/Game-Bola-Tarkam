export const MAX_ACTIVE_OFF_BALL_OFFSET = 5.2;

export interface OffBallCallInput {
  isSameTeamAttacking: boolean;
  isBallCarrier: boolean;
  isKeeper: boolean;
  isAvailable: boolean;
  distanceToCarrier: number;
  forwardGain: number;
  nearestOpponentDist: number;
  laneBlocked: boolean;
}

/**
 * Determines whether an off-ball teammate is open in a useful receiving space
 * and should actively wave / call for a pass from the ball carrier.
 */
export function evaluateTeammateCallForBall(input: OffBallCallInput): boolean {
  if (!input.isSameTeamAttacking || input.isBallCarrier || input.isKeeper || !input.isAvailable) {
    return false;
  }
  if (![input.distanceToCarrier, input.forwardGain, input.nearestOpponentDist].every(Number.isFinite)) {
    return false;
  }
  if (input.distanceToCarrier < 3.6 || input.distanceToCarrier > 26.0) return false;
  if (input.forwardGain < -3.2) return false;
  if (input.nearestOpponentDist < 2.65) return false;
  return !input.laneBlocked;
}

export interface ActiveRunInput {
  role: 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER';
  attackDir: 1 | -1;
  time: number;
  playerId: number;
  playerX: number;
  playerZ: number;
  carrierX: number;
  carrierZ: number;
  nearestOppX: number;
  nearestOppZ: number;
  nearestOppDist: number;
  laneBlocked: boolean;
}

export interface ActiveRunOffset {
  dx: number;
  dz: number;
  urgentRun: boolean;
}

/**
 * Computes an active unmarking + dynamic check-in/darting offset so attacking
 * teammates continually open passing lanes and ask for the ball instead of
 * stopping statically on their anchor coordinate.
 */
export function computeActiveOffBallOffset(input: ActiveRunInput): ActiveRunOffset {
  if (input.role === 'KEEPER') {
    return { dx: 0, dz: 0, urgentRun: false };
  }
  const numericInputs = [
    input.time, input.playerId, input.playerX, input.playerZ,
    input.carrierX, input.carrierZ, input.nearestOppX, input.nearestOppZ,
    input.nearestOppDist,
  ];
  if (!numericInputs.every(Number.isFinite)) {
    return { dx: 0, dz: 0, urgentRun: false };
  }

  const phase = input.time * 1.35 + input.playerId * 1.91;
  const rhythmX = Math.sin(phase);
  const rhythmZ = Math.cos(phase * 0.85);

  let dx = 0;
  let dz = 0;
  let urgentRun = false;

  // Dynamic role-based movement so players never freeze at a single spot.
  if (input.role === 'STRIKER') {
    dx += input.attackDir * (1.2 + Math.max(0, rhythmX) * 2.8);
    dz += rhythmZ * 2.4;
    urgentRun = rhythmX > 0.45;
  } else if (input.role === 'WINGER') {
    dx += input.attackDir * (0.9 + rhythmX * 2.5);
    dz += rhythmZ * 1.6;
    urgentRun = rhythmX > 0.35;
  } else if (input.role === 'MIDFIELDER') {
    // Alternate checking toward the carrier for a quick 1-2 and pushing forward.
    dx += input.attackDir * (rhythmX * 2.2);
    dz += rhythmZ * 2.6;
  } else {
    // Defender offers gentle lateral recycling angles behind the ball.
    dx += input.attackDir * (rhythmX * 1.1);
    dz += rhythmZ * 2.0;
  }

  // Peel away from the closest marker when shadowed.
  const opponentDistance = Math.max(0, input.nearestOppDist);
  if (opponentDistance < 4.6) {
    const awayX = input.playerX - input.nearestOppX;
    const awayZ = input.playerZ - input.nearestOppZ;
    const len = Math.hypot(awayX, awayZ) || 1;
    const strength = ((4.6 - opponentDistance) / 4.6) * 3.4;
    dx += (awayX / len) * strength;
    dz += (awayZ / len) * strength;
    urgentRun = true;
  }

  // If a defender stands on the passing lane from the carrier, shift sideways
  // perpendicular to the lane so the teammate actively shows for the pass.
  if (input.laneBlocked) {
    const toCarX = input.playerX - input.carrierX;
    const toCarZ = input.playerZ - input.carrierZ;
    const len = Math.hypot(toCarX, toCarZ) || 1;
    const perpX = -toCarZ / len;
    const perpZ = toCarX / len;
    const side = Math.sin(input.playerId * 2.13 + input.time * 0.45) >= 0 ? 1 : -1;
    dx += perpX * side * 3.6;
    dz += perpZ * side * 3.6;
    urgentRun = true;
  }

  // Combine all movement cues, then cap the final offset so overlapping
  // unmarking requests cannot send the support target abruptly across the pitch.
  const magnitude = Math.hypot(dx, dz);
  if (magnitude > MAX_ACTIVE_OFF_BALL_OFFSET) {
    const scale = MAX_ACTIVE_OFF_BALL_OFFSET / magnitude;
    dx *= scale;
    dz *= scale;
  }

  return { dx, dz, urgentRun };
}
