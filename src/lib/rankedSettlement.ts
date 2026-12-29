import { getCompetitiveDivision } from './competitiveLadder';
import { calculateCompetitiveRatingChange } from './competitiveRating';

export interface VerifiedRankedMatch {
  matchId: string;
  playerAId: string;
  playerBId: string;
  ratingA: number;
  ratingB: number;
  goalsA: number;
  goalsB: number;
  startedAt: number;
  completedAt: number;
}

export interface RankedPlayerSettlement {
  playerId: string;
  ratingBefore: number;
  ratingChange: number;
  ratingAfter: number;
  divisionAfter: ReturnType<typeof getCompetitiveDivision>;
}

export interface RankedMatchSettlement {
  /** Use as a unique persistence key to make result writes idempotent. */
  settlementId: string;
  outcome: 'team-a-win' | 'draw' | 'team-b-win';
  score: { teamA: number; teamB: number };
  completedAt: number;
  playerA: RankedPlayerSettlement;
  playerB: RankedPlayerSettlement;
}

/**
 * Build a deterministic settlement from a server-verified match record.
 *
 * The caller must load the match record and rating snapshots from trusted
 * server-owned storage. This function does not authenticate users, verify
 * gameplay telemetry, persist results, or prevent replay by itself. Persist
 * settlementId under a unique database constraint in the authoritative API.
 */
export function settleVerifiedRankedMatch(
  match: VerifiedRankedMatch,
): RankedMatchSettlement {
  if (
    typeof match.matchId !== 'string' ||
    match.matchId.trim().length < 8 ||
    match.matchId.length > 128 ||
    typeof match.playerAId !== 'string' ||
    typeof match.playerBId !== 'string' ||
    !match.playerAId.trim() ||
    !match.playerBId.trim() ||
    match.playerAId === match.playerBId
  ) {
    throw new TypeError('Ranked match and participant identities are invalid.');
  }

  if (
    !Number.isInteger(match.goalsA) ||
    !Number.isInteger(match.goalsB) ||
    match.goalsA < 0 ||
    match.goalsB < 0 ||
    match.goalsA > 99 ||
    match.goalsB > 99
  ) {
    throw new RangeError('Ranked match scores must be whole numbers from 0 to 99.');
  }

  const MAX_MATCH_DURATION_MS = 3 * 60 * 60 * 1000;
  if (
    !Number.isSafeInteger(match.startedAt) ||
    !Number.isSafeInteger(match.completedAt) ||
    match.startedAt <= 0 ||
    match.completedAt <= match.startedAt ||
    match.completedAt - match.startedAt > MAX_MATCH_DURATION_MS
  ) {
    throw new RangeError('Ranked match timestamps or duration are invalid.');
  }

  const outcome = match.goalsA > match.goalsB
    ? 'team-a-win'
    : match.goalsA < match.goalsB
      ? 'team-b-win'
      : 'draw';
  const changes = calculateCompetitiveRatingChange(match.ratingA, match.ratingB, outcome);
  const ratingAfterA = match.ratingA + changes.teamA;
  const ratingAfterB = match.ratingB + changes.teamB;

  return {
    settlementId: match.matchId,
    outcome,
    score: { teamA: match.goalsA, teamB: match.goalsB },
    completedAt: match.completedAt,
    playerA: {
      playerId: match.playerAId,
      ratingBefore: match.ratingA,
      ratingChange: changes.teamA,
      ratingAfter: ratingAfterA,
      divisionAfter: getCompetitiveDivision(ratingAfterA),
    },
    playerB: {
      playerId: match.playerBId,
      ratingBefore: match.ratingB,
      ratingChange: changes.teamB,
      ratingAfter: ratingAfterB,
      divisionAfter: getCompetitiveDivision(ratingAfterB),
    },
  };
}
