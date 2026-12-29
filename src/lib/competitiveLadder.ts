export type CompetitiveDivision =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Elite'
  | 'Legend';

export interface MatchmakingRatingWindow {
  minRating: number;
  maxRating: number;
}

export interface CompetitiveStanding {
  playerId: string;
  displayName: string;
  rating: number;
  wins: number;
  goalDifference: number;
}

/** Map an established rating to its visible ranked division. */
export function getCompetitiveDivision(rating: number): CompetitiveDivision {
  if (!Number.isInteger(rating) || rating < 100 || rating > 3000) {
    throw new RangeError('Rating must be a whole number from 100 to 3000.');
  }

  if (rating < 800) return 'Bronze';
  if (rating < 1100) return 'Silver';
  if (rating < 1400) return 'Gold';
  if (rating < 1700) return 'Platinum';
  if (rating < 2000) return 'Diamond';
  if (rating < 2300) return 'Elite';
  return 'Legend';
}

/**
 * Expand a symmetric matchmaking search window as queue time grows.
 * The authoritative matchmaking service should apply this to trusted ratings.
 */
export function getMatchmakingRatingWindow(
  rating: number,
  elapsedSeconds: number,
  initialRange = 100,
  expansionEverySeconds = 10,
  expansionStep = 50,
  maximumRange = 500,
): MatchmakingRatingWindow {
  if (!Number.isInteger(rating) || rating < 100 || rating > 3000) {
    throw new RangeError('Rating must be a whole number from 100 to 3000.');
  }
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    throw new RangeError('Queue time must be a non-negative number.');
  }
  if (
    !Number.isFinite(initialRange) ||
    !Number.isFinite(expansionEverySeconds) ||
    !Number.isFinite(expansionStep) ||
    !Number.isFinite(maximumRange) ||
    initialRange < 0 ||
    expansionEverySeconds <= 0 ||
    expansionStep < 0 ||
    maximumRange < initialRange
  ) {
    throw new RangeError('Invalid matchmaking expansion settings.');
  }

  const expansions = Math.floor(elapsedSeconds / expansionEverySeconds);
  const range = Math.min(maximumRange, initialRange + expansions * expansionStep);
  return {
    minRating: Math.max(100, rating - range),
    maxRating: Math.min(3000, rating + range),
  };
}

/** Sort trusted leaderboard entries without mutating the caller's array. */
export function rankCompetitiveStandings(
  standings: CompetitiveStanding[],
): CompetitiveStanding[] {
  const ids = new Set<string>();
  for (const standing of standings) {
    if (!standing.playerId.trim() || ids.has(standing.playerId)) {
      throw new TypeError('Leaderboard player IDs must be non-empty and unique.');
    }
    ids.add(standing.playerId);
    if (
      !standing.displayName.trim() ||
      !Number.isInteger(standing.rating) ||
      standing.rating < 100 ||
      standing.rating > 3000 ||
      !Number.isInteger(standing.wins) ||
      standing.wins < 0 ||
      !Number.isInteger(standing.goalDifference)
    ) {
      throw new TypeError('Leaderboard entries contain invalid player statistics.');
    }
  }

  return [...standings].sort(
    (a, b) =>
      b.rating - a.rating ||
      b.wins - a.wins ||
      b.goalDifference - a.goalDifference ||
      a.playerId.localeCompare(b.playerId),
  );
}
