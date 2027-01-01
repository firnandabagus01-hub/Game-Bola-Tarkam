/**
 * Comprehensive football human biomechanics classifier & pose planner.
 * Separates headers (forehead contact) from chest/thigh/foot ball control,
 * adds 10 fall/getup variants, 11 tackle variants, 9 celebrations, 16 kick
 * techniques, and the verified BALL_RADIUS = 0.165 world-scale audit.
 */

export type FallVariant =
  | 'forward'
  | 'backward_push'
  | 'lateral_left'
  | 'lateral_right'
  | 'stumble_run'
  | 'body_contact'
  | 'standing_tackle'
  | 'slide_tackle'
  | 'dribble_fall'
  | 'aerial_duel'
  | 'arm_brace';

export type GetupStyle =
  | 'from_prone_pushup'
  | 'from_supine_situp'
  | 'from_side_roll'
  | 'quick_balance_recover';

export type TackleVariant =
  | 'slide_side'
  | 'slide_front'
  | 'slide_chase'
  | 'slide_one_leg'
  | 'slide_two_leg'
  | 'slide_block'
  | 'slide_clearance'
  | 'standing_right'
  | 'standing_left'
  | 'intercept_foot'
  | 'body_block';

export type CelebrationVariant =
  | 'hands_up'
  | 'fist_pump_run'
  | 'jump_one_arm'
  | 'jump_two_arms'
  | 'knee_slide'
  | 'arms_spread'
  | 'point_teammate'
  | 'run_to_teammate'
  | 'team_huddle';

export type BallControlVariant =
  | 'chest'
  | 'thigh'
  | 'instep'
  | 'inside_foot'
  | 'outside_foot'
  | 'first_touch'
  | 'aerial_cushion';

export type HeaderVariant =
  | 'standing'
  | 'jumping'
  | 'running'
  | 'clearance'
  | 'downward'
  | 'glancing_left'
  | 'glancing_right'
  | 'diving';

export type KickTechnique =
  | 'inside_pass'
  | 'instep_pass'
  | 'long_pass'
  | 'lofted_pass'
  | 'through_pass'
  | 'driven_pass'
  | 'power_shot'
  | 'placement_shot'
  | 'running_shot'
  | 'first_time_shot'
  | 'volley'
  | 'half_volley'
  | 'side_foot_finish'
  | 'outside_foot'
  | 'weak_foot'
  | 'clearance';

export type FallCause =
  | 'collision'
  | 'push_behind'
  | 'standing_tackle'
  | 'slide_tackle'
  | 'aerial_duel'
  | 'stumble'
  | 'dribble_clip';

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/**
 * Selects a physically grounded fall variant and its matching get-up sequence
 * based on impact cause, relative hit angle, speed, and ball possession.
 */
export function selectFallAndGetup(input: {
  cause: FallCause;
  hitFromBehindDot: number;
  lateralHitSign: number;
  runnerSpeed: number;
  hadBall: boolean;
  seed?: number;
}): { fall: FallVariant; getup: GetupStyle; durationSec: number } {
  const s = Math.abs(Math.floor(input.seed ?? 0));
  if (input.cause === 'aerial_duel') {
    return { fall: 'aerial_duel', getup: 'from_side_roll', durationSec: 1.55 };
  }
  if (input.cause === 'slide_tackle') {
    return {
      fall: 'slide_tackle',
      getup: input.hitFromBehindDot < -0.2 ? 'from_prone_pushup' : 'from_supine_situp',
      durationSec: 1.48,
    };
  }
  if (input.cause === 'standing_tackle') {
    return {
      fall: input.hadBall ? 'dribble_fall' : 'standing_tackle',
      getup: 'from_prone_pushup',
      durationSec: 1.25,
    };
  }
  if (input.cause === 'push_behind' || input.hitFromBehindDot < -0.45) {
    return {
      fall: input.runnerSpeed > 4.2 ? 'arm_brace' : 'forward',
      getup: 'from_prone_pushup',
      durationSec: 1.32,
    };
  }
  if (input.cause === 'dribble_clip' || (input.hadBall && input.runnerSpeed > 3.5)) {
    return {
      fall: 'dribble_fall',
      getup: 'from_prone_pushup',
      durationSec: 1.28,
    };
  }
  if (input.cause === 'stumble') {
    return {
      fall: 'stumble_run',
      getup: 'quick_balance_recover',
      durationSec: 1.08,
    };
  }
  if (Math.abs(input.hitFromBehindDot) <= 0.35) {
    return {
      fall: input.lateralHitSign >= 0 ? 'lateral_right' : 'lateral_left',
      getup: 'from_side_roll',
      durationSec: 1.34,
    };
  }
  if (input.hitFromBehindDot > 0.35) {
    return {
      fall: s % 2 === 0 ? 'backward_push' : 'body_contact',
      getup: 'from_supine_situp',
      durationSec: 1.38,
    };
  }
  return {
    fall: 'body_contact',
    getup: 'from_side_roll',
    durationSec: 1.3,
  };
}

