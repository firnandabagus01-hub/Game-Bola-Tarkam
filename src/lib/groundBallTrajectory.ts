/**
 * Deterministic prediction helpers for rolling balls on the uneven village pitch.
 *
 * The integrator mirrors the live ground-physics order: advance position using
 * the current velocity, then apply local friction at the new surface position.
 * A fixed 120 Hz prediction step keeps results stable across render frame rates.
 */
export const getSurfaceGroundDrag = (x: number, z: number): number => {
  const surfaceWave = (
    Math.sin(x * 0.73 + z * 0.31) *
    Math.cos(z * 0.61 - x * 0.17) + 1
  ) * 0.5;
  return 1.18 + surfaceWave * 0.20;
};

export interface GroundBallPosition {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

const PREDICTION_STEP = 1 / 120;

export const predictGroundBallPosition = (
  startX: number,
  startZ: number,
  velocityX: number,
  velocityZ: number,
  time: number,
  step = PREDICTION_STEP
): GroundBallPosition => {
  let x = startX;
  let z = startZ;
  let vx = velocityX;
  let vz = velocityZ;
  let elapsed = 0;
  const safeTime = Math.max(0, time);
  const safeStep = Math.max(1 / 1000, step);

  while (elapsed < safeTime) {
    const dt = Math.min(safeStep, safeTime - elapsed);
    x += vx * dt;
    z += vz * dt;

    const friction = Math.max(0, 1 - getSurfaceGroundDrag(x, z) * dt);
    vx *= friction;
    vz *= friction;
    elapsed += dt;
  }

  return { x, z, vx, vz };
};

export const predictGroundBallFlightTime = (
  startX: number,
  startZ: number,
  directionX: number,
  directionZ: number,
  initialSpeed: number,
  targetDistance: number,
  maxTime = 1.8,
  step = PREDICTION_STEP
): number => {
  const safeDistance = Math.max(0, targetDistance);
  if (safeDistance <= 0.001) return 0.06;

  const directionLength = Math.hypot(directionX, directionZ);
  if (directionLength <= 0.001 || initialSpeed <= 0.05) return maxTime;

  let x = startX;
  let z = startZ;
  let vx = (directionX / directionLength) * initialSpeed;
  let vz = (directionZ / directionLength) * initialSpeed;
  let traveled = 0;
  let elapsed = 0;
  const safeStep = Math.max(1 / 1000, step);

  while (elapsed < maxTime) {
    const dt = Math.min(safeStep, maxTime - elapsed);
    const speed = Math.hypot(vx, vz);
    if (speed <= 0.05) break;

    const stepDistance = speed * dt;
    if (traveled + stepDistance >= safeDistance) {
      return Math.max(0.06, elapsed + (safeDistance - traveled) / speed);
    }

    x += vx * dt;
    z += vz * dt;
    traveled += stepDistance;

    const friction = Math.max(0, 1 - getSurfaceGroundDrag(x, z) * dt);
    vx *= friction;
    vz *= friction;
    elapsed += dt;
  }

  return maxTime;
};
