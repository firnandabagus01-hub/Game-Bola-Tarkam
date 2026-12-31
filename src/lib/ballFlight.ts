/** Shared gravity for all airborne ball motion, in pitch metres per second squared. */
export const BALL_GRAVITY = 9.81;

/**
 * Time until a ball reaches a target height on its descending trajectory.
 * Returns null when the height is unreachable or the inputs are invalid.
 */
export function getBallTimeToHeight(
  currentHeight: number,
  verticalVelocity: number,
  targetHeight: number,
  gravity = BALL_GRAVITY,
): number | null {
  if (![currentHeight, verticalVelocity, targetHeight, gravity].every(Number.isFinite) || gravity <= 0) return null;
  const discriminant = verticalVelocity * verticalVelocity + 2 * gravity * (currentHeight - targetHeight);
  if (discriminant < 0) return null;
  const time = (verticalVelocity + Math.sqrt(discriminant)) / gravity;
  return Number.isFinite(time) && time >= 0 ? time : null;
}

/** Project vertical ball position using the same gravity as the live integrator. */
export function getBallHeightAtTime(
  currentHeight: number,
  verticalVelocity: number,
  time: number,
  gravity = BALL_GRAVITY,
): number | null {
  if (![currentHeight, verticalVelocity, time, gravity].every(Number.isFinite) || time < 0 || gravity <= 0) return null;
  const height = currentHeight + verticalVelocity * time - 0.5 * gravity * time * time;
  return Number.isFinite(height) ? height : null;
}


import { getSurfaceGroundDrag } from './groundBallTrajectory';

export interface AirBallPosition { x: number; y?: number; z: number; vx: number; vy: number; vz: number; }

/** Mirrors live airborne gravity, quadratic drag and Magnus curve for AI interception. */
export function predictAirBallPosition(
  startX: number, startY: number, startZ: number,
  velocityX: number, velocityY: number, velocityZ: number, time: number,
  spinX = 0, spinY = 0, spinZ = 0, step = 1 / 120,
): AirBallPosition {
  let x = Number.isFinite(startX) ? startX : 0, y = Number.isFinite(startY) ? startY : 0;
  let z = Number.isFinite(startZ) ? startZ : 0, vx = Number.isFinite(velocityX) ? velocityX : 0;
  let vy = Number.isFinite(velocityY) ? velocityY : 0, vz = Number.isFinite(velocityZ) ? velocityZ : 0;
  let sx = Number.isFinite(spinX) ? spinX : 0, sy = Number.isFinite(spinY) ? spinY : 0;
  let sz = Number.isFinite(spinZ) ? spinZ : 0;
  const horizon = Number.isFinite(time) ? Math.max(0, Math.min(5, time)) : 0;
  const safeStep = Number.isFinite(step) ? Math.max(1 / 1000, Math.min(1 / 30, step)) : 1 / 120;
  for (let elapsed = 0; elapsed < horizon;) {
    const dt = Math.min(safeStep, horizon - elapsed);
    const speed = Math.hypot(vx, vy, vz);
    if (speed > 0.25 && sx * sx + sy * sy + sz * sz > 0.04) {
      const mx = sy * vz - sz * vy, mz = sx * vy - sy * vx;
      vx += mx * 0.068 * dt; vz += mz * 0.068 * dt;
      const decay = Math.exp(-0.72 * dt);
      sx *= decay; sy *= decay; sz *= decay;
    }
    if (speed > 0.1) {
      const drag = Math.max(0.5, 1 - 0.02 * speed * dt);
      vx *= drag; vz *= drag;
    }
    vy -= BALL_GRAVITY * dt;
    x += vx * dt; y += vy * dt; z += vz * dt;
    elapsed += dt;
  }
  return { x, z, vx, vy, vz };
}


/**
 * Predicts an airborne ball through its first and subsequent ground contacts.
 * Step order mirrors the live integrator: Magnus, air drag, gravity, movement,
 * then the uneven-pitch bounce/roll response and local ground friction.
 */
export function predictBallTrajectoryPosition(
  startX: number, startY: number, startZ: number,
  velocityX: number, velocityY: number, velocityZ: number, time: number,
  spinX = 0, spinY = 0, spinZ = 0, step = 1 / 120,
): AirBallPosition {
  let x = Number.isFinite(startX) ? startX : 0;
  let y = Number.isFinite(startY) ? startY : 0;
  let z = Number.isFinite(startZ) ? startZ : 0;
  let vx = Number.isFinite(velocityX) ? velocityX : 0;
  let vy = Number.isFinite(velocityY) ? velocityY : 0;
  let vz = Number.isFinite(velocityZ) ? velocityZ : 0;
  let sx = Number.isFinite(spinX) ? spinX : 0;
  let sy = Number.isFinite(spinY) ? spinY : 0;
  let sz = Number.isFinite(spinZ) ? spinZ : 0;
  const horizon = Number.isFinite(time) ? Math.max(0, Math.min(5, time)) : 0;
  const safeStep = Number.isFinite(step) ? Math.max(1 / 1000, Math.min(1 / 30, step)) : 1 / 120;
  const radius = 0.25;

  for (let elapsed = 0; elapsed < horizon;) {
    const dt = Math.min(safeStep, horizon - elapsed);
    const speed = Math.hypot(vx, vy, vz);
    if (speed > 0.25 && sx * sx + sy * sy + sz * sz > 0.04) {
      const mx = sy * vz - sz * vy;
      const mz = sx * vy - sy * vx;
      vx += mx * 0.068 * dt;
      vz += mz * 0.068 * dt;
      const decay = Math.exp(-0.72 * dt);
      sx *= decay;
      sy *= decay;
      sz *= decay;
    }
    if (speed > 0.1) {
      const drag = Math.max(0.5, 1 - 0.02 * speed * dt);
      vx *= drag;
      vz *= drag;
    }

    vy -= BALL_GRAVITY * dt;
    x += vx * dt;
    y += vy * dt;
    z += vz * dt;

    if (y < radius) {
      y = radius;
      const surfaceWave = (
        Math.sin(x * 0.73 + z * 0.31) *
        Math.cos(z * 0.61 - x * 0.17) + 1
      ) * 0.5;
      const localBounce = 0.49 + surfaceWave * 0.14;
      if (Math.abs(vy) > 0.85) {
        vy = -vy * localBounce;
        vx += sz * 0.06 + Math.sin(z * 1.7 + x * 0.4) * 0.12;
        vz -= sx * 0.06 + Math.cos(x * 1.3 - z * 0.6) * 0.12;
        sx *= 0.72;
        sy *= 0.72;
        sz *= 0.72;
      } else {
        vy = 0;
        const spinDecay = Math.exp(-2.8 * dt);
        sx *= spinDecay;
        sy *= spinDecay;
        sz *= spinDecay;
      }
      const friction = Math.max(0, 1 - getSurfaceGroundDrag(x, z) * dt);
      vx *= friction;
      vz *= friction;
    }
    elapsed += dt;
  }
  return { x, y, z, vx, vy, vz };
}
