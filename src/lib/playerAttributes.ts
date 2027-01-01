/**
 * Core attribute, tactical-role, AI decision, header-safety, and ball-impact
 * model for TARKAM SORE 6v6 matches (1 GK + 5 distinct outfield specialists).
 * Every number directly affects live gameplay physics and AI choices.
 */

export type TacticalRole6v6 = 'GK' | 'CB' | 'DM' | 'PM' | 'AM' | 'ST';

export type ArchetypeLabel =
  | 'Kiper Refleks'
  | 'Bek Keras'
  | 'Gelandang Bertahan'
  | 'Playmaker'
  | 'Gelandang Serang'
  | 'Striker'
  | 'Tukang Giring'
  | 'Pemain Cepat';

export interface FullPlayerAttributes {
  pace: number;          // 0.65 - 1.25 (normalized multiplier around 1.0)
  acceleration: number;
  dribbling: number;
  ballControl: number;
  passing: number;
  throughPass: number;
  shooting: number;
  finishing: number;
  heading: number;
  tackling: number;
  interception: number;
  positioning: number;
  reaction: number;
  balance: number;
  strength: number;
  archetype: ArchetypeLabel;
  tacticalRole: TacticalRole6v6;
}

const ARCHETYPE_PROFILES: Record<ArchetypeLabel, Omit<FullPlayerAttributes, 'archetype' | 'tacticalRole'>> = {
  'Kiper Refleks': {
    pace: 0.90, acceleration: 0.95, dribbling: 0.72, ballControl: 0.86, passing: 0.88,
    throughPass: 0.78, shooting: 0.56, finishing: 0.45, heading: 0.78, tackling: 0.82,
    interception: 1.06, positioning: 1.08, reaction: 1.16, balance: 0.98, strength: 1.02,
  },
  'Bek Keras': {
    pace: 0.93, acceleration: 0.91, dribbling: 0.78, ballControl: 0.84, passing: 0.86,
    throughPass: 0.76, shooting: 0.72, finishing: 0.62, heading: 1.14, tackling: 1.18,
    interception: 1.10, positioning: 1.08, reaction: 0.98, balance: 1.06, strength: 1.18,
  },
  'Gelandang Bertahan': {
    pace: 0.98, acceleration: 0.97, dribbling: 0.90, ballControl: 0.96, passing: 1.02,
    throughPass: 0.92, shooting: 0.82, finishing: 0.74, heading: 0.96, tackling: 1.12,
    interception: 1.16, positioning: 1.12, reaction: 1.04, balance: 1.04, strength: 1.10,
  },
  'Playmaker': {
    pace: 1.00, acceleration: 1.02, dribbling: 1.12, ballControl: 1.16, passing: 1.20,
    throughPass: 1.22, shooting: 0.94, finishing: 0.88, heading: 0.82, tackling: 0.84,
    interception: 0.96, positioning: 1.10, reaction: 1.08, balance: 1.04, strength: 0.88,
  },
  'Gelandang Serang': {
    pace: 1.08, acceleration: 1.10, dribbling: 1.10, ballControl: 1.08, passing: 1.08,
    throughPass: 1.10, shooting: 1.04, finishing: 1.00, heading: 0.88, tackling: 0.82,
    interception: 0.90, positioning: 1.06, reaction: 1.06, balance: 1.02, strength: 0.90,
  },
  'Striker': {
    pace: 1.06, acceleration: 1.08, dribbling: 1.02, ballControl: 1.04, passing: 0.90,
    throughPass: 0.86, shooting: 1.16, finishing: 1.20, heading: 1.12, tackling: 0.76,
    interception: 0.84, positioning: 1.14, reaction: 1.10, balance: 1.00, strength: 1.04,
  },
  'Tukang Giring': {
    pace: 1.12, acceleration: 1.14, dribbling: 1.20, ballControl: 1.16, passing: 1.02,
    throughPass: 1.04, shooting: 0.96, finishing: 0.94, heading: 0.82, tackling: 0.78,
    interception: 0.86, positioning: 1.02, reaction: 1.10, balance: 1.10, strength: 0.86,
  },
  'Pemain Cepat': {
    pace: 1.18, acceleration: 1.20, dribbling: 1.08, ballControl: 1.02, passing: 0.96,
    throughPass: 0.94, shooting: 0.92, finishing: 0.90, heading: 0.84, tackling: 0.82,
    interception: 0.92, positioning: 1.02, reaction: 1.08, balance: 1.00, strength: 0.88,
  },
};

