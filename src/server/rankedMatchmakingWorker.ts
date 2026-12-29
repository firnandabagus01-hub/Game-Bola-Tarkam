import type { RankedService } from '../lib/rankedService';

export interface RankedMatchmakingWorkerOptions {
  /** Server clock value captured once for the whole batch. */
  now: number;
  /** Bound work per invocation so a scheduled run cannot loop indefinitely. */
  maxMatches?: number;
}

export interface RankedMatchmakingWorkerResult {
  matchesCreated: number;
  matchIds: string[];
  stoppedBecauseQueueWasEmpty: boolean;
}

const MAX_MATCHES_PER_BATCH = 25;

/**
 * Trusted server-side batch runner.
 *
 * This module deliberately exposes no HTTP route and accepts no player,
 * rating, region, or match data from callers. A trusted scheduler may invoke
 * runBatch periodically. Every individual claim and match creation remains
 * atomic inside the Firestore repository, so overlapping invocations cannot
 * intentionally reuse a successfully claimed ticket.
 */
export function createRankedMatchmakingWorker(
  service: Pick<RankedService, 'matchNext'>,
) {
  return {
    async runBatch(
      options: RankedMatchmakingWorkerOptions,
    ): Promise<RankedMatchmakingWorkerResult> {
      if (!Number.isSafeInteger(options.now) || options.now <= 0) {
        throw new RangeError('Worker time must be a positive server timestamp.');
      }
      const maxMatches = options.maxMatches ?? 10;
      if (
        !Number.isSafeInteger(maxMatches) ||
        maxMatches < 1 ||
        maxMatches > MAX_MATCHES_PER_BATCH
      ) {
        throw new RangeError(`Worker batch size must be between 1 and ${MAX_MATCHES_PER_BATCH}.`);
      }

      const matchIds: string[] = [];
      let stoppedBecauseQueueWasEmpty = false;
      for (let index = 0; index < maxMatches; index += 1) {
        const result = await service.matchNext(options.now);
        if (!result) {
          stoppedBecauseQueueWasEmpty = true;
          break;
        }
        if (!result.matchId.trim() || matchIds.includes(result.matchId)) {
          throw new Error('Matchmaking repository returned an invalid or duplicate match ID.');
        }
        matchIds.push(result.matchId);
      }

      return {
        matchesCreated: matchIds.length,
        matchIds,
        stoppedBecauseQueueWasEmpty,
      };
    },
  };
}
