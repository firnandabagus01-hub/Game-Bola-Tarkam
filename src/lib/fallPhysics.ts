export type FallStyle = 'ndelosor' | 'njungkel' | 'gelapan' | 'slorotan';

export const FALL_STYLES: readonly FallStyle[] = ['ndelosor', 'njungkel', 'gelapan', 'slorotan'];

export const FALL_STYLE_LABELS: Record<FallStyle, string> = {
  ndelosor: 'NDELOSOR!',
  njungkel: 'NJUNGKEL!',
  gelapan: 'GELAPAN!',
  slorotan: 'SLOROTAN!',
};

export interface FallPose {
  rotX: number;
  rotY: number;
  rotZ: number;
  hipYOffset: number;
  /** Short grounded slide along the player's local forward/back axis. */
  bodyShiftZ: number;
  emitDust: boolean;
}

const clamp01 = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;

const smoothstep = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Select a fall direction from the actual contact angle, with deterministic variation. */
export function pickFallStyle(hitFromBehindDot: number, seed: number): FallStyle {
  const s = Math.abs(Math.floor(seed));
  if (hitFromBehindDot < -0.25) return s % 2 === 0 ? 'ndelosor' : 'njungkel';
  if (Math.abs(hitFromBehindDot) <= 0.35) return s % 3 === 0 ? 'njungkel' : 'gelapan';
  return s % 2 === 0 ? 'slorotan' : 'gelapan';
}

/**
 * A grounded, momentum-led fall: knees/hips give way first, the shoulder or hip
 * meets the turf, momentum carries a short skid, then the player gathers their
 * legs under the body before standing. The old full-body spins looked like a
 * repeated procedural trick rather than a collision response.
 */
export function computeFallPose(style: FallStyle, progress: number): FallPose {
  const t = clamp01(progress);
  const collapse = smoothstep(0, 0.24, t);
  const recovery = t <= 0.68 ? 1 : 1 - smoothstep(0.68, 1, t);
  const settleBounce = t > 0.24 && t < 0.39
    ? Math.sin(((t - 0.24) / 0.15) * Math.PI) * 0.035
    : 0;

  let rotX = 0;
  let rotY = 0;
  let rotZ = 0;
  let bodyShiftZ = 0;

  switch (style) {
    case 'ndelosor':
      rotX = 0.82 * collapse;
      rotZ = 0.08 * Math.sin(t * Math.PI * 2) * collapse;
      bodyShiftZ = 0.28 * collapse;
      break;
    case 'njungkel':
      // A compact shoulder-over-hip tumble, not a complete airborne somersault.
      rotX = -0.92 * collapse;
      rotY = 0.12 * Math.sin(t * Math.PI * 2) * collapse;
      rotZ = 0.16 * collapse;
      bodyShiftZ = 0.22 * collapse;
      break;
    case 'gelapan':
      rotX = -0.12 * collapse;
      rotY = 0.18 * collapse;
      rotZ = 0.98 * collapse;
      bodyShiftZ = 0.16 * collapse;
      break;
    case 'slorotan':
      rotX = -0.88 * collapse;
      rotY = -0.08 * collapse;
      rotZ = 0.06 * collapse;
      bodyShiftZ = -0.26 * collapse;
      break;
  }

  const hipYOffset = Math.min(0, -0.60 * collapse + settleBounce);
  return {
    rotX: rotX * recovery,
    rotY: rotY * recovery,
    rotZ: rotZ * recovery,
    hipYOffset: hipYOffset * recovery,
    bodyShiftZ: bodyShiftZ * recovery,
    emitDust: t >= 0.12 && t <= 0.5,
  };
}
