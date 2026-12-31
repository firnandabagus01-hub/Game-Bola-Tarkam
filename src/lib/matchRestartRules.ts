export interface RestartPoint {
  x: number;
  z: number;
}

export const KICKOFF_OPPONENT_RADIUS = 9.15;
export const FREE_KICK_WALL_DISTANCE = 9.15;
export const POSSESSION_CHALLENGE_TIME = 0.12;

/** Human-controlled kickoff waits for an explicit pass input; CPU kickoff may proceed automatically. */
export function shouldWaitForManualKickoff(kickoffTeam: 0 | 1, controlledTeam: 0 | 1 = 0): boolean {
  return kickoffTeam === controlledTeam;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export function getKickoffTakerPosition(team: 0 | 1): RestartPoint {
  return { x: team === 0 ? -0.72 : 0.72, z: 0 };
}

export function getKickoffReceiverPosition(team: 0 | 1): RestartPoint {
  // Official rule: every teammate stays in their own half until kickoff is struck.
  const ownSide = team === 0 ? -1 : 1;
  return { x: ownSide * 2.25, z: 1.55 };
}

export function moveKickoffOpponentOutsideCircle(
  x: number,
  z: number,
  kickoffTeam: 0 | 1,
  radius = KICKOFF_OPPONENT_RADIUS
): RestartPoint {
  // Opponents must stay strictly inside THEIR own half AND outside the centre circle!
  const oppSign = kickoffTeam === 0 ? 1 : -1;
  let rx = oppSign > 0 ? Math.max(1.2, x) : Math.min(-1.2, x);
  let rz = z;
  const distance = Math.hypot(rx, rz);
  if (distance >= radius) return { x: rx, z: rz };
  if (distance > 0.01) {
    rx = (rx / distance) * radius;
    rz = (rz / distance) * radius;
    if (oppSign > 0 && rx < 1.2) {
      rx = 1.2;
      rz = Math.sign(rz || 1) * Math.sqrt(Math.max(0, radius * radius - rx * rx));
    } else if (oppSign < 0 && rx > -1.2) {
      rx = -1.2;
      rz = Math.sign(rz || 1) * Math.sqrt(Math.max(0, radius * radius - rx * rx));
    }
    return { x: rx, z: rz };
  }
  return { x: oppSign * radius, z: 0 };
}

export function getFreeKickTakerPosition(
  spot: RestartPoint,
  goalDirection: RestartPoint,
  pitchHalfLength: number,
  pitchHalfWidth: number
): RestartPoint {
  return {
    x: clamp(spot.x - goalDirection.x * 1.35, -pitchHalfLength + 0.65, pitchHalfLength - 0.65),
    z: clamp(spot.z - goalDirection.z * 1.35, -pitchHalfWidth + 0.65, pitchHalfWidth - 0.65),
  };
}

export function getFreeKickReceiverPosition(
  spot: RestartPoint,
  goalDirection: RestartPoint,
  pitchHalfLength: number,
  pitchHalfWidth: number
): RestartPoint {
  // Target well past the 9.15m wall toward the penalty box / far post for lofted delivery!
  const lateral = { x: -goalDirection.z, z: goalDirection.x };
  return {
    x: clamp(spot.x + goalDirection.x * 14.5 + lateral.x * 2.8, -pitchHalfLength + 4.0, pitchHalfLength - 4.0),
    z: clamp(spot.z + goalDirection.z * 14.5 + lateral.z * 2.8, -pitchHalfWidth + 2.5, pitchHalfWidth - 2.5),
  };
}

/**
 * Places a compact defensive wall at the regulation 9.15 m distance.
 * Near the goal line, the wall angle opens sideways just enough to stay on
 * the pitch while preserving the required distance from the ball.
 */
export function getFreeKickWallPositions(
  spot: RestartPoint,
  goalDirection: RestartPoint,
  count: number,
  pitchHalfLength: number,
  pitchHalfWidth: number,
): RestartPoint[] {
  const wallCount = Math.max(0, Math.floor(count));
  if (wallCount === 0) return [];
  const baseLength = Math.hypot(goalDirection.x, goalDirection.z) || 1;
  const gx = goalDirection.x / baseLength;
  const gz = goalDirection.z / baseLength;
  const preferredSigns = spot.z >= 0 ? [-1, 1] : [1, -1];
  const halfSpan = ((wallCount - 1) * 0.92) / 2;
  const margin = 0.72;
  let center: RestartPoint | null = null;
  let wallDir: RestartPoint = { x: gx, z: gz };

  for (let step = 0; step <= 78 && !center; step++) {
    const angle = (step / 78) * 1.55;
    for (const sign of preferredSigns) {
      const c = Math.cos(angle);
      const s = Math.sin(angle) * sign;
      const dx = gx * c - gz * s;
      const dz = gz * c + gx * s;
      const candidate = {
        x: spot.x + dx * FREE_KICK_WALL_DISTANCE,
        z: spot.z + dz * FREE_KICK_WALL_DISTANCE,
      };
      const lateral = { x: -dz, z: dx };
      const first = {
        x: candidate.x - lateral.x * halfSpan,
        z: candidate.z - lateral.z * halfSpan,
      };
      const last = {
        x: candidate.x + lateral.x * halfSpan,
        z: candidate.z + lateral.z * halfSpan,
      };
      const inside = [candidate, first, last].every((p) =>
        p.x >= -pitchHalfLength + margin &&
        p.x <= pitchHalfLength - margin &&
        p.z >= -pitchHalfWidth + margin &&
        p.z <= pitchHalfWidth - margin
      );
      if (inside && dx * gx + dz * gz > 0.015) {
        center = candidate;
        wallDir = { x: dx, z: dz };
        break;
      }
    }
  }

  if (!center) return [];
  const lateral = { x: -wallDir.z, z: wallDir.x };
  return Array.from({ length: wallCount }, (_, index) => {
    const offset = (index - (wallCount - 1) / 2) * 0.92;
    return {
      x: center!.x + lateral.x * offset,
      z: center!.z + lateral.z * offset,
    };
  });
}

export function getFreeKickMarkingPosition(
  spot: RestartPoint,
  goalDirection: RestartPoint,
  index: number,
  pitchHalfLength: number,
  pitchHalfWidth: number,
): RestartPoint {
  const lateral = { x: -goalDirection.z, z: goalDirection.x };
  const side = index % 2 === 0 ? 1 : -1;
  const lane = 2.2 + Math.floor(index / 2) * 2.1;
  return {
    x: clamp(spot.x + goalDirection.x * 11.4 + lateral.x * lane * side, -pitchHalfLength + 0.8, pitchHalfLength - 0.8),
    z: clamp(spot.z + goalDirection.z * 11.4 + lateral.z * lane * side, -pitchHalfWidth + 0.8, pitchHalfWidth - 0.8),
  };
}

export function getFreeKickSupportPosition(
  spot: RestartPoint,
  goalDirection: RestartPoint,
  index: number,
  pitchHalfLength: number,
  pitchHalfWidth: number,
): RestartPoint {
  const lateral = { x: -goalDirection.z, z: goalDirection.x };
  const side = index % 2 === 0 ? 1 : -1;
  const lane = 3.5 + Math.floor(index / 2) * 2.2;
  return {
    x: clamp(spot.x - goalDirection.x * 3.0 + lateral.x * lane * side, -pitchHalfLength + 0.8, pitchHalfLength - 0.8),
    z: clamp(spot.z - goalDirection.z * 3.0 + lateral.z * lane * side, -pitchHalfWidth + 0.8, pitchHalfWidth - 0.8),
  };
}

/** Progress a genuine body-to-body possession contest over a few frames. */
export function advancePossessionChallenge(
  current: number,
  deltaSeconds: number,
  eligible: boolean,
  requiredSeconds = POSSESSION_CHALLENGE_TIME,
): number {
  if (
    !Number.isFinite(current) ||
    !Number.isFinite(deltaSeconds) ||
    !Number.isFinite(requiredSeconds) ||
    deltaSeconds <= 0 ||
    requiredSeconds <= 0
  ) return 0;
  const safeRequired = requiredSeconds;
  const safeCurrent = clamp(current, 0, safeRequired);
  if (eligible) return Math.min(safeRequired, safeCurrent + Math.min(deltaSeconds, 0.05));
  return Math.max(0, safeCurrent - deltaSeconds * 2.8);
}

export function isRecklessSlideFoul(
  behindFacingDot: number,
  slideSpeed: number,
  targetHasBall: boolean,
  ballDistance: number,
  gotBallFirst = false,
): boolean {
  if (![behindFacingDot, slideSpeed, ballDistance].every(Number.isFinite)) return false;
  if (gotBallFirst) return false;
  // Require a clearly rearward, high-speed reckless lunge into a player actively on/over the ball.
  const lateOrDangerous = behindFacingDot < -0.68 && slideSpeed >= 7.8;
  return lateOrDangerous && (targetHasBall || ballDistance <= 0.95);
}