export interface FullBodyFallReaction {
  phase: 'recoil' | 'descend' | 'impact' | 'skid' | 'getup_hand' | 'getup_roll' | 'getup_stand';
  rotX: number;
  rotY: number;
  rotZ: number;
  hipOffsetY: number;
  bodyShiftZ: number;
  armBracePitch: number;
  kneeBend: number;
  emitDust: boolean;
}

/** Evaluates a 7-stage full-body fall & context-matched get-up curve. */
export function computeFullBodyFallReaction(
  fall: FallVariant,
  getup: GetupStyle,
  progress01: number,
): FullBodyFallReaction {
  const t = clamp01(progress01);
  const ss = (a: number, b: number) => {
    const x = clamp01((t - a) / (b - a));
    return x * x * (3 - 2 * x);
  };

  let phase: FullBodyFallReaction['phase'] = 'recoil';
  if (t < 0.14) phase = 'recoil';
  else if (t < 0.34) phase = 'descend';
  else if (t < 0.48) phase = 'impact';
  else if (t < 0.62) phase = 'skid';
  else if (t < 0.74) phase = 'getup_hand';
  else if (t < 0.88) phase = 'getup_roll';
  else phase = 'getup_stand';

  const down = ss(0.06, 0.42);
  const hold = t < 0.62 ? 1 : 1 - ss(0.62, 0.96);
  const collapse = down * hold;

  let dirX = 1;
  let dirZ = 0;
  let shiftSign = 1;
  let maxDrop = 0.64;
  let brace = -0.95;

  switch (fall) {
    case 'forward':
    case 'arm_brace':
    case 'dribble_fall':
    case 'standing_tackle':
      dirX = 1.02;
      dirZ = 0.1;
      shiftSign = 1;
      brace = -1.15;
      break;
    case 'stumble_run':
      dirX = 0.56;
      dirZ = 0.16;
      shiftSign = 0.85;
      maxDrop = 0.36;
      brace = -0.82;
      break;
    case 'backward_push':
    case 'slide_tackle':
      dirX = -1.04;
      dirZ = 0.12;
      shiftSign = -0.95;
      brace = 0.78;
      break;
    case 'lateral_left':
      dirX = 0.18;
      dirZ = -1.14;
      shiftSign = 0.3;
      brace = -0.55;
      break;
    case 'lateral_right':
    case 'body_contact':
      dirX = 0.18;
      dirZ = 1.14;
      shiftSign = 0.3;
      brace = -0.55;
      break;
    case 'aerial_duel':
      dirX = -0.78;
      dirZ = 0.62;
      shiftSign = -0.5;
      maxDrop = 0.68;
      brace = 0.65;
      break;
  }

  // Distinct get-up silhouette per landing posture (never identical!)
  const getupRollExtra =
    getup === 'from_side_roll' && phase === 'getup_roll'
      ? Math.sin(((t - 0.74) / 0.14) * Math.PI) * 0.24
      : getup === 'from_supine_situp' && phase === 'getup_hand'
        ? -0.22 * Math.sin(((t - 0.62) / 0.12) * Math.PI)
        : 0;

  return {
    phase,
    rotX: dirX * collapse + getupRollExtra,
    rotY: 0.16 * Math.sin(t * Math.PI * 1.4) * collapse,
    rotZ: dirZ * collapse + (getup === 'from_side_roll' ? getupRollExtra * 0.8 : 0),
    hipOffsetY: -maxDrop * collapse,
    bodyShiftZ: shiftSign * 0.36 * down * (t < 0.72 ? 1 : 1 - ss(0.72, 1.0) * 0.25),
    armBracePitch: brace * collapse,
    kneeBend: (getup === 'from_prone_pushup' || phase === 'getup_roll' ? 0.88 : 0.48) * hold * down,
    emitDust: t >= 0.18 && t <= 0.56,
  };
}

