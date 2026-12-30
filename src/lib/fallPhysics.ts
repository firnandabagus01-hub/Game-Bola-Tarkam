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
  /** Local visual offset along Z so the body tumbles forward/backward instead of spinning on feet. */
  bodyShiftZ: number;
  emitDust: boolean;
}

/**
 * Selects a distinct realistic fall animation based on tackle angle / speed & seed.
 * - Rear hit at high speed -> 'ndelosor' (face-down belly slide) or 'njungkel' (somersault)
 * - Side/diagonal sweep -> 'gelapan' (spinning sideways wipeout)
 * - Frontal collision -> 'slorotan' (legs shoot up, backside skid)
 */
export function pickFallStyle(hitFromBehindDot: number, seed: number): FallStyle {
  const s = Math.abs(Math.floor(seed));
  if (hitFromBehindDot < -0.25) {
    return s % 2 === 0 ? 'ndelosor' : 'njungkel';
  }
  if (Math.abs(hitFromBehindDot) <= 0.35) {
    return s % 3 === 0 ? 'njungkel' : 'gelapan';
  }
  return s % 2 === 0 ? 'slorotan' : 'gelapan';
}

/**
 * Computes whole-body rotation AND hip height drop so a tackled player genuinely
 * hits the turf and gets back up smoothly — never pivoting stiffly on planted feet.
 *
 * @param style Fall archetype
 * @param progress Normalized elapsed time [0 = impact, 1 = recovered standing]
 */
export function computeFallPose(style: FallStyle, progress: number): FallPose {
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;

  // Impact phase (0..0.34), ground slide/rest phase (0.34..0.68), athletic get-up (0.68..1.0)
  const getUpFactor = t > 0.68 ? 1 - (t - 0.68) / 0.32 : 1;
  const smoothGetUp = getUpFactor * getUpFactor * (3 - 2 * getUpFactor);
  const impact = Math.min(1, t / 0.28);
  const easeImpact = 1 - Math.pow(1 - impact, 2);

  if (style === 'ndelosor') {
    // Belly flop & face-down turf slide forward!
    const bounce = t > 0.22 && t < 0.42 ? Math.sin(((t - 0.22) / 0.2) * Math.PI) * 0.08 : 0;
    const rotX = (Math.PI * 0.48) * easeImpact * smoothGetUp;
    const rotZ = Math.sin(t * Math.PI * 2) * 0.14 * smoothGetUp;
    const hipYOffset = -(0.62 * easeImpact - bounce) * smoothGetUp;
    const bodyShiftZ = (0.38 * easeImpact) * smoothGetUp;
    return {
      rotX: rotX || 0,
      rotY: 0,
      rotZ: rotZ || 0,
      hipYOffset: Math.min(0, hipYOffset) || 0,
      bodyShiftZ: bodyShiftZ || 0,
      emitDust: t >= 0.18 && t <= 0.62,
    };
  }

  if (style === 'njungkel') {
    // Forward somersault tumble: hips lift slightly mid-flip then slam onto back/shoulder
    const flipArc = Math.min(1, t / 0.56);
    const spinAngle = flipArc < 1
      ? flipArc * Math.PI * 1.48
      : Math.PI * 1.48 - ((t - 0.56) / 0.44) * (Math.PI * 0.98);
    const midLift = t < 0.38 ? Math.sin((t / 0.38) * Math.PI) * 0.42 : 0;
    const groundDrop = t >= 0.25 ? Math.min(1, (t - 0.25) / 0.25) * 0.66 : 0;
    // Continue from the exact tumble angle at the recovery boundary.
    // Switching directly to PI/2 here caused a visible ~180-degree pose snap.
    const recoveryStartAngle = Math.PI * 1.48 - ((0.68 - 0.56) / 0.44) * (Math.PI * 0.98);
    const rotX = (t > 0.68 ? recoveryStartAngle * smoothGetUp : spinAngle);
    const hipYOffset = Math.max(-0.72, Math.min(0.45, (midLift - groundDrop) * (t > 0.68 ? smoothGetUp : 1)));
    const bodyShiftZ = Math.sin(Math.min(1, t / 0.6) * Math.PI * 0.5) * 0.45 * smoothGetUp;
    return {
      rotX: rotX || 0,
      rotY: (0.28 * Math.sin(t * Math.PI) * smoothGetUp) || 0,
      rotZ: (0.24 * Math.sin(t * Math.PI * 1.5) * smoothGetUp) || 0,
      hipYOffset: hipYOffset || 0,
      bodyShiftZ: bodyShiftZ || 0,
      emitDust: t >= 0.38 && t <= 0.66,
    };
  }

  if (style === 'gelapan') {
    // Dramatic sideways spinning wipeout: swept legs fly sideways, shoulder bounces on turf
    const spin = easeImpact * Math.PI * 1.15 * smoothGetUp;
    const roll = (Math.PI * 0.48) * easeImpact * smoothGetUp;
    const airHop = t < 0.26 ? Math.sin((t / 0.26) * Math.PI) * 0.22 : 0;
    const hipYOffset = Math.max(-0.70, (airHop - 0.64 * easeImpact) * smoothGetUp);
    return {
      rotX: (-0.22 * Math.sin(t * Math.PI) * smoothGetUp) || 0,
      rotY: spin || 0,
      rotZ: roll || 0,
      hipYOffset: hipYOffset || 0,
      bodyShiftZ: (0.14 * Math.sin(t * Math.PI) * smoothGetUp) || 0,
      emitDust: t >= 0.22 && t <= 0.60,
    };
  }

  // 'slorotan' — legs fly upward & forward, backside crashes down and skids backward!
  const drop = Math.min(1, t / 0.24);
  const rotX = -(Math.PI * 0.44) * drop * smoothGetUp;
  const skidBounce = t > 0.22 && t < 0.48 ? Math.sin(((t - 0.22) / 0.26) * Math.PI) * 0.06 : 0;
  const hipYOffset = Math.min(0, -(0.60 * drop - skidBounce) * smoothGetUp);
  return {
    rotX: rotX || 0,
    rotY: (Math.sin(t * Math.PI * 1.6) * 0.16 * smoothGetUp) || 0,
    rotZ: (Math.sin(t * Math.PI * 2.2) * 0.12 * smoothGetUp) || 0,
    hipYOffset: hipYOffset || 0,
    bodyShiftZ: (-(0.32 * drop) * smoothGetUp) || 0,
    emitDust: t >= 0.16 && t <= 0.64,
  };
}
