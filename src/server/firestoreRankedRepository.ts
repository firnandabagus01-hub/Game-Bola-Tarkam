import { findRankedMatchPair, type RankedMatchPair, type RankedQueueEntry } from '../lib/rankedMatchmaking';
import type {
  RankedPlayerProfile,
  RankedQueueTicket,
  RankedServiceDependencies,
} from '../lib/rankedService';

/**
 * Small structural port matching the Firestore Admin SDK operations used here.
 * Pass an Admin Firestore instance through a typed adapter at server startup;
 * never expose this repository to browser code.
 */
export interface RankedFirestoreDocumentReference {
  readonly id: string;
}

export interface RankedFirestoreDocumentSnapshot {
  readonly id: string;
  readonly exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface RankedFirestoreQuerySnapshot {
  readonly docs: RankedFirestoreDocumentSnapshot[];
}

export interface RankedFirestoreQuery {
  orderBy(field: string, direction: 'asc' | 'desc'): RankedFirestoreQuery;
  limit(count: number): RankedFirestoreQuery;
}

export interface RankedFirestoreCollection {
  doc(id?: string): RankedFirestoreDocumentReference;
  orderBy(field: string, direction: 'asc' | 'desc'): RankedFirestoreQuery;
}

export interface RankedFirestoreTransaction {
  get(reference: RankedFirestoreDocumentReference): Promise<RankedFirestoreDocumentSnapshot>;
  get(query: RankedFirestoreQuery): Promise<RankedFirestoreQuerySnapshot>;
  set(reference: RankedFirestoreDocumentReference, data: Record<string, unknown>): RankedFirestoreTransaction;
  delete(reference: RankedFirestoreDocumentReference): RankedFirestoreTransaction;
}

export interface RankedFirestorePort {
  collection(name: string): RankedFirestoreCollection;
  runTransaction<T>(work: (transaction: RankedFirestoreTransaction) => Promise<T>): Promise<T>;
}

function asProfile(uid: string, data: Record<string, unknown> | undefined): RankedPlayerProfile | null {
  if (!data) return null;
  return {
    uid,
    rating: data.rating as number,
    region: data.region as string,
    rankedEligible: data.rankedEligible === true,
  };
}

function asQueueEntry(
  id: string,
  data: Record<string, unknown> | undefined,
): RankedQueueTicket | null {
  if (!data || data.status !== 'queued') return null;
  return {
    ticketId: typeof data.ticketId === 'string' ? data.ticketId : `ranked:${id}`,
    playerId: id,
    rating: data.rating as number,
    queuedAt: data.queuedAt as number,
    mode: data.mode as 'ranked-1v1',
    region: data.region as string,
  };
}

function assertValidTicket(ticket: RankedQueueTicket): void {
  if (
    !ticket.playerId.trim() ||
    ticket.ticketId !== `ranked:${ticket.playerId}` ||
    !Number.isInteger(ticket.rating) ||
    ticket.rating < 100 ||
    ticket.rating > 3000 ||
    !Number.isSafeInteger(ticket.queuedAt) ||
    ticket.queuedAt <= 0 ||
    ticket.mode !== 'ranked-1v1' ||
    !ticket.region.trim()
  ) {
    throw new TypeError('Refusing to persist an invalid ranked queue ticket.');
  }
}

/**
 * Durable Firestore repository for RankedService.
 *
 * Queue writes and pair-claim/match creation use Firestore transactions.
 * The matcher reads a bounded oldest-first queue window; a successful pair is
 * marked matched and its match record is created in the same transaction.
 */
export class FirestoreRankedRepository {
  constructor(private readonly firestore: RankedFirestorePort) {}

  readonly dependencies: RankedServiceDependencies = {
    loadProfile: (uid) => this.loadProfile(uid),
    enqueueIfAbsent: (ticket) => this.enqueueIfAbsent(ticket),
    removeByPlayerId: (uid) => this.removeByPlayerId(uid),
    claimPairAndCreateMatch: (now) => this.claimPairAndCreateMatch(now),
  };

  async loadProfile(uid: string): Promise<RankedPlayerProfile | null> {
    const snapshot = await this.firestore.collection('players').doc(uid);
    // Profiles are read in a transaction to keep the port limited to Admin
    // operations and to ensure a consistent document snapshot.
    return this.firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(snapshot);
      return current.exists ? asProfile(uid, current.data()) : null;
    });
  }

  async enqueueIfAbsent(ticket: RankedQueueTicket): Promise<RankedQueueTicket> {
    assertValidTicket(ticket);
    const reference = this.firestore.collection('rankedQueue').doc(ticket.playerId);
    return this.firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(reference);
      if (current.exists) {
        const existing = asQueueEntry(current.id, current.data());
        if (!existing) throw new Error('Player already has a non-queue ranked state.');
        return existing;
      }
      transaction.set(reference, {
        ticketId: ticket.ticketId,
        playerId: ticket.playerId,
        rating: ticket.rating,
        queuedAt: ticket.queuedAt,
        mode: ticket.mode,
        region: ticket.region,
        status: 'queued',
      });
      return ticket;
    });
  }

  async removeByPlayerId(playerId: string): Promise<boolean> {
    const reference = this.firestore.collection('rankedQueue').doc(playerId);
    return this.firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(reference);
      if (!current.exists || current.data()?.status !== 'queued') return false;
      transaction.delete(reference);
      return true;
    });
  }

  async claimPairAndCreateMatch(
    now: number,
  ): Promise<{ pair: RankedMatchPair; matchId: string } | null> {
    if (!Number.isSafeInteger(now) || now <= 0) {
      throw new RangeError('Matchmaking time must be a positive server timestamp.');
    }

    const queue = this.firestore.collection('rankedQueue');
    const matchReference = this.firestore.collection('rankedMatches').doc();
    const query = queue.orderBy('queuedAt', 'asc').limit(100);

    return this.firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(query);
      const entries = snapshot.docs
        .map((document) => asQueueEntry(document.id, document.data()))
        .filter((entry): entry is RankedQueueTicket => entry !== null);
      const pair = findRankedMatchPair(entries, now);
      if (!pair) return null;

      const playerARef = queue.doc(pair.playerA.playerId);
      const playerBRef = queue.doc(pair.playerB.playerId);
      // Both queue documents have already been read by the query. All writes
      // and the match record are committed atomically by Firestore.
      transaction.set(playerARef, {
        ...pair.playerA,
        status: 'matched',
        matchId: matchReference.id,
        matchedAt: now,
      });
      transaction.set(playerBRef, {
        ...pair.playerB,
        status: 'matched',
        matchId: matchReference.id,
        matchedAt: now,
      });
      transaction.set(matchReference, {
        matchId: matchReference.id,
        playerAId: pair.playerA.playerId,
        playerBId: pair.playerB.playerId,
        ratingA: pair.playerA.rating,
        ratingB: pair.playerB.rating,
        region: pair.playerA.region,
        mode: 'ranked-1v1',
        status: 'created',
        createdAt: now,
      });
      return { pair, matchId: matchReference.id };
    });
  }
}
