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

/**
 * Forward run-ahead distance for a through ball, based on the pass mode.
 * Keep receiver selection and final kick targeting on the same lead distance.
 */
export function getThroughPassAimLead(passDistance: number, accurate: boolean): number {
  if (!Number.isFinite(passDistance) || passDistance < 0) return 0;
  return accurate
    ? Math.max(1.8, Math.min(3.2, 1.25 + passDistance * 0.045))
    : Math.max(3.2, Math.min(6.8, 3.2 + passDistance * 0.12));
}
