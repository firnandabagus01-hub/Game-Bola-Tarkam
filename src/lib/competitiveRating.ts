export type CompetitiveMatchOutcome = 'team-a-win' | 'draw' | 'team-b-win';

export interface CompetitiveRatingChange {
  teamA: number;
  teamB: number;
  expectedA: number;
  expectedB: number;
}

/**
 * Calculate a zero-sum Elo update for a completed, trusted match.
 *
 * Call this only after the authoritative match service has verified the
 * participants and final score. A client-reported result is not proof of a
 * ranked match outcome.
 */
export function calculateCompetitiveRatingChange(
  ratingA: number,
  ratingB: number,
  outcome: CompetitiveMatchOutcome,
  kFactor = 32,
): CompetitiveRatingChange {
  if (
    !Number.isInteger(ratingA) ||
    !Number.isInteger(ratingB) ||
    ratingA < 100 ||
    ratingA > 3000 ||
    ratingB < 100 ||
    ratingB > 3000
  ) {
    throw new RangeError('Competitive ratings must be whole numbers from 100 to 3000.');
  }

  if (!['team-a-win', 'draw', 'team-b-win'].includes(outcome)) {
    throw new TypeError('Unsupported competitive match outcome.');
  }

  if (!Number.isFinite(kFactor) || kFactor < 8 || kFactor > 64) {
    throw new RangeError('K-factor must be between 8 and 64.');
  }

  const expectedA = 1 / (1 + 10 ** ((ratingB - ratingA) / 400));
  const expectedB = 1 - expectedA;
  const actualA = outcome === 'team-a-win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  const changeA = Math.round(kFactor * (actualA - expectedA));

  const normalizedChange = changeA === 0 ? 0 : changeA;
  return {
    teamA: normalizedChange,
    teamB: normalizedChange === 0 ? 0 : -normalizedChange,
    expectedA,
    expectedB,
  };
}