/** Selects one of 11 defensive tackle techniques from geometry & context. */
export function selectTackleVariant(input: {
  isSliding: boolean;
  attackerFacingDot: number;
  lateralBallOffset: number;
  inOwnBox: boolean;
  isShotBlock: boolean;
  distToBall: number;
}): TackleVariant {
  if (input.isShotBlock) return input.isSliding ? 'slide_block' : 'body_block';
  if (!input.isSliding) {
    if (input.distToBall > 0.95 && input.distToBall <= 1.55) return 'intercept_foot';
    return input.lateralBallOffset >= 0 ? 'standing_right' : 'standing_left';
  }
  if (input.inOwnBox && input.attackerFacingDot < -0.2) return 'slide_clearance';
  if (input.attackerFacingDot > 0.58) return 'slide_chase';
  if (input.attackerFacingDot < -0.52) return input.distToBall > 1.35 ? 'slide_two_leg' : 'slide_front';
  return input.distToBall > 1.25 ? 'slide_one_leg' : 'slide_side';
}

export const ALL_CELEBRATION_VARIANTS: readonly CelebrationVariant[] = [
  'hands_up',
  'fist_pump_run',
  'jump_one_arm',
  'jump_two_arms',
  'knee_slide',
  'arms_spread',
  'point_teammate',
  'run_to_teammate',
  'team_huddle',
] as const;

export function selectCelebrationVariant(seed: number, hasAssist: boolean): CelebrationVariant {
  const s = Math.abs(Math.floor(seed));
  if (hasAssist && s % 4 === 0) return 'point_teammate';
  return ALL_CELEBRATION_VARIANTS[s % ALL_CELEBRATION_VARIANTS.length];
}

export interface AerialActionDecision {
  kind: 'control' | 'header';
  controlVariant?: BallControlVariant;
  headerVariant?: HeaderVariant;
  contactPoint: 'foot' | 'thigh' | 'chest' | 'forehead';
  targetContactHeight: number;
  allowDivingHeader: boolean;
}

/**
 * STRICT separation between ball control and heading!
 * For a live player scaled to 1.92 m:
 *   - Foot/instep/inside/outside: < 0.58 m
 *   - Thigh control:              0.58 – 1.08 m
 *   - Chest control:              1.08 – 1.52 m  (NEVER treated as a header!)
 *   - Forehead header (standing/running/jumping/downward/glancing): >= 1.52 m
 *   - Diving header:              0.82 – 1.52 m ONLY on attacking shots near goal!
 */
export function classifyAerialAction(input: {
  ballHeight: number;
  intent: 'control' | 'shot' | 'pass' | 'clearance';
  runnerSpeed: number;
  isAttackingBox: boolean;
  lateralBallOffset?: number;
  isFirstTouch?: boolean;
  isBallDroppingFast?: boolean;
}): AerialActionDecision {
  const h = Number.isFinite(input.ballHeight) ? Math.max(0, input.ballHeight) : 0;
  const lat = Number.isFinite(input.lateralBallOffset) ? input.lateralBallOffset! : 0;

  // Standing / Jumping / Running / Downward / Glancing forehead headers require head height (>= 1.52 m)
  if (h >= 1.52 && (input.intent === 'shot' || input.intent === 'pass' || input.intent === 'clearance')) {
    let headerVariant: HeaderVariant = 'standing';
    if (h >= 1.92) headerVariant = 'jumping';
    else if (input.intent === 'clearance') headerVariant = 'clearance';
    else if (input.intent === 'shot' && h >= 1.66) headerVariant = 'downward';
    else if (Math.abs(lat) > 0.24) headerVariant = lat > 0 ? 'glancing_right' : 'glancing_left';
    else if (input.runnerSpeed >= 4.2) headerVariant = 'running';

    return {
      kind: 'header',
      headerVariant,
      contactPoint: 'forehead',
      targetContactHeight: Math.min(2.65, Math.max(1.66, h)),
      allowDivingHeader: false,
    };
  }

  // Diving header ONLY allowed for low attacking box finishes (0.82–1.52 m) with forehead forward
  if (input.intent === 'shot' && input.isAttackingBox && h >= 0.82 && h < 1.52) {
    return {
      kind: 'header',
      headerVariant: 'diving',
      contactPoint: 'forehead',
      targetContactHeight: h,
      allowDivingHeader: true,
    };
  }

  // Ball control (explicitly separated from heading!)
  if (h >= 1.08) {
    return {
      kind: 'control',
      controlVariant: input.isBallDroppingFast ? 'aerial_cushion' : 'chest',
      contactPoint: 'chest',
      targetContactHeight: Math.min(1.48, h),
      allowDivingHeader: false,
    };
  }
  if (h >= 0.58) {
    return {
      kind: 'control',
      controlVariant: 'thigh',
      contactPoint: 'thigh',
      targetContactHeight: h,
      allowDivingHeader: false,
    };
  }
  const footVariant: BallControlVariant =
    input.isFirstTouch
      ? 'first_touch'
      : lat > 0.16
        ? 'outside_foot'
        : lat < -0.16
          ? 'inside_foot'
          : 'instep';
  return {
    kind: 'control',
    controlVariant: footVariant,
    contactPoint: 'foot',
    targetContactHeight: 0.165,
    allowDivingHeader: false,
  };
}

