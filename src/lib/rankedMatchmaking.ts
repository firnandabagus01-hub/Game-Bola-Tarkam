import { getMatchmakingRatingWindow } from './competitiveLadder';

export interface RankedQueueEntry {
  playerId: string;
  rating: number;
  queuedAt: number;
  mode: 'ranked-1v1';
  region: string;
}

export interface RankedMatchPair {
  playerA: RankedQueueEntry;
  playerB: RankedQueueEntry;
  ratingGap: number;
  waitSecondsA: number;
  waitSecondsB: number;
}

/**
 * Select a fair 1v1 pair from trusted server-side queue entries.
 *
 * The caller must obtain player identity, rating, region, and queuedAt from
 * server-owned storage. Never accept those fields as authoritative client input.
 */
export function findRankedMatchPair(
  entries: RankedQueueEntry[],
  now: number,
): RankedMatchPair | null {
  if (!Number.isFinite(now) || now < 0) {
    throw new RangeError('Current queue time must be a non-negative timestamp.');
  }

  const ids = new Set<string>();
  for (const entry of entries) {
    if (
      !entry.playerId.trim() ||
      ids.has(entry.playerId) ||
      !Number.isInteger(entry.rating) ||
      entry.rating < 100 ||
      entry.rating > 3000 ||
      !Number.isFinite(entry.queuedAt) ||
      entry.queuedAt < 0 ||
      entry.queuedAt > now ||
      entry.mode !== 'ranked-1v1' ||
      !entry.region.trim()
    ) {
      throw new TypeError('Ranked queue contains an invalid or duplicate entry.');
    }
    ids.add(entry.playerId);
  }

  const ordered = [...entries].sort(
    (a, b) => a.queuedAt - b.queuedAt || a.playerId.localeCompare(b.playerId),
  );

  for (let i = 0; i < ordered.length; i += 1) {
    const playerA = ordered[i];
    const waitSecondsA = Math.floor((now - playerA.queuedAt) / 1000);
    const windowA = getMatchmakingRatingWindow(playerA.rating, waitSecondsA);

    const candidates = ordered
      .slice(i + 1)
      .filter((candidate) => {
        if (candidate.playerId === playerA.playerId || candidate.mode !== playerA.mode) {
          return false;
        }
        if (candidate.region !== playerA.region) return false;

        const waitSecondsB = Math.floor((now - candidate.queuedAt) / 1000);
        const windowB = getMatchmakingRatingWindow(candidate.rating, waitSecondsB);
        return (
          candidate.rating >= windowA.minRating &&
          candidate.rating <= windowA.maxRating &&
          playerA.rating >= windowB.minRating &&
          playerA.rating <= windowB.maxRating
        );
      })
      .sort(
        (a, b) =>
          Math.abs(a.rating - playerA.rating) - Math.abs(b.rating - playerA.rating) ||
          a.queuedAt - b.queuedAt ||
          a.playerId.localeCompare(b.playerId),
      );

    const playerB = candidates[0];
    if (!playerB) continue;

    return {
      playerA,
      playerB,
      ratingGap: Math.abs(playerA.rating - playerB.rating),
      waitSecondsA,
      waitSecondsB: Math.floor((now - playerB.queuedAt) / 1000),
    };
  }

  return null;
}
