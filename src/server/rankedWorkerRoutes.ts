import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import type { RankedMatchmakingWorkerOptions } from './rankedMatchmakingWorker';

export interface RankedWorkerRunner {
  runBatch(options: RankedMatchmakingWorkerOptions): Promise<{
    matchesCreated: number;
    matchIds: string[];
    stoppedBecauseQueueWasEmpty: boolean;
  }>;
}

function authorizedBearer(header: string | undefined, expectedToken: string): boolean {
  if (!header) return false;
  const match = /^Bearer ([A-Za-z0-9_-]{32,})$/.exec(header.trim());
  if (!match) return false;
  const provided = Buffer.from(match[1], 'utf8');
  const expected = Buffer.from(expectedToken, 'utf8');
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

/**
 * Private service-to-service trigger. Never mount this router on the player API
 * or accept timestamps/batch sizes from the request. The server owns both.
 */
export function createRankedWorkerRouter(
  workerToken: string,
  worker: RankedWorkerRunner,
): Router {
  if (typeof workerToken !== 'string' || workerToken.length < 32) {
    throw new Error('Ranked worker token must contain at least 32 characters.');
  }

  const router = Router();
  router.post('/matchmaking/run', async (req, res) => {
    if (!authorizedBearer(req.header('authorization'), workerToken)) {
      res.status(401).json({ error: 'Service authentication required.' });
      return;
    }

    // Keep workload bounded regardless of any untrusted request body.
    try {
      const result = await worker.runBatch({ now: Date.now(), maxMatches: 10 });
      res.status(200).json({
        matchesCreated: result.matchesCreated,
        stoppedBecauseQueueWasEmpty: result.stoppedBecauseQueueWasEmpty,
      });
    } catch {
      res.status(503).json({ error: 'Ranked matchmaking worker is temporarily unavailable.' });
    }
  });
  return router;
}