export interface KickTechniqueSpec {
  technique: KickTechnique;
  clipKey: 'kickR' | 'kickL';
  isWeakFoot: boolean;
  playbackSpeed: number;
  fadeSec: number;
  followThroughPitchX: number;
  hipYawDeg: number;
  contactPhase01: number;
}

/**
 * Classifies one of 16 real football kick techniques and mirrors R/L foot
 * cleanly based on ball lateral offset, height, speed, lift, and role.
 */
export function classifyKickTechnique(input: {
  speed: number;
  lift: number;
  ballHeight: number;
  isShot: boolean;
  isClearance?: boolean;
  isThroughPass?: boolean;
  isFirstTime?: boolean;
  curveAbs?: number;
  runnerSpeed: number;
  lateralBallOffset: number;
  preferredFoot?: 'right' | 'left';
}): KickTechniqueSpec {
  const pref = input.preferredFoot ?? 'right';
  const ballSide: 'right' | 'left' =
    Math.abs(input.lateralBallOffset) > 0.04
      ? input.lateralBallOffset >= 0
        ? 'right'
        : 'left'
      : pref;
  const clipKey: 'kickR' | 'kickL' = ballSide === 'right' ? 'kickR' : 'kickL';
  const isWeakFoot = ballSide !== pref;
  const yawSign = ballSide === 'right' ? 1 : -1;
  const curve = input.curveAbs ?? 0;

  let technique: KickTechnique = 'inside_pass';
  let playbackSpeed = 1.62;
  let fadeSec = 0.07;
  let followThroughPitchX = 0.06;
  let hipYawDeg = 14 * yawSign;
  let contactPhase01 = 0.44;

  if (input.isClearance) {
    technique = 'clearance';
    playbackSpeed = 1.48;
    followThroughPitchX = -0.14;
    hipYawDeg = 22 * yawSign;
    contactPhase01 = 0.4;
  } else if (input.ballHeight >= 0.65) {
    technique = 'volley';
    playbackSpeed = 1.38;
    followThroughPitchX = -0.22;
    hipYawDeg = 32 * yawSign;
    contactPhase01 = 0.42;
  } else if (input.ballHeight >= 0.28 && input.isShot) {
    technique = 'half_volley';
    playbackSpeed = 1.46;
    followThroughPitchX = 0.16;
    hipYawDeg = 26 * yawSign;
    contactPhase01 = 0.43;
  } else if (input.isShot) {
    if (input.isFirstTime) {
      technique = 'first_time_shot';
      playbackSpeed = 1.66;
      followThroughPitchX = 0.19;
      hipYawDeg = 24 * yawSign;
      contactPhase01 = 0.36;
    } else if (input.runnerSpeed >= 5.0) {
      technique = 'running_shot';
      playbackSpeed = 1.56;
      followThroughPitchX = 0.2;
      hipYawDeg = 22 * yawSign;
      contactPhase01 = 0.42;
    } else if (input.speed >= 23.0) {
      technique = 'power_shot';
      playbackSpeed = 1.42;
      followThroughPitchX = 0.24;
      hipYawDeg = 28 * yawSign;
      contactPhase01 = 0.46;
    } else if (curve > 3.2) {
      technique = 'outside_foot';
      playbackSpeed = 1.5;
      followThroughPitchX = 0.12;
      hipYawDeg = -20 * yawSign;
      contactPhase01 = 0.44;
    } else if (input.speed < 19.0) {
      technique = 'side_foot_finish';
      playbackSpeed = 1.58;
      followThroughPitchX = 0.08;
      hipYawDeg = 18 * yawSign;
      contactPhase01 = 0.42;
    } else {
      technique = 'placement_shot';
      playbackSpeed = 1.52;
      followThroughPitchX = 0.12;
      hipYawDeg = 18 * yawSign;
      contactPhase01 = 0.44;
    }
  } else if (input.isThroughPass) {
    technique = 'through_pass';
    playbackSpeed = 1.6;
    followThroughPitchX = 0.09;
    hipYawDeg = 16 * yawSign;
    contactPhase01 = 0.41;
  } else if (input.lift >= 4.2) {
    technique = 'lofted_pass';
    playbackSpeed = 1.38;
    followThroughPitchX = -0.11;
    hipYawDeg = 18 * yawSign;
    contactPhase01 = 0.46;
  } else if (input.speed >= 19.0) {
    technique = 'driven_pass';
    playbackSpeed = 1.54;
    followThroughPitchX = 0.14;
    hipYawDeg = 20 * yawSign;
    contactPhase01 = 0.43;
  } else if (input.speed >= 15.0) {
    technique = 'long_pass';
    playbackSpeed = 1.46;
    followThroughPitchX = 0.07;
    hipYawDeg = 20 * yawSign;
    contactPhase01 = 0.45;
  } else if (input.speed >= 11.5) {
    technique = 'instep_pass';
    playbackSpeed = 1.58;
    followThroughPitchX = 0.08;
    hipYawDeg = 14 * yawSign;
    contactPhase01 = 0.43;
  } else if (isWeakFoot && !input.isShot && input.speed < 10) {
    technique = 'weak_foot';
    playbackSpeed = 1.52;
    followThroughPitchX = 0.05;
    hipYawDeg = 12 * yawSign;
    contactPhase01 = 0.45;
  } else {
    technique = 'inside_pass';
  }

  return {
    technique,
    clipKey,
    isWeakFoot,
    playbackSpeed,
    fadeSec,
    followThroughPitchX,
    hipYawDeg,
    contactPhase01,
  };
}

