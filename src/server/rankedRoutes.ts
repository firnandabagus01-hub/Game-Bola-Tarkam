import { Router, type RequestHandler } from 'express';
import { getRankedPrincipal } from './firebaseRankedAuth';
import type { RankedService } from '../lib/rankedService';

/**
 * Creates player-facing Ranked queue routes. Firebase authentication is
 * supplied by the caller and applied before either handler. Player identity,
 * rating, region, and queue time are always derived on the server.
 *
 * This router intentionally has no public matchmaking-worker or score-submit
 * endpoint. Those require separate trusted worker/gameplay-verification paths.
 */
export function createRankedRouter(
  authenticate: RequestHandler,
  service: RankedService,
): Router {
  const router = Router();
  router.use(authenticate);

  router.post('/queue', async (req, res) => {
    if (req.body?.mode !== 'ranked-1v1') {
      res.status(400).json({ error: 'Unsupported ranked mode.' });
      return;
    }

    try {
      const status = await service.enqueue(
        getRankedPrincipal(res),
        'ranked-1v1',
        Date.now(),
      );
      res.status(202).json(status);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('not eligible')) {
        res.status(403).json({ error: 'Player is not eligible for ranked matchmaking.' });
        return;
      }
      if (message.includes('already has') || message.includes('already queued')) {
        res.status(409).json({ error: 'Player already has an active ranked queue state.' });
        return;
      }
      if (error instanceof TypeError || error instanceof RangeError) {
        res.status(400).json({ error: 'Invalid ranked queue request.' });
        return;
      }
      res.status(500).json({ error: 'Ranked matchmaking is temporarily unavailable.' });
    }
  });

  router.delete('/queue', async (_req, res) => {
    try {
      const cancelled = await service.cancel(getRankedPrincipal(res));
      res.status(200).json({ cancelled });
    } catch {
      res.status(500).json({ error: 'Ranked matchmaking is temporarily unavailable.' });
    }
  });

  return router;
}
