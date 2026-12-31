export interface TeammateSpacingOffset {
  x: number;
  z: number;
}

export const MAX_TEAMMATE_SPACING_OFFSET = 3.4;

/** Limit accumulated teammate-repulsion so a crowded cluster cannot fling an AI target away. */
export function limitTeammateSpacingOffset(
  x: number,
  z: number,
  maxMagnitude = MAX_TEAMMATE_SPACING_OFFSET
): TeammateSpacingOffset {
  if (![x, z, maxMagnitude].every(Number.isFinite) || maxMagnitude <= 0) {
    return { x: 0, z: 0 };
  }
  const magnitude = Math.hypot(x, z);
  if (magnitude <= maxMagnitude || magnitude <= 1e-9) return { x, z };
  const scale = maxMagnitude / magnitude;
  return { x: x * scale, z: z * scale };
}
