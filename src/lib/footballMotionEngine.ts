export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'jog'
  | 'run'
  | 'sprint'
  | 'backpedal'
  | 'strafe_left'
  | 'strafe_right'
  | 'accel'
  | 'decel'
  | 'turn';

export type KickMotionStyle =
  | 'short_pass'
  | 'long_pass'
  | 'lob_pass'
  | 'power_shot'
  | 'accurate_shot'
  | 'running_shot'
  | 'header_shot'
  | 'header_pass';

export type FirstTouchPart = 'none' | 'foot' | 'thigh' | 'chest' | 'head';

export interface LocomotionInput {
  velX: number;
  velZ: number;
  facingX: number;
  facingZ: number;
  accelSmoothed: number;
  turnRateRadPerSec: number;
  hasBall: boolean;
  isKeeper?: boolean;
}

export interface LocomotionDecision {
  state: LocomotionState;
  speed: number;
  forwardDot: number;
  lateralDot: number;
  clipKey: 'idle' | 'walk' | 'run' | 'runBack';
  playbackSpeed: number;
  targetLeanX: number;
  targetBankZ: number;
  targetBobY: number;
  cadenceRadPerMeter: number;
}

const clamp = (v: number, min: number, max: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;

/**
 * Classifies player locomotion into athletic football states and computes
 * calibrated clip selection, speed-matched playback rate, turn banking, and
 * forward/backward/lateral lean. Prevents moonwalking by selecting `runBack`
 * when velocity opposes facing direction.
 */
export function evaluateLocomotion(input: LocomotionInput): LocomotionDecision {
  const vx = Number.isFinite(input.velX) ? input.velX : 0;
  const vz = Number.isFinite(input.velZ) ? input.velZ : 0;
  const speed = Math.hypot(vx, vz);

  const fLen = Math.hypot(input.facingX, input.facingZ) || 1;
  const fx = Number.isFinite(input.facingX) ? input.facingX / fLen : 1;
  const fz = Number.isFinite(input.facingZ) ? input.facingZ / fLen : 0;

  const accel = Number.isFinite(input.accelSmoothed) ? input.accelSmoothed : 0;
  const turnRate = Number.isFinite(input.turnRateRadPerSec) ? clamp(input.turnRateRadPerSec, -12, 12) : 0;

  if (speed < 0.28) {
    return {
      state: 'idle',
      speed,
      forwardDot: 0,
      lateralDot: 0,
      clipKey: 'idle',
      playbackSpeed: 1.0,
      targetLeanX: input.isKeeper ? 0.08 : 0,
      targetBankZ: 0,
      targetBobY: input.isKeeper ? -0.04 : 0,
      cadenceRadPerMeter: 0,
    };
  }

  const mvX = vx / speed;
  const mvZ = vz / speed;
  const forwardDot = mvX * fx + mvZ * fz;
  // Right-hand side relative to facing (+Z forward, +X right in screen yaw): cross(Y, facing) = (fz, -fx)
  const rightX = -fz;
  const rightZ = fx;
  const lateralDot = mvX * rightX + mvZ * rightZ;

  // Natural turn bank into the curve (proportional to speed * turnRate, bounded)
  const speedNorm = clamp(speed / 7.5, 0, 1);
  const baseBankZ = clamp(-turnRate * 0.032 * speedNorm, -0.19, 0.19);

  // Backpedal: moving clearly backward while facing the ball/attacker (eliminates moonwalk!)
  if (forwardDot < -0.35 && !input.hasBall) {
    return {
      state: 'backpedal',
      speed,
      forwardDot,
      lateralDot,
      clipKey: 'runBack',
      playbackSpeed: clamp(speed * 0.26, 0.72, 1.52),
      targetLeanX: -0.08,
      targetBankZ: baseBankZ * 0.7,
      targetBobY: -0.025,
      cadenceRadPerMeter: 2.35,
    };
  }

  // Lateral defensive/keeper shuffle
  if (Math.abs(lateralDot) > 0.72 && Math.abs(forwardDot) < 0.52 && speed < 5.6 && !input.hasBall) {
    const state: LocomotionState = lateralDot > 0 ? 'strafe_right' : 'strafe_left';
    return {
      state,
      speed,
      forwardDot,
      lateralDot,
      clipKey: 'walk',
      playbackSpeed: clamp(speed * 0.34, 0.85, 1.55),
      targetLeanX: input.isKeeper ? 0.12 : 0.07,
      targetBankZ: clamp(lateralDot * 0.095 + baseBankZ * 0.5, -0.18, 0.18),
      targetBobY: input.isKeeper ? -0.065 : -0.035,
      cadenceRadPerMeter: 2.45,
    };
  }

  // Deceleration / braking lean back
  if (accel < -2.4 && speed > 1.1) {
    return {
      state: 'decel',
      speed,
      forwardDot,
      lateralDot,
      clipKey: speed > 4.6 ? 'run' : 'walk',
      playbackSpeed: clamp(speed > 4.6 ? speed * 0.15 : speed * 0.32, 0.75, 1.45),
      targetLeanX: -0.13,
      targetBankZ: baseBankZ,
      targetBobY: -0.03,
      cadenceRadPerMeter: 2.25,
    };
  }

  // Hard acceleration burst lean forward
  if (accel > 2.2 && speed > 0.85) {
    return {
      state: 'accel',
      speed,
      forwardDot,
      lateralDot,
      clipKey: speed > 3.6 ? 'run' : 'walk',
      playbackSpeed: clamp(speed > 3.6 ? speed * 0.178 : speed * 0.4, 0.92, 1.88),
      targetLeanX: input.hasBall ? 0.24 : 0.27,
      targetBankZ: baseBankZ,
      targetBobY: -0.04,
      cadenceRadPerMeter: input.hasBall ? 2.55 : 2.52,
    };
  }

  // Sharp cutting turn while moving
  if (Math.abs(turnRate) > 3.4 && speed > 2.2) {
    return {
      state: 'turn',
      speed,
      forwardDot,
      lateralDot,
      clipKey: speed > 4.5 ? 'run' : 'walk',
      playbackSpeed: clamp(speed > 4.5 ? speed * 0.165 : speed * 0.36, 0.85, 1.65),
      targetLeanX: input.hasBall ? 0.18 : 0.14,
      targetBankZ: baseBankZ,
      targetBobY: -0.042,
      cadenceRadPerMeter: 2.48,
    };
  }

  if (speed < 2.35) {
    return {
      state: 'walk',
      speed,
      forwardDot,
      lateralDot,
      clipKey: 'walk',
      playbackSpeed: clamp(speed * 0.42 * (input.hasBall ? 1.08 : 1.0), 0.72, 1.32),
      targetLeanX: input.hasBall ? 0.12 : 0.04,
      targetBankZ: baseBankZ,
      targetBobY: input.hasBall ? -0.02 : 0,
      cadenceRadPerMeter: 2.2,
    };
  }

  if (speed < 4.35) {
    return {
      state: 'jog',
      speed,
      forwardDot,
      lateralDot,
      clipKey: 'walk',
      playbackSpeed: clamp(speed * 0.36 * (input.hasBall ? 1.12 : 1.0), 0.9, 1.62),
      targetLeanX: input.hasBall ? 0.19 : 0.09,
      targetBankZ: baseBankZ,
      targetBobY: input.hasBall ? -0.038 : -0.01,
      cadenceRadPerMeter: input.hasBall ? 2.46 : 2.25,
    };
  }

  if (speed < 6.15) {
    return {
      state: 'run',
      speed,
      forwardDot,
      lateralDot,
      clipKey: 'run',
      playbackSpeed: clamp(speed * 0.164 * (input.hasBall ? 1.06 : 1.0), 0.92, 1.48),
      targetLeanX: input.hasBall ? 0.21 : 0.14,
      targetBankZ: baseBankZ,
      targetBobY: input.hasBall ? -0.042 : 0,
      cadenceRadPerMeter: input.hasBall ? 2.48 : 2.22,
    };
  }

  return {
    state: 'sprint',
    speed,
    forwardDot,
    lateralDot,
    clipKey: 'run',
    playbackSpeed: clamp(speed * 0.168, 1.1, 1.92),
    targetLeanX: input.hasBall ? 0.23 : 0.19,
    targetBankZ: baseBankZ,
    targetBobY: input.hasBall ? -0.045 : -0.012,
    cadenceRadPerMeter: 2.38,
  };
}

export interface DribbleAnchorOffset {
  forwardOffset: number;
  lateralOffset: number;
  touchPulse: number;
  dominantFoot: 'left' | 'right';
}

/**
 * Computes foot-synchronized ball contact anchor during dribble.
 * Ties lateral left/right alternating touches and sprint push-ahead directly
 * to the runner's stride `animPhase` instead of an uncoupled wall-clock sine wave.
 */
export function computeDribbleBallAnchor(
  speed: number,
  animPhase: number,
  ballRadius: number,
  isShielding = false,
): DribbleAnchorOffset {
  const safeSpd = Math.max(0, Number.isFinite(speed) ? speed : 0);
  const safePhase = Number.isFinite(animPhase) ? animPhase : 0;
  const safeRadius = Math.max(0.1, Number.isFinite(ballRadius) ? ballRadius : 0.165);

  const strideWave = Math.sin(safePhase);
  // Touch impulse fires cleanly twice per full stride cycle (once per stepping foot!)
  const touchPulse = Math.max(0, Math.abs(Math.sin(safePhase * 0.5)) - 0.35) / 0.65;

  const sprintNorm = clamp((safeSpd - 3.6) / 4.2, 0, 1);
  const baseLead = safeRadius + 0.14;
  // Tighter close control when walking/shielding; natural forward push-ahead when sprinting!
  const speedPush = isShielding ? 0.02 : Math.min(0.24, safeSpd * 0.018 + sprintNorm * 0.08 + touchPulse * sprintNorm * 0.09);
  const lateralAmp = safeSpd > 0.6 ? Math.min(0.13, 0.04 + safeSpd * 0.012) : 0.04;
  const lateralOffset = isShielding ? -0.11 : strideWave * lateralAmp;

  return {
    forwardOffset: baseLead + speedPush,
    lateralOffset,
    touchPulse,
    dominantFoot: strideWave >= 0 ? 'right' : 'left',
  };
}

export interface FirstTouchPose {
  rotX: number;
  rotZ: number;
  hipOffsetY: number;
}

/**
 * Natural brief cushion recoil when absorbing an incoming pass with foot, thigh, chest, or head.
 */
export function computeFirstTouchBodyPose(
  part: FirstTouchPart,
  progress01: number,
): FirstTouchPose {
  const t = clamp(progress01, 0, 1);
  const bell = Math.sin(t * Math.PI);
  switch (part) {
    case 'chest':
      return { rotX: -0.22 * bell, rotZ: 0.05 * bell, hipOffsetY: -0.045 * bell };
    case 'thigh':
      return { rotX: 0.1 * bell, rotZ: -0.06 * bell, hipOffsetY: -0.06 * bell };
    case 'head':
      return { rotX: (t < 0.42 ? -0.2 : 0.24) * bell, rotZ: 0, hipOffsetY: 0.18 * bell };
    case 'foot':
      return { rotX: 0.07 * bell, rotZ: 0.04 * bell, hipOffsetY: -0.03 * bell };
    default:
      return { rotX: 0, rotZ: 0, hipOffsetY: 0 };
  }
}

export interface KickMotionSpec {
  style: KickMotionStyle;
  clipKey: 'kickR' | 'kickL';
  playbackSpeed: number;
  fadeSec: number;
  followThroughPitchX: number;
}

/**
 * Differentiates passing, shooting, lofted balls, running strikes, and headers
 * so kick foot selection, tempo, and torso follow-through match ball velocity & height.
 */
export function classifyKickMotion(
  speed: number,
  lift: number,
  isShot: boolean,
  runnerSpeed: number,
  lateralBallOffset = 0,
): KickMotionSpec {
  const safeSpd = Math.max(0, Number.isFinite(speed) ? speed : 10);
  const safeLift = Math.max(0, Number.isFinite(lift) ? lift : 0);
  const safeRun = Math.max(0, Number.isFinite(runnerSpeed) ? runnerSpeed : 0);
  const footKey: 'kickR' | 'kickL' =
    Math.abs(lateralBallOffset) > 0.04 ? (lateralBallOffset >= 0 ? 'kickR' : 'kickL') : isShot ? 'kickR' : 'kickL';

  if (isShot) {
    if (safeRun >= 5.0) {
      return {
        style: 'running_shot',
        clipKey: footKey,
        playbackSpeed: 1.56,
        fadeSec: 0.07,
        followThroughPitchX: 0.18,
      };
    }
    if (safeSpd >= 23.0) {
      return {
        style: 'power_shot',
        clipKey: footKey,
        playbackSpeed: 1.44,
        fadeSec: 0.08,
        followThroughPitchX: 0.22,
      };
    }
    return {
      style: 'accurate_shot',
      clipKey: footKey,
      playbackSpeed: 1.52,
      fadeSec: 0.08,
      followThroughPitchX: 0.11,
    };
  }

  if (safeLift >= 4.2) {
    return {
      style: 'lob_pass',
      clipKey: footKey,
      playbackSpeed: 1.38,
      fadeSec: 0.09,
      followThroughPitchX: -0.1,
    };
  }

  if (safeSpd >= 16.5) {
    return {
      style: 'long_pass',
      clipKey: footKey,
      playbackSpeed: 1.48,
      fadeSec: 0.08,
      followThroughPitchX: 0.08,
    };
  }

  return {
    style: 'short_pass',
    clipKey: footKey,
    playbackSpeed: 1.68,
    fadeSec: 0.07,
    followThroughPitchX: 0.05,
  };
}

export interface KeeperDistributionPlan {
  kind: 'throw_roll' | 'long_punt';
  speed: number;
  lift: number;
  label: string;
}

/**
 * Chooses realistic goalkeeper distribution: crisp low roll/throw to nearby
 * open defenders vs driven long punt downfield for distant targets.
 */
export function planKeeperDistribution(distanceMeters: number, targetOpen: boolean): KeeperDistributionPlan {
  const safeDist = Math.max(0, Number.isFinite(distanceMeters) ? distanceMeters : 18);
  if (targetOpen && safeDist <= 15.5) {
    return {
      kind: 'throw_roll',
      speed: clamp(safeDist * 0.92 + 3.8, 7.5, 16.5),
      lift: safeDist <= 9.0 ? 0.65 : 2.1,
      label: 'LEMPAR',
    };
  }
  return {
    kind: 'long_punt',
    speed: clamp(safeDist * 0.85 + 7.0, 17.5, 25.5),
    lift: clamp(3.2 + safeDist * 0.14, 3.4, 6.2),
    label: 'TENDANG',
  };
}

/**
 * Signed shortest-angle turn rate (rad/s) between two facing vectors on the XZ plane.
 */
export function computeTurnRate(
  prevFx: number,
  prevFz: number,
  currFx: number,
  currFz: number,
  dt: number,
): number {
  if (!Number.isFinite(dt) || dt <= 0.0005) return 0;
  const aPrev = Math.atan2(prevFx, prevFz);
  const aCurr = Math.atan2(currFx, currFz);
  let delta = aCurr - aPrev;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return clamp(delta / dt, -14, 14);
}
