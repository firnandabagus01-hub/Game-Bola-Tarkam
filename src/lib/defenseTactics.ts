export type SwipeGestureDirection = 'tap' | 'up' | 'down' | 'left' | 'right' | 'diagonal';

/**
 * Classifies touch/pointer swipe gestures on action buttons (OPER, TEROBOS, TEMBAK, JURUS).
 * Vertical swipes use a slightly forgiving ratio so thumbs don't accidentally aim sideways.
 */
export function classifyActionSwipe(
  dx: number,
  dy: number,
  minDistance = 24,
  verticalDominance = 1.05
): SwipeGestureDirection {
  const length = Math.hypot(dx, dy);
  if (length < minDistance) return 'tap';
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absY >= absX * verticalDominance) return dy < 0 ? 'up' : 'down';
  if (absX >= absY * verticalDominance) return dx > 0 ? 'right' : 'left';
  return 'diagonal';
}

export interface DefenseZoneTargetParams {
  role: 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER';
  attackDir: 1 | -1;
  carrierX: number;
  carrierZ: number;
  homeX: number;
  homeZ: number;
  playerX: number;
  playerZ: number;
  pitchHalfL: number;
  pitchHalfW: number;
  isLastOutfieldDefender: boolean;
  mostDangerousOppX?: number;
  mostDangerousOppZ?: number;
  hasDangerousOpp?: boolean;
  baseTargetX: number;
  baseTargetZ: number;
}

export interface DefenseZoneTarget {
  x: number;
  z: number;
  shouldSprint: boolean;
  isActiveIntercept: boolean;
}

/**
 * Computes an active, zone-aware defensive target so defenders never sit stranded
 * in a corner while an opponent drives straight through the central corridor.
 */
export function computeActiveDefenseTarget(p: DefenseZoneTargetParams): DefenseZoneTarget {
  const ownGoalX = -p.attackDir * p.pitchHalfL;
  const distCarrierToOwnGoal = (p.carrierX - ownGoalX) * p.attackDir; // 0 = on our goal line, 2*halfL = opp goal
  const carrierInDangerHalf = distCarrierToOwnGoal <= p.pitchHalfL + 5.5;
  const carrierCentral = Math.abs(p.carrierZ) <= 8.5;
  const defenderBehindOrCorner = Math.abs(p.playerZ - p.carrierZ) >= 4.2 || (p.carrierX - p.playerX) * p.attackDir > 2.2;

  // Last defender (or sole backline player) MUST slide goal-side into the central lane
  // to block the shot & intercept the carrier — never wait stuck out wide or behind.
  if (p.isLastOutfieldDefender && (carrierInDangerHalf || p.role === 'DEFENDER')) {
    const closeDist = distCarrierToOwnGoal <= 16 ? 2.1 : carrierCentral ? 2.8 : 3.4;
    const goalSideX = ownGoalX + (p.carrierX - ownGoalX) * 0.72;
    const interceptX = p.carrierX - p.attackDir * closeDist;
    const targetX = p.attackDir === 1
      ? Math.max(ownGoalX + 2.8, Math.min(interceptX, goalSideX + 2.4))
      : Math.min(ownGoalX - 2.8, Math.max(interceptX, goalSideX - 2.4));
    // Slide hard toward the ball-to-goal shooting line
    const lineWeight = distCarrierToOwnGoal <= 18 ? 0.86 : 0.72;
    const targetZ = p.carrierZ * lineWeight;
    return {
      x: Math.max(-p.pitchHalfL + 2.8, Math.min(p.pitchHalfL - 2.8, targetX)),
      z: Math.max(-p.pitchHalfW + 1.8, Math.min(p.pitchHalfW - 1.8, targetZ)),
      shouldSprint: distCarrierToOwnGoal <= p.pitchHalfL + 2.0 || defenderBehindOrCorner,
      isActiveIntercept: true,
    };
  }

  // Defenders and midfielders step across to shut down central gaps & passing lanes.
  if ((p.role === 'DEFENDER' || p.role === 'MIDFIELDER') && carrierInDangerHalf) {
    let laneX = p.baseTargetX;
    let laneZ = p.baseTargetZ;
    if (p.hasDangerousOpp && p.mostDangerousOppX !== undefined && p.mostDangerousOppZ !== undefined) {
      // Cut the passing lane between the ball carrier and the dangerous attacker
      const cutX = p.carrierX * 0.42 + p.mostDangerousOppX * 0.58 - p.attackDir * 0.9;
      const cutZ = p.carrierZ * 0.42 + p.mostDangerousOppZ * 0.58;
      const blend = p.role === 'DEFENDER' ? 0.68 : 0.58;
      laneX = p.baseTargetX * (1 - blend) + cutX * blend;
      laneZ = p.baseTargetZ * (1 - blend) + cutZ * blend;
    } else {
      // Squeeze toward the carrier and goal-side corridor within zone limits
      const stepX = p.carrierX - p.attackDir * (p.role === 'DEFENDER' ? 4.4 : 2.6);
      const stepZ = p.carrierZ * 0.65 + p.homeZ * 0.35;
      laneX = p.baseTargetX * 0.38 + stepX * 0.62;
      laneZ = p.baseTargetZ * 0.38 + stepZ * 0.62;
    }

    // Tether defenders reasonably to their horizontal zone when far from ball,
    // except if the ball is central inside the danger zone.
    const maxZoneDriftZ = carrierCentral && distCarrierToOwnGoal <= 20 ? 13.5 : 10.5;
    const clampedZ = Math.max(p.homeZ - maxZoneDriftZ, Math.min(p.homeZ + maxZoneDriftZ, laneZ));
    return {
      x: Math.max(-p.pitchHalfL + 2.8, Math.min(p.pitchHalfL - 2.8, laneX)),
      z: Math.max(-p.pitchHalfW + 1.8, Math.min(p.pitchHalfW - 1.8, clampedZ)),
      shouldSprint: distCarrierToOwnGoal <= 20 || Math.hypot(laneX - p.playerX, clampedZ - p.playerZ) > 3.2,
      isActiveIntercept: true,
    };
  }

  // Wingers & strikers tuck in slightly to block forward passes when their team loses possession.
  if ((p.role === 'WINGER' || p.role === 'STRIKER') && carrierInDangerHalf) {
    const tuckBlend = p.role === 'WINGER' ? 0.38 : 0.28;
    const targetX = p.baseTargetX * (1 - tuckBlend) + (p.carrierX + p.attackDir * 2.5) * tuckBlend;
    const targetZ = p.baseTargetZ * (1 - tuckBlend) + p.carrierZ * tuckBlend;
    return {
      x: Math.max(-p.pitchHalfL + 2.8, Math.min(p.pitchHalfL - 2.8, targetX)),
      z: Math.max(-p.pitchHalfW + 1.8, Math.min(p.pitchHalfW - 1.8, targetZ)),
      shouldSprint: false,
      isActiveIntercept: false,
    };
  }

  return {
    x: p.baseTargetX,
    z: p.baseTargetZ,
    shouldSprint: false,
    isActiveIntercept: false,
  };
}

