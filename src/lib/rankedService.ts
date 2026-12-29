import type { RankedMatchPair, RankedQueueEntry } from './rankedMatchmaking';

export interface AuthenticatedRankedPrincipal {
  /** Stable UID obtained only after server-side identity-token verification. */
  uid: string;
}

export interface RankedPlayerProfile {
  uid: string;
  rating: number;
  region: string;
  rankedEligible: boolean;
}

export interface RankedQueueTicket extends RankedQueueEntry {
  /** Server-generated queue identity; never accepted from the client. */
  ticketId: string;
}

export interface RankedServiceDependencies {
  loadProfile(uid: string): Promise<RankedPlayerProfile | null>;
  enqueueIfAbsent(ticket: RankedQueueTicket): Promise<RankedQueueTicket>;
  removeByPlayerId(playerId: string): Promise<boolean>;
  loadQueueState(playerId: string): Promise<RankedQueueState>;
  /**
   * In one durable transaction: choose a compatible pair, mark both tickets
   * matched, and create the match record. No intermediate claimed state may
   * survive without its corresponding match record.
   */
  claimPairAndCreateMatch(now: number): Promise<{ pair: RankedMatchPair; matchId: string } | null>;
}

export type RankedQueueState =
  | { status: 'not_queued' }
  | { status: 'queued'; playerId: string; rating: number; region: string; queuedAt: number; mode: 'ranked-1v1' }
  | { status: 'matched'; playerId: string; matchId: string; matchedAt: number; mode: 'ranked-1v1' };

export interface RankedQueueStatus {
  playerId: string;
  rating: number;
  region: string;
  queuedAt: number;
  mode: 'ranked-1v1';
}

/**
 * Application boundary for ranked queue operations.
 *
 * Authentication and persistence are deliberately injected: callers must
 * verify Firebase ID tokens before constructing the principal, while the
 * repository must implement enqueue/remove/claim with durable atomic writes.
 * Client-supplied player IDs, ratings, regions, and queue timestamps are never
 * trusted by this service.
 */
export class RankedService {
  constructor(private readonly dependencies: RankedServiceDependencies) {}

  async enqueue(
    principal: AuthenticatedRankedPrincipal,
    mode: 'ranked-1v1',
    now: number,
  ): Promise<RankedQueueStatus> {
    if (!principal || typeof principal.uid !== 'string' || !principal.uid.trim()) {
      throw new TypeError('An authenticated player identity is required.');
    }
    if (mode !== 'ranked-1v1') {
      throw new TypeError('Unsupported ranked matchmaking mode.');
    }
    if (!Number.isSafeInteger(now) || now <= 0) {
      throw new RangeError('Queue timestamp must be a positive server timestamp.');
    }

    const profile = await this.dependencies.loadProfile(principal.uid);
    if (!profile || profile.uid !== principal.uid || !profile.rankedEligible) {
      throw new Error('Player is not eligible for ranked matchmaking.');
    }
    if (
      !Number.isInteger(profile.rating) ||
      profile.rating < 100 ||
      profile.rating > 3000 ||
      typeof profile.region !== 'string' ||
      !profile.region.trim()
    ) {
      throw new TypeError('Trusted ranked profile is invalid.');
    }

    const ticket: RankedQueueTicket = {
      ticketId: `ranked:${principal.uid}`,
      playerId: principal.uid,
      rating: profile.rating,
      queuedAt: now,
      mode,
      region: profile.region,
    };
    const stored = await this.dependencies.enqueueIfAbsent(ticket);
    if (
      stored.playerId !== principal.uid ||
      stored.rating !== profile.rating ||
      stored.region !== profile.region ||
      stored.mode !== mode
    ) {
      throw new Error('Queue repository returned a ticket that does not match the trusted profile.');
    }

    return {
      playerId: stored.playerId,
      rating: stored.rating,
      region: stored.region,
      queuedAt: stored.queuedAt,
      mode: stored.mode,
    };
  }

  async queueState(principal: AuthenticatedRankedPrincipal): Promise<RankedQueueState> {
    if (!principal || typeof principal.uid !== 'string' || !principal.uid.trim()) {
      throw new TypeError('An authenticated player identity is required.');
    }
    return this.dependencies.loadQueueState(principal.uid);
  }

  async cancel(principal: AuthenticatedRankedPrincipal): Promise<boolean> {
    if (!principal || typeof principal.uid !== 'string' || !principal.uid.trim()) {
      throw new TypeError('An authenticated player identity is required.');
    }
    return this.dependencies.removeByPlayerId(principal.uid);
  }

  /** Intended for a trusted scheduler/worker, never a public client request. */
  async matchNext(now: number): Promise<{ matchId: string } | null> {
    if (!Number.isSafeInteger(now) || now <= 0) {
      throw new RangeError('Matchmaking time must be a positive server timestamp.');
    }
    const result = await this.dependencies.claimPairAndCreateMatch(now);
    if (!result) return null;
    if (result.pair.playerA.playerId === result.pair.playerB.playerId) {
      throw new Error('A ranked match cannot contain the same player twice.');
    }
    if (!result.matchId.trim()) {
      throw new Error('Atomic matchmaking repository returned an invalid match ID.');
    }
    return { matchId: result.matchId };
  }
}
