export interface PlayerSeparationCorrection {
  aDx: number;
  aDz: number;
  bDx: number;
  bDz: number;
}

/**
 * Split a 2D body-overlap correction evenly between two players.
 * Exact overlaps use a stable ID-derived direction, avoiding horizontal-only
 * shoves and frame-to-frame randomness.
 */
export function getPlayerSeparationCorrection(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  aId: number,
  bId: number,
  minDistance = 0.88,
): PlayerSeparationCorrection | null {
  if (![ax, az, bx, bz, aId, bId, minDistance].every(Number.isFinite) || minDistance <= 0) {
    return null;
  }

  const dx = bx - ax;
  const dz = bz - az;
  const distanceSq = dx * dx + dz * dz;
  const minDistanceSq = minDistance * minDistance;
  if (!Number.isFinite(distanceSq) || distanceSq >= minDistanceSq) return null;

  const distance = Math.sqrt(distanceSq);
  let nx: number;
  let nz: number;
  if (distance > 0.01) {
    nx = dx / distance;
    nz = dz / distance;
  } else {
    const lowId = Math.min(aId, bId);
    const highId = Math.max(aId, bId);
    const seed = (Math.imul((lowId | 0) + 1, 73856093) ^ Math.imul((highId | 0) + 1, 19349663)) >>> 0;
    const angle = (seed / 0x100000000) * Math.PI * 2;
    const order = aId <= bId ? 1 : -1;
    nx = Math.cos(angle) * order;
    nz = Math.sin(angle) * order;
  }

  const push = (minDistance - distance) * 0.5;
  return {
    aDx: -nx * push,
    aDz: -nz * push,
    bDx: nx * push,
    bDz: nz * push,
  };
}
