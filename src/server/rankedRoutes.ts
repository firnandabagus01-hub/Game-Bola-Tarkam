import { Router, type RequestHandler } from 'express';
import { getRankedPrincipal } from './firebaseRankedAuth';
import type { RankedService } from '../lib/rankedService';

export interface RankedProfileSnapshot {
  uid: string;
  rating: number;
  region: string;
  rankedEligible: boolean;
}

export type EnsureRankedProfile = (
  uid: string,
  now: number,
) => Promise<{ profile: RankedProfileSnapshot; created: boolean }>;

/**
 * Authenticated player routes. Identity, rating, region, and queue time are
 * derived on the server. Profile creation never accepts client-selected
 * competitive fields.
 */
export function createRankedRouter(
  authenticate: RequestHandler,
  service: RankedService,
  ensureProfile?: EnsureRankedProfile,
): Router {
  const router = Router();
  router.use(authenticate);

  router.post('/profile', async (_req, res) => {
    if (!ensureProfile) {
      res.status(503).json({ error: 'Ranked profile provisioning is unavailable.' });
      return;
    }
    try {
      const result = await ensureProfile(getRankedPrincipal(res).uid, Date.now());
      res.status(result.created ? 201 : 200).json(result.profile);
    } catch {
      res.status(503).json({ error: 'Ranked profile provisioning is temporarily unavailable.' });
    }
  });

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

  router.get('/queue', async (_req, res) => {
    try {
      const state = await service.queueState(getRankedPrincipal(res));
      res.status(200).json(state);
    } catch {
      res.status(500).json({ error: 'Ranked queue status is temporarily unavailable.' });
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
