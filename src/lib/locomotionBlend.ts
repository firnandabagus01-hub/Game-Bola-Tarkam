export interface LocomotionBlend {
  idle: number;
  walk: number;
  run: number;
}
function smoothstep(edge0: number, edge1: number, value: number): number {
  if (value <= edge0) return 0;
  if (value >= edge1) return 1;
  const t = (value - edge0) / (edge1 - edge0);
  return t * t * (3 - 2 * t);
}
/** Continuous idle/walk/run weights to avoid hard switches at speed thresholds. */
export function getLocomotionBlend(speed: number): LocomotionBlend {
  if (!Number.isFinite(speed) || speed <= 0) return { idle: 1, walk: 0, run: 0 };
  const safeSpeed = Math.max(0, speed);
  const walkIn = smoothstep(0.12, 1.05, safeSpeed);
  const runIn = smoothstep(3.0, 5.2, safeSpeed);
  const walk = walkIn * (1 - runIn);
  const run = runIn;
  return { idle: Math.max(0, 1 - walk - run), walk, run };
}
