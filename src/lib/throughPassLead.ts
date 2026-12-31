/**
 * Estimate how far a moving teammate will travel before a through ball arrives.
 * Longer passes allow more running time; the displacement cap prevents a fast
 * runner from being sent unrealistically far beyond their current lane.
 */
export function getThroughReceiverLead(velocityX: number, velocityZ: number, passDistance: number, maxLeadDistance = 4.4): { x: number; z: number } {
  if (![velocityX, velocityZ, passDistance, maxLeadDistance].every(Number.isFinite) || maxLeadDistance <= 0) return { x: 0, z: 0 };
  const leadTime = Math.max(0.22, Math.min(0.62, Math.max(0, passDistance) / 18 * 0.48));
  let x = velocityX * leadTime;
  let z = velocityZ * leadTime;
  const length = Math.hypot(x, z);
  if (length > maxLeadDistance) {
    const scale = maxLeadDistance / length;
    x *= scale;
    z *= scale;
  }
  return { x, z };
}