const PLAYER_ARCHETYPE_MAP: Record<string, { archetype: ArchetypeLabel; tacticalRole: TacticalRole6v6 }> = {
  // Team 0
  Budi: { archetype: 'Kiper Refleks', tacticalRole: 'GK' },
  Udin: { archetype: 'Bek Keras', tacticalRole: 'CB' },
  Rendi: { archetype: 'Gelandang Bertahan', tacticalRole: 'DM' },
  Rizky: { archetype: 'Playmaker', tacticalRole: 'PM' },
  Dika: { archetype: 'Pemain Cepat', tacticalRole: 'AM' },
  Bagas: { archetype: 'Striker', tacticalRole: 'ST' },
  // Team 1
  Joko: { archetype: 'Kiper Refleks', tacticalRole: 'GK' },
  Asep: { archetype: 'Bek Keras', tacticalRole: 'CB' },
  Wahyu: { archetype: 'Gelandang Bertahan', tacticalRole: 'DM' },
  Tono: { archetype: 'Tukang Giring', tacticalRole: 'PM' },
  Gilang: { archetype: 'Gelandang Serang', tacticalRole: 'AM' },
  Farhan: { archetype: 'Striker', tacticalRole: 'ST' },
};

const BASE_ROLE_DEFAULTS: Record<'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER', { archetype: ArchetypeLabel; tacticalRole: TacticalRole6v6 }> = {
  KEEPER: { archetype: 'Kiper Refleks', tacticalRole: 'GK' },
  DEFENDER: { archetype: 'Bek Keras', tacticalRole: 'CB' },
  MIDFIELDER: { archetype: 'Playmaker', tacticalRole: 'PM' },
  WINGER: { archetype: 'Pemain Cepat', tacticalRole: 'AM' },
  STRIKER: { archetype: 'Striker', tacticalRole: 'ST' },
};

export function getFullPlayerAttributes(
  kidName: string,
  fallbackRole: 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER',
  overallRating = 82,
  scale = 1
): FullPlayerAttributes {
  const mapped = PLAYER_ARCHETYPE_MAP[kidName] ?? BASE_ROLE_DEFAULTS[fallbackRole];
  const base = ARCHETYPE_PROFILES[mapped.archetype];
  const safeRating = Number.isFinite(overallRating) ? overallRating : 82;
  const ratingFactor = Math.max(0.88, Math.min(1.12, 1 + (safeRating - 82) * 0.008));
  const s = (v: number) => Math.max(0.45, Math.min(1.32, v * ratingFactor * scale));
  return {
    pace: s(base.pace),
    acceleration: s(base.acceleration),
    dribbling: s(base.dribbling),
    ballControl: s(base.ballControl),
    passing: s(base.passing),
    throughPass: s(base.throughPass),
    shooting: s(base.shooting),
    finishing: s(base.finishing),
    heading: s(base.heading),
    tackling: s(base.tackling),
    interception: s(base.interception),
    positioning: s(base.positioning),
    reaction: s(base.reaction),
    balance: s(base.balance),
    strength: s(base.strength),
    archetype: mapped.archetype,
    tacticalRole: mapped.tacticalRole,
  };
}

export type ShotDecisionAction = 'shoot' | 'dribble' | 'pass' | 'hold';

export interface ShotDecisionInput {
  distanceToGoal: number;
  lateralAngleAbs: number; // |z| distance from goal center
  shotLaneBlocked: boolean;
  hasOpenTeammate: boolean;
  nearestOpponentDist: number;
  shootingAttr: number;
  finishingAttr: number;
  keeperCenteredOffset: number; // how far keeper is from shot corner
}

/**
 * Evaluates distance, angle, keeper gap, defender pressure, and player skill
 * to decide whether an AI carrier should shoot immediately, pass, dribble, or hold.
 */
