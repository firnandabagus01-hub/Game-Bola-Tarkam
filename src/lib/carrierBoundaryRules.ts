export interface CarrierBoundaryRestart {
  kind: 'THROW_IN' | 'CORNER' | 'GOAL_KICK';
  team: 0 | 1;
}

/**
 * Resolves a live ball carrier crossing the pitch markings using last-touch rules.
 * Team 0 attacks +X; team 1 attacks -X. A defending-side last touch over its
 * own endline awards a corner to the opponents; an attacking-side last touch
 * awards a goal kick to the defending team. Goal-mouth crossings are handled
 * by the goal resolver.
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
  if (Math.abs(x) > pitchHalfLength + ballRadius && Math.abs(z) >= goalHalfWidth) {
    const defendingTeam: 0 | 1 = x > 0 ? 1 : 0;
    return carrierTeam === defendingTeam
      ? { kind: 'CORNER', team: defendingTeam === 0 ? 1 : 0 }
      : { kind: 'GOAL_KICK', team: defendingTeam };
  }
  return null;
}
