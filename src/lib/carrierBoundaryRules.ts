export interface CarrierBoundaryRestart {
  kind: 'THROW_IN' | 'CORNER';
  team: 0 | 1;
}

/**
 * Resolves a live ball carrier crossing the pitch markings.
 * A touchline crossing gives the throw-in to the opponents. An endline
 * crossing outside the goal mouth gives the corner to the carrier's team.
 * Goal-mouth crossings are deliberately left to the goal-scoring resolver.
 */
export function getCarrierBoundaryRestart(
  carrierTeam: 0 | 1,
  x: number,
  z: number,
  pitchHalfLength: number,
  pitchHalfWidth: number,
  goalHalfWidth: number,
  ballRadius = 0.25,
): CarrierBoundaryRestart | null {
  if (![x, z, pitchHalfLength, pitchHalfWidth, goalHalfWidth, ballRadius].every(Number.isFinite)) {
    return null;
  }
  if (pitchHalfLength <= 0 || pitchHalfWidth <= 0 || goalHalfWidth <= 0 || ballRadius < 0) {
    return null;
  }
  if (Math.abs(z) > pitchHalfWidth + ballRadius) {
    return { kind: 'THROW_IN', team: carrierTeam === 0 ? 1 : 0 };
  }
  if (
    Math.abs(x) > pitchHalfLength + ballRadius &&
    Math.abs(z) >= goalHalfWidth
  ) {
    return { kind: 'CORNER', team: carrierTeam };
  }
  return null;
}