export interface TurnoverCandidate {
  id: number;
  teamId: 0 | 1;
  role: 'KEEPER' | 'DEFENDER' | 'MIDFIELDER' | 'WINGER' | 'STRIKER';
  x: number;
  z: number;
  stunTimer: number;
  slideTimer: number;
}

/**
 * Selects the best teammate cursor target when possession is lost to an opponent.
 * Prioritizes the closest available outfield player to the ball-carrying opponent,
 * with a slight bonus for already being goal-side.
 */
export function findNearestTurnoverDefenderId(
  players: readonly TurnoverCandidate[],
  userTeamId: 0 | 1,
  ballCarrierX: number,
  ballCarrierZ: number,
  ownGoalX: number
): number | null {
  if (![ballCarrierX, ballCarrierZ, ownGoalX].every(Number.isFinite)) return null;
  let bestId: number | null = null;
  let bestScore = Infinity;

  for (const p of players) {
    if (
      p.teamId !== userTeamId ||
      p.role === 'KEEPER' ||
      p.stunTimer > 0 ||
      p.slideTimer > 0 ||
      ![p.id, p.x, p.z].every(Number.isFinite)
    ) continue;

    const dist = Math.hypot(p.x - ballCarrierX, p.z - ballCarrierZ);
    const pGoalDist = Math.abs(p.x - ownGoalX);
    const carrierGoalDist = Math.abs(ballCarrierX - ownGoalX);
    const goalSideBonus = pGoalDist <= carrierGoalDist + 0.6 ? -1.15 : 0.75;
    const score = dist + goalSideBonus;
    if (score < bestScore) {
      bestScore = score;
      bestId = p.id;
    }
  }

  return bestId;
}

/**
 * Picks replay animation clip with speed hysteresis to avoid rapid reset/flicker
 * when interpolated speed hovers near a threshold.
 */
export function pickReplayClipKey(
  prevClip: 'idle' | 'walk' | 'run' | 'slide' | 'save',
  planarSpeed: number,
  animHint?: string
): 'idle' | 'walk' | 'run' | 'slide' | 'save' {
  if (animHint === 'save') return 'save';
  if (animHint === 'slide') return 'slide';
  if (prevClip === 'run') {
    if (planarSpeed <= 0.32) return 'idle';
    if (planarSpeed <= 3.35) return 'walk';
    return 'run';
  }
  if (prevClip === 'walk') {
    if (planarSpeed >= 4.25) return 'run';
    if (planarSpeed <= 0.28) return 'idle';
    return 'walk';
  }
  if (planarSpeed >= 4.25) return 'run';
  if (planarSpeed >= 0.48) return 'walk';
  return 'idle';
}