/**
 * Verified world-scale audit for TARKAM SORE.
 * BALL_RADIUS = 0.165 is intentionally KEPT until a full physics/camera/pitch
 * rescale is requested, because current players are scaled to 1.92 m and goals
 * to 2.85 m (~1.17x–1.34x real youth dimensions for broadcast readability).
 */
export const WORLD_SCALE_AUDIT = {
  ballRadiusPreserved: 0.165,
  ballDiameterWorld: 0.33,
  fifaSize5DiameterMinM: 0.216,
  fifaSize5DiameterMaxM: 0.223,
  pitchLengthWorld: 72.0,
  pitchWidthWorld: 46.0,
  goalHeightWorld: 2.85,
  fifaGoalHeightM: 2.44,
  livePlayerHeightWorld: 1.92,
  youthChild01RawHeight: 1.433,
  youthChild02RawHeight: 1.426,
  adultRefSportsMale02RawHeight: 1.821,
  youthToAdultBoneScaleRatio: 1.266,
  ballToLivePlayerRatio: +(0.33 / 1.92).toFixed(3),
  fifa5ToYouthChildRatio: +(0.22 / 1.433).toFixed(3),
  fifa5ToAdultRatio: +(0.22 / 1.821).toFixed(3),
  recommendation:
    'Pertahankan BALL_RADIUS = 0.165 saat ini. Rasio bola/pemain live (17,2%) sangat dekat dengan rasio bola ukuran 5 pada anak 1,43 m (15,4%) karena skala lapangan/gawang/pemain diperbesar untuk keterbacaan kamera.',
} as const;