export function computeShotDecision(input: ShotDecisionInput): ShotDecisionAction {
  const {
    distanceToGoal,
    lateralAngleAbs,
    shotLaneBlocked,
    hasOpenTeammate,
    nearestOpponentDist,
    shootingAttr,
    finishingAttr,
    keeperCenteredOffset,
  } = input;

  if (![distanceToGoal, lateralAngleAbs, nearestOpponentDist, shootingAttr, finishingAttr].every(Number.isFinite)) {
    return 'dribble';
  }

  const effectiveRange = 13.5 + (shootingAttr - 0.9) * 14.0;
  const sharpAngle = lateralAngleAbs > 8.5 && distanceToGoal < 10.0;
  const heavilyPressed = nearestOpponentDist < 2.2;

  if (distanceToGoal <= 7.2 && !sharpAngle) return 'shoot';

  if (distanceToGoal <= effectiveRange && !sharpAngle) {
    if (!shotLaneBlocked) {
      // Strong finishers take chances from further out or when the keeper leaves a gap.
      if (finishingAttr >= 0.95 || keeperCenteredOffset > 1.1 || distanceToGoal <= 11.2) {
        return 'shoot';
      }
    } else if (hasOpenTeammate && heavilyPressed) {
      return 'pass';
    } else if (!hasOpenTeammate) {
      return 'dribble';
    }
  }

  if (heavilyPressed && hasOpenTeammate) return 'pass';
  if (sharpAngle && hasOpenTeammate) return 'pass';
  if (distanceToGoal > effectiveRange && hasOpenTeammate && shotLaneBlocked) return 'pass';
  if (nearestOpponentDist > 4.2) return 'dribble';
  return hasOpenTeammate ? 'pass' : 'hold';
}

/**
 * Computes realistic horizontal pass inaccuracy in radians driven by
 * passing skill and defender closing pressure. Zero pressure + elite passer = laser accurate.
 */
export function computePassErrorRad(
  passingAttr: number,
  nearestOpponentDist: number,
  isThrough: boolean
): number {
  const safePass = Number.isFinite(passingAttr) ? Math.max(0.5, Math.min(1.3, passingAttr)) : 1.0;
  const safeOpp = Number.isFinite(nearestOpponentDist) ? Math.max(0, nearestOpponentDist) : 6.0;
  const pressure = Math.max(0, Math.min(1, (3.6 - safeOpp) / 3.6));
  const baseErr = isThrough ? 0.055 : 0.032;
  const skillScale = Math.max(0.35, 1.38 - safePass * 0.65);
  return (baseErr + pressure * 0.095) * skillScale;
}

export interface ThroughPassLeadInput {
  receiverX: number;
  receiverZ: number;
  receiverVx: number;
  receiverVz: number;
  attackDir: 1 | -1;
  throughPassAttr: number;
  nearestDefenderX: number;
  pitchHalfLength: number;
  pitchHalfWidth: number;
}

/**
 * Projects a through-ball target into open space ahead of a running teammate,
 * adjusted by playmaker vision and clamped cleanly inside playable boundaries.
 */
export function computeThroughPassLead(input: ThroughPassLeadInput): { x: number; z: number } {
  const {
    receiverX,
    receiverZ,
    receiverVx,
    receiverVz,
    attackDir,
    throughPassAttr,
    nearestDefenderX,
    pitchHalfLength,
    pitchHalfWidth,
  } = input;

  const skillBonus = Math.max(0.75, Math.min(1.25, throughPassAttr));
  const defenderBehindGap = (nearestDefenderX - receiverX) * attackDir;
  // Push ball deeper into space when there is room behind the backline!
  const spaceBonus = defenderBehindGap > -1.0 && defenderBehindGap < 4.5 ? 4.4 : 3.2;
  const leadTime = 0.58 * skillBonus;

  const rawX = receiverX + receiverVx * leadTime + attackDir * spaceBonus * skillBonus;
  const rawZ = receiverZ + receiverVz * (leadTime * 0.85);

  return {
    x: Math.max(-pitchHalfLength + 1.8, Math.min(pitchHalfLength - 1.8, rawX)),
    z: Math.max(-pitchHalfWidth + 1.6, Math.min(pitchHalfWidth - 1.6, rawZ)),
  };
}

export interface SaveProbabilityInput {
  shotSpeed: number;
  lateralOffset: number;
  ballHeight: number;
  distanceToGoal: number;
  reactionAttr: number;
  positioningAttr: number;
}

/**
 * Deterministic save-quality score (0..1) combining keeper reflexes, positioning,
 * shot pace, corner placement, and shooting distance so keepers are sharp yet beatable.
 */
