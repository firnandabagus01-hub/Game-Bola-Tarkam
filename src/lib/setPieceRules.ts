export interface RestartPoint { x: number; z: number }

export interface CornerRestartSetup {
  taker: RestartPoint;
  ball: RestartPoint;
  receiver: RestartPoint;
  attackingSupport: RestartPoint[];
  defendingOutfield: RestartPoint[];
  goalkeeper: RestartPoint;
}

/** Stable, separated positions for a corner on either end and either touchline. */
export function getCornerRestartSetup(
  team: 0 | 1,
  sideZ: -1 | 1,
  pitchHalfLength: number,
  pitchHalfWidth: number,
  attackingSupportCount: number,
  defendingOutfieldCount: number,
): CornerRestartSetup {
  const attackDir = team === 0 ? 1 : -1;
  const side = sideZ;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const point = (along: number, across: number): RestartPoint => ({
    x: clamp(attackDir * (pitchHalfLength - along), -pitchHalfLength + 0.65, pitchHalfLength - 0.65),
    z: clamp(side * across, -pitchHalfWidth + 0.65, pitchHalfWidth - 0.65),
  });
  const taker = point(0.58, pitchHalfWidth - 0.58);
  const ball = point(0.22, pitchHalfWidth - 0.22);
  const receiver = point(7.0, 0);
  const attackingSupport = Array.from({ length: Math.max(0, Math.floor(attackingSupportCount)) }, (_, i) => {
    const lane = i % 2 === 0 ? -1 : 1;
    const depth = 4.2 + Math.floor(i / 2) * 2.2;
    const width = 3.2 + Math.floor(i / 2) * 3.2;
    return point(depth, lane * width);
  });
  const defendingOutfield = Array.from({ length: Math.max(0, Math.floor(defendingOutfieldCount)) }, (_, i) => {
    const lane = i % 2 === 0 ? -1 : 1;
    const depth = 2.8 + Math.floor(i / 2) * 2.0;
    const width = 2.0 + Math.floor(i / 2) * 3.0;
    return point(depth, lane * width);
  });
  return {
    taker,
    ball,
    receiver,
    attackingSupport,
    defendingOutfield,
    goalkeeper: point(1.05, 0),
  };
}

/** A penalty is saved when the keeper reads the chosen side; a small miss chance remains. */
export function resolvePenaltyAttempt(
  shotDirection: number,
  keeperDirection: number,
  missRoll: number,
  missChance = 0.08,
): boolean {
  if (![shotDirection, keeperDirection, missRoll, missChance].every(Number.isFinite)) return false;
  if (!Number.isInteger(shotDirection) || !Number.isInteger(keeperDirection) ||
    shotDirection < 0 || shotDirection > 2 || keeperDirection < 0 || keeperDirection > 2 ||
    missRoll < 0 || missRoll > 1 || missChance < 0 || missChance > 1) return false;
  return shotDirection !== keeperDirection && missRoll >= Math.max(0, Math.min(1, missChance));
}

/** A foul by a defender inside the attacking team's penalty area awards a penalty. */
export function isPenaltyAreaFoul(
  attackingTeam: 0 | 1,
  x: number,
  z: number,
  pitchHalfLength: number,
  penaltyDepth = 11,
  penaltyHalfWidth = 9.16,
): boolean {
  if (![x, z, pitchHalfLength, penaltyDepth, penaltyHalfWidth].every(Number.isFinite)) return false;
  const attackDir = attackingTeam === 0 ? 1 : -1;
  const distanceFromGoalLine = pitchHalfLength - attackDir * x;
  return distanceFromGoalLine >= 0 && distanceFromGoalLine <= penaltyDepth && Math.abs(z) <= penaltyHalfWidth;
}

export function getPenaltySpot(attackingTeam: 0 | 1, pitchHalfLength: number): RestartPoint {
  return { x: (attackingTeam === 0 ? 1 : -1) * (pitchHalfLength - 11), z: 0 };
}

/** Stop a shootout as soon as the trailing side cannot catch up; sudden death ends only after a complete pair. */
export function isPenaltyShootoutDecided(score: readonly [number, number], shotsTaken: number): boolean {
  if (!score.every((value) => Number.isInteger(value) && value >= 0) ||
    !Number.isInteger(shotsTaken) || shotsTaken < 0) return false;
  const [home, away] = score;
  if (shotsTaken < 10) {
    const homeRemaining = 5 - Math.ceil(shotsTaken / 2);
    const awayRemaining = 5 - Math.floor(shotsTaken / 2);
    return home > away + awayRemaining || away > home + homeRemaining;
  }
  return shotsTaken % 2 === 0 && home !== away;
}
