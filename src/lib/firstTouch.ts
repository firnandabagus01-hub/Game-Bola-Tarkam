/** Smoothly settle a chest/thigh first touch from contact height to the ground. */
export function getFirstTouchSettleHeight(
  startHeight: number,
  elapsed: number,
  duration: number,
  groundHeight = 0.25,
): number {
  if (![startHeight, elapsed, duration, groundHeight].every(Number.isFinite)) return groundHeight;
  if (duration <= 0) return groundHeight;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const eased = t * t * (3 - 2 * t);
  return groundHeight + (Math.max(groundHeight, startHeight) - groundHeight) * (1 - eased);
}