export function computeSaveQualityScore(input: SaveProbabilityInput): number {
  const { shotSpeed, lateralOffset, ballHeight, distanceToGoal, reactionAttr, positioningAttr } = input;
  if (![shotSpeed, lateralOffset, ballHeight, distanceToGoal, reactionAttr, positioningAttr].every(Number.isFinite)) {
    return 0.5;
  }
  const speedPenalty = Math.max(0, (shotSpeed - 12) / 22) * 0.42;
  const cornerPenalty = Math.min(0.45, Math.abs(lateralOffset) / 6.2);
  const heightPenalty = Math.max(0, (ballHeight - 1.45) / 2.0) * 0.16;
  const distanceBonus = Math.min(0.24, Math.max(0, (distanceToGoal - 6) / 20) * 0.24);
  const skillBonus = (reactionAttr - 1.0) * 0.35 + (positioningAttr - 1.0) * 0.28;
  return Math.max(0.08, Math.min(0.96, 0.72 + distanceBonus + skillBonus - speedPenalty - cornerPenalty - heightPenalty));
}

export type BallImpactOutcome = 'absorb' | 'rebound' | 'stumble';

export interface BallImpactInput {
  ballSpeed: number;
  balanceAttr: number;
  strengthAttr: number;
  roll: number;
  bodyHeight: number;
}

/**
 * Physically grounded player-ball hit outcome:
 * slow balls absorb/trap cleanly, medium/hard hits rebound while keeping balanced
 * players upright, and only extreme rockets against weak/off-balance players can stumble.
 */
export function computeImpactResponse(input: BallImpactInput): {
  outcome: BallImpactOutcome;
  pushSpeed: number;
  reboundScale: number;
} {
  const { ballSpeed, balanceAttr, strengthAttr, roll, bodyHeight } = input;
  if (![ballSpeed, balanceAttr, strengthAttr, roll, bodyHeight].every(Number.isFinite)) {
    return { outcome: 'rebound', pushSpeed: 2.0, reboundScale: 0.55 };
  }

  if (ballSpeed < 9.5) {
    return { outcome: 'absorb', pushSpeed: Math.max(0.4, ballSpeed * 0.08), reboundScale: 0.35 };
  }

  const poise = balanceAttr * 0.55 + strengthAttr * 0.45;
  const stumbleThreshold = 23.5 + poise * 4.2;
  const stumbleChance = ballSpeed >= stumbleThreshold
    ? Math.max(0.05, Math.min(0.28, (ballSpeed - stumbleThreshold) * 0.04 + 0.08))
    : 0;

  const outcome: BallImpactOutcome = roll >= 0 && roll < stumbleChance ? 'stumble' : 'rebound';
  const pushSpeed = Math.max(1.2, Math.min(6.0, (ballSpeed * 0.26) / Math.max(0.75, poise)));
  const reboundScale = bodyHeight > 1.35 ? 0.58 : 0.66;
  return { outcome, pushSpeed, reboundScale };
}

export interface HeaderEligibilityInput {
  playerId: number;
  lastHeaderPlayerId: number;
  elapsedSinceLastHeader: number;
  ballY: number;
  distXZ: number;
  isIntendedReceiver: boolean;
  isKeeper: boolean;
  hasBallOwner: boolean;
  playerCooldown: number;
  sameTeamAsLastHeader: boolean;
}

/**
 * Single-action header guard that eliminates teammate ping-pong chains while
 * still allowing legitimate new aerial duels after sufficient travel time.
 */
export function computeHeaderActionEligibility(input: HeaderEligibilityInput): boolean {
  if (input.hasBallOwner || input.isKeeper || input.playerCooldown > 0) return false;
  if (![input.elapsedSinceLastHeader, input.ballY, input.distXZ].every(Number.isFinite)) return false;
  if (input.ballY < 1.55 || input.ballY > 2.85) return false;
  if (input.distXZ > 2.15) return false;
  // Never let the exact same player head twice within the same aerial sequence.
  if (input.playerId === input.lastHeaderPlayerId && input.elapsedSinceLastHeader < 1.25) return false;
  // Block rapid same-team ping-pong chaining directly off a teammate's header.
  if (input.sameTeamAsLastHeader && input.elapsedSinceLastHeader < 1.1) return false;
  // Intended low/chest pass receivers control cleanly rather than popping the ball back up.
  if (input.isIntendedReceiver && input.ballY < 2.05) return false;
  return true;
}
