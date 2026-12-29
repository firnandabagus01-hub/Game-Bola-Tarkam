import { findRankedMatchPair, type RankedMatchPair, type RankedQueueEntry } from '../lib/rankedMatchmaking';
import { settleVerifiedRankedMatch, type RankedMatchSettlement } from '../lib/rankedSettlement';
import type {
  RankedPlayerProfile,
  RankedQueueTicket,
  RankedQueueState,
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
  set(
    reference: RankedFirestoreDocumentReference,
    data: Record<string, unknown>,
    options?: { merge?: boolean },
  ): RankedFirestoreTransaction;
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
    loadQueueState: (uid) => this.loadQueueState(uid),
    claimPairAndCreateMatch: (now) => this.claimPairAndCreateMatch(now),
  };

  async loadProfile(uid: string): Promise<RankedPlayerProfile | null> {
    const snapshot = this.firestore.collection('players').doc(uid);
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

  async loadQueueState(playerId: string): Promise<RankedQueueState> {
    if (!playerId.trim()) throw new TypeError('A player ID is required.');
    const reference = this.firestore.collection('rankedQueue').doc(playerId);
    return this.firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(reference);
      if (!current.exists) return { status: 'not_queued' };
      const data = current.data();
      if (!data || data.playerId !== playerId || data.mode !== 'ranked-1v1') {
        throw new Error('Stored ranked queue state is malformed.');
      }
      if (data.status === 'queued') {
        if (
          !Number.isInteger(data.rating) || Number(data.rating) < 100 || Number(data.rating) > 3000 ||
          typeof data.region !== 'string' || !data.region.trim() ||
          !Number.isSafeInteger(data.queuedAt) || Number(data.queuedAt) <= 0
        ) throw new Error('Stored ranked queue ticket is malformed.');
        return {
          status: 'queued',
          playerId,
          rating: Number(data.rating),
          region: data.region,
          queuedAt: Number(data.queuedAt),
          mode: 'ranked-1v1',
        };
      }
      if (data.status === 'matched') {
        if (
          typeof data.matchId !== 'string' || data.matchId.trim().length < 8 ||
          !Number.isSafeInteger(data.matchedAt) || Number(data.matchedAt) <= 0
        ) throw new Error('Stored ranked match claim is malformed.');
        return {
          status: 'matched',
          playerId,
          matchId: data.matchId,
          matchedAt: Number(data.matchedAt),
          mode: 'ranked-1v1',
        };
      }
      throw new Error('Stored ranked queue status is unsupported.');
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

  /**
   * Atomically settles a trusted, server-verified match. Only call after a
   * gameplay verifier has independently established the final score.
   */
  async settleMatch(
    matchId: string,
    goalsA: number,
    goalsB: number,
    completedAt: number,
  ): Promise<RankedMatchSettlement> {
    if (typeof matchId !== 'string' || matchId.trim().length < 8 || matchId.length > 128) {
      throw new TypeError('A valid ranked match ID is required.');
    }

    const matchRef = this.firestore.collection('rankedMatches').doc(matchId);
    const settlementRef = this.firestore.collection('rankedSettlements').doc(matchId);
    const players = this.firestore.collection('players');
    const queue = this.firestore.collection('rankedQueue');
    const leaderboard = this.firestore.collection('leaderboard');

    return this.firestore.runTransaction(async (transaction) => {
      const matchSnapshot = await transaction.get(matchRef);
      const existingSettlement = await transaction.get(settlementRef);
      if (existingSettlement.exists) {
        const saved = existingSettlement.data();
        if (saved?.settlementId !== matchId) throw new Error('Stored settlement identity is inconsistent.');
        return saved as unknown as RankedMatchSettlement;
      }
      if (!matchSnapshot.exists) throw new Error('Ranked match does not exist.');

      const match = matchSnapshot.data();
      if (!match || (match.status !== 'created' && match.status !== 'in_progress')) {
        throw new Error('Ranked match is not eligible for settlement.');
      }
      const playerAId = match.playerAId;
      const playerBId = match.playerBId;
      if (
        typeof playerAId !== 'string' || !playerAId.trim() ||
        typeof playerBId !== 'string' || !playerBId.trim() ||
        playerAId === playerBId
      ) throw new Error('Ranked match participants are invalid.');

      const playerARef = players.doc(playerAId);
      const playerBRef = players.doc(playerBId);
      const queueARef = queue.doc(playerAId);
      const queueBRef = queue.doc(playerBId);
      const leaderboardARef = leaderboard.doc(playerAId);
      const leaderboardBRef = leaderboard.doc(playerBId);
      const queueA = await transaction.get(queueARef);
      const queueB = await transaction.get(queueBRef);
      const profileA = await transaction.get(playerARef);
      const profileB = await transaction.get(playerBRef);
      const rowA = await transaction.get(leaderboardARef);
      const rowB = await transaction.get(leaderboardBRef);
      if (
        !queueA.exists || !queueB.exists ||
        queueA.data()?.status !== 'matched' || queueB.data()?.status !== 'matched' ||
        queueA.data()?.matchId !== matchId || queueB.data()?.matchId !== matchId
      ) throw new Error('Ranked match queue claims are missing or inconsistent.');
      if (!profileA.exists || !profileB.exists) throw new Error('Ranked player profile is missing.');

      const profileAData = profileA.data();
      const profileBData = profileB.data();
      const ratingA = match.ratingA;
      const ratingB = match.ratingB;
      if (
        !profileAData || !profileBData ||
        !Number.isInteger(ratingA) || !Number.isInteger(ratingB) ||
        profileAData.rating !== ratingA || profileBData.rating !== ratingB
      ) throw new Error('Ranked rating snapshots no longer match trusted player profiles.');

      const startedAt = Number.isSafeInteger(match.startedAt) ? match.startedAt : match.createdAt;
      const settlement = settleVerifiedRankedMatch({
        matchId, playerAId, playerBId,
        ratingA: ratingA as number, ratingB: ratingB as number,
        goalsA, goalsB, startedAt: startedAt as number, completedAt,
      });

      const count = (value: unknown) =>
        Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0;
      const winsA = count(rowA.data()?.wins);
      const winsB = count(rowB.data()?.wins);
      const drawsA = count(rowA.data()?.draws);
      const drawsB = count(rowB.data()?.draws);
      const lossesA = count(rowA.data()?.losses);
      const lossesB = count(rowB.data()?.losses);
      const diffA = Number.isSafeInteger(rowA.data()?.goalDifference) ? Number(rowA.data()?.goalDifference) : 0;
      const diffB = Number.isSafeInteger(rowB.data()?.goalDifference) ? Number(rowB.data()?.goalDifference) : 0;
      const aWon = settlement.outcome === 'team-a-win';
      const bWon = settlement.outcome === 'team-b-win';
      const drawn = settlement.outcome === 'draw';

      transaction.set(settlementRef, settlement as unknown as Record<string, unknown>);
      // Release both players from the matched queue state so they can queue again.
      transaction.delete(queueARef);
      transaction.delete(queueBRef);
      transaction.set(matchRef, {
        status: 'completed', settlementId: matchId, outcome: settlement.outcome,
        score: settlement.score, completedAt,
      }, { merge: true });
      transaction.set(playerARef, {
        rating: settlement.playerA.ratingAfter, division: settlement.playerA.divisionAfter,
        rankedUpdatedAt: completedAt,
      }, { merge: true });
      transaction.set(playerBRef, {
        rating: settlement.playerB.ratingAfter, division: settlement.playerB.divisionAfter,
        rankedUpdatedAt: completedAt,
      }, { merge: true });
      transaction.set(leaderboardARef, {
        playerId: playerAId, rating: settlement.playerA.ratingAfter,
        division: settlement.playerA.divisionAfter, wins: winsA + (aWon ? 1 : 0),
        draws: drawsA + (drawn ? 1 : 0), losses: lossesA + (bWon ? 1 : 0),
        goalDifference: diffA + goalsA - goalsB, updatedAt: completedAt,
      }, { merge: true });
      transaction.set(leaderboardBRef, {
        playerId: playerBId, rating: settlement.playerB.ratingAfter,
        division: settlement.playerB.divisionAfter, wins: winsB + (bWon ? 1 : 0),
        draws: drawsB + (drawn ? 1 : 0), losses: lossesB + (aWon ? 1 : 0),
        goalDifference: diffB + goalsB - goalsA, updatedAt: completedAt,
      }, { merge: true });
      return settlement;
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
      const queuedEntries = snapshot.docs
        .map((document) => asQueueEntry(document.id, document.data()))
        .filter((entry): entry is RankedQueueTicket => entry !== null);

      // Re-read every candidate's trusted player profile inside the same
      // transaction. Queue data is only a matchmaking index, never the
      // authority for eligibility, rating, or region.
      const eligibleEntries: RankedQueueTicket[] = [];
      for (const entry of queuedEntries) {
        const profileSnapshot = await transaction.get(
          this.firestore.collection('players').doc(entry.playerId),
        );
        const profile = profileSnapshot.data();
        if (
          !profileSnapshot.exists ||
          profile?.rankedEligible !== true ||
          !Number.isInteger(profile.rating) ||
          Number(profile.rating) < 100 ||
          Number(profile.rating) > 3000 ||
          typeof profile.region !== 'string' ||
          !profile.region.trim() ||
          profile.rating !== entry.rating ||
          profile.region !== entry.region
        ) {
          continue;
        }
        eligibleEntries.push(entry);
      }

      const pair = findRankedMatchPair(eligibleEntries, now);
      if (!pair) return null;

      const playerARef = queue.doc(pair.playerA.playerId);
      const playerBRef = queue.doc(pair.playerB.playerId);
      // Queue query and both profile reads participate in this transaction.
      // Claims and match creation commit atomically with the eligibility check.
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
