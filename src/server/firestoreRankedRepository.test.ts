import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FirestoreRankedRepository,
  type RankedFirestoreCollection,
  type RankedFirestoreDocumentReference,
  type RankedFirestoreDocumentSnapshot,
  type RankedFirestorePort,
  type RankedFirestoreQuery,
  type RankedFirestoreQuerySnapshot,
  type RankedFirestoreTransaction,
} from './firestoreRankedRepository';

type Stored = Record<string, unknown>;

class MemorySnapshot implements RankedFirestoreDocumentSnapshot {
  constructor(readonly id: string, private readonly value: Stored | undefined) {}
  get exists() { return this.value !== undefined; }
  data() { return this.value ? { ...this.value } : undefined; }
}

class MemoryQuerySnapshot implements RankedFirestoreQuerySnapshot {
  constructor(readonly docs: RankedFirestoreDocumentSnapshot[]) {}
}

class MemoryQuery implements RankedFirestoreQuery {
  private sortField = 'queuedAt';
  private direction: 'asc' | 'desc' = 'asc';
  private max = Number.MAX_SAFE_INTEGER;
  constructor(private readonly values: Map<string, Stored>) {}
  orderBy(field: string, direction: 'asc' | 'desc') {
    this.sortField = field;
    this.direction = direction;
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  snapshot() {
    const docs = [...this.values.entries()]
      .sort((a, b) => {
        const diff = Number(a[1][this.sortField]) - Number(b[1][this.sortField]);
        return (this.direction === 'asc' ? diff : -diff) || a[0].localeCompare(b[0]);
      })
      .slice(0, this.max)
      .map(([id, value]) => new MemorySnapshot(id, value));
    return new MemoryQuerySnapshot(docs);
  }
}

class MemoryCollection implements RankedFirestoreCollection {
  constructor(private readonly values: Map<string, Stored>, private readonly nextId: () => string) {}
  doc(id?: string): RankedFirestoreDocumentReference {
    return { id: id ?? this.nextId() };
  }
  orderBy(field: string, direction: 'asc' | 'desc') {
    return new MemoryQuery(this.values).orderBy(field, direction);
  }
}

class MemoryTransaction implements RankedFirestoreTransaction {
  constructor(private readonly collections: Map<string, Map<string, Stored>>) {}
  async get(reference: RankedFirestoreDocumentReference): Promise<RankedFirestoreDocumentSnapshot>;
  async get(query: RankedFirestoreQuery): Promise<RankedFirestoreQuerySnapshot>;
  async get(
    target: RankedFirestoreDocumentReference | RankedFirestoreQuery,
  ): Promise<RankedFirestoreDocumentSnapshot | RankedFirestoreQuerySnapshot> {
    if (target instanceof MemoryQuery) return target.snapshot();
    const reference = target as RankedFirestoreDocumentReference & { collectionName?: string };
    const values = this.collections.get(reference.collectionName ?? '') ?? new Map();
    return new MemorySnapshot(reference.id, values.get(reference.id));
  }
  set(reference: RankedFirestoreDocumentReference, data: Stored, options?: { merge?: boolean }) {
    const collectionName = (reference as { collectionName?: string }).collectionName ?? '';
    const values = this.collections.get(collectionName);
    if (!values) throw new Error('Unknown collection reference');
    const current = values.get(reference.id);
    values.set(reference.id, options?.merge && current ? { ...current, ...data } : { ...data });
    return this;
  }
  delete(reference: RankedFirestoreDocumentReference) {
    const collectionName = (reference as { collectionName?: string }).collectionName ?? '';
    this.collections.get(collectionName)?.delete(reference.id);
    return this;
  }
}

class MemoryFirestore implements RankedFirestorePort {
  private readonly collections = new Map<string, Map<string, Stored>>();
  private sequence = 0;
  collection(name: string) {
    let values = this.collections.get(name);
    if (!values) {
      values = new Map();
      this.collections.set(name, values);
    }
    const collection = new MemoryCollection(values, () => `generated-${++this.sequence}`);
    return {
      doc: (id?: string) => Object.assign(collection.doc(id), { collectionName: name }),
      orderBy: (field: string, direction: 'asc' | 'desc') => collection.orderBy(field, direction),
    };
  }
  async runTransaction<T>(work: (transaction: RankedFirestoreTransaction) => Promise<T>) {
    const transaction = new MemoryTransaction(this.collections);
    return work(transaction);
  }
  seed(collection: string, id: string, value: Stored) {
    let values = this.collections.get(collection);
    if (!values) {
      values = new Map();
      this.collections.set(collection, values);
    }
    values.set(id, { ...value });
  }
  read(collection: string, id: string) {
    return this.collections.get(collection)?.get(id);
  }
}

test('loads a trusted player profile from the players collection', async () => {
  const db = new MemoryFirestore();
  db.seed('players', 'p1', { rating: 1350, region: 'asia', rankedEligible: true });
  const repository = new FirestoreRankedRepository(db);
  assert.deepEqual(await repository.loadProfile('p1'), {
    uid: 'p1', rating: 1350, region: 'asia', rankedEligible: true,
  });
  assert.equal(await repository.loadProfile('missing'), null);
});

test('enqueues once and preserves existing queue ticket on retry', async () => {
  const db = new MemoryFirestore();
  const repository = new FirestoreRankedRepository(db);
  const ticket = {
    ticketId: 'ranked:p1', playerId: 'p1', rating: 1200, queuedAt: 1000,
    mode: 'ranked-1v1' as const, region: 'asia',
  };
  assert.deepEqual(await repository.enqueueIfAbsent(ticket), ticket);
  assert.deepEqual(await repository.enqueueIfAbsent({ ...ticket, queuedAt: 2000 }), ticket);
  assert.equal(db.read('rankedQueue', 'p1')?.queuedAt, 1000);
});

test('reads queued, matched, and absent queue states from the authenticated player document', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedQueue', 'queued-player', {
    playerId: 'queued-player', status: 'queued', mode: 'ranked-1v1',
    ticketId: 'ranked:queued-player', rating: 1300, region: 'asia', queuedAt: 12_000,
  });
  db.seed('rankedQueue', 'matched-player', {
    playerId: 'matched-player', status: 'matched', mode: 'ranked-1v1',
    matchId: 'trusted-match-123', matchedAt: 13_000,
  });
  const repository = new FirestoreRankedRepository(db);
  assert.deepEqual(await repository.loadQueueState('queued-player'), {
    status: 'queued', playerId: 'queued-player', rating: 1300,
    region: 'asia', queuedAt: 12_000, mode: 'ranked-1v1',
  });
  assert.deepEqual(await repository.loadQueueState('matched-player'), {
    status: 'matched', playerId: 'matched-player',
    matchId: 'trusted-match-123', matchedAt: 13_000, mode: 'ranked-1v1',
  });
  assert.deepEqual(await repository.loadQueueState('absent-player'), { status: 'not_queued' });
  await assert.rejects(repository.loadQueueState(''), /player ID/);
});

test('cancels only an active queued ticket', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedQueue', 'queued', { status: 'queued' });
  db.seed('rankedQueue', 'matched', { status: 'matched' });
  const repository = new FirestoreRankedRepository(db);
  assert.equal(await repository.removeByPlayerId('queued'), true);
  assert.equal(await repository.removeByPlayerId('matched'), false);
  assert.equal(db.read('rankedQueue', 'queued'), undefined);
  assert.equal(db.read('rankedQueue', 'matched')?.status, 'matched');
});

test('claims two compatible tickets and creates match record in one transaction', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedQueue', 'a', {
    ticketId: 'ranked:a', playerId: 'a', rating: 1200, queuedAt: 1000,
    mode: 'ranked-1v1', region: 'asia', status: 'queued',
  });
  db.seed('rankedQueue', 'b', {
    ticketId: 'ranked:b', playerId: 'b', rating: 1210, queuedAt: 2000,
    mode: 'ranked-1v1', region: 'asia', status: 'queued',
  });
  db.seed('players', 'a', { rating: 1200, region: 'asia', rankedEligible: true });
  db.seed('players', 'b', { rating: 1210, region: 'asia', rankedEligible: true });
  const repository = new FirestoreRankedRepository(db);
  const result = await repository.claimPairAndCreateMatch(10_000);
  assert.ok(result);
  assert.equal(result.pair.playerA.playerId, 'a');
  assert.equal(result.pair.playerB.playerId, 'b');
  assert.equal(db.read('rankedQueue', 'a')?.status, 'matched');
  assert.equal(db.read('rankedQueue', 'b')?.status, 'matched');
  assert.equal(db.read('rankedQueue', 'a')?.matchId, result.matchId);
  assert.equal(db.read('rankedQueue', 'b')?.matchId, result.matchId);
  assert.equal(db.read('rankedMatches', result.matchId)?.status, 'created');
});

test('does not match queued players whose trusted profiles are ineligible or stale', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedQueue', 'a', {
    ticketId: 'ranked:a', playerId: 'a', rating: 1200, queuedAt: 1000,
    mode: 'ranked-1v1', region: 'asia', status: 'queued',
  });
  db.seed('rankedQueue', 'b', {
    ticketId: 'ranked:b', playerId: 'b', rating: 1210, queuedAt: 2000,
    mode: 'ranked-1v1', region: 'asia', status: 'queued',
  });
  db.seed('players', 'a', { rating: 1200, region: 'asia', rankedEligible: false });
  db.seed('players', 'b', { rating: 1210, region: 'asia', rankedEligible: true });
  const repository = new FirestoreRankedRepository(db);
  assert.equal(await repository.claimPairAndCreateMatch(10_000), null);
  assert.equal(db.read('rankedQueue', 'a')?.status, 'queued');
  assert.equal(db.read('rankedQueue', 'b')?.status, 'queued');
  assert.equal(db.read('rankedMatches', 'generated-1'), undefined);
});

test('does not create a match if no compatible pair exists', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedQueue', 'a', {
    ticketId: 'ranked:a', playerId: 'a', rating: 1200, queuedAt: 1000,
    mode: 'ranked-1v1', region: 'asia', status: 'queued',
  });
  db.seed('rankedQueue', 'b', {
    ticketId: 'ranked:b', playerId: 'b', rating: 1210, queuedAt: 2000,
    mode: 'ranked-1v1', region: 'europe', status: 'queued',
  });
  db.seed('players', 'a', { rating: 1200, region: 'asia', rankedEligible: true });
  db.seed('players', 'b', { rating: 1210, region: 'europe', rankedEligible: true });
  const repository = new FirestoreRankedRepository(db);
  assert.equal(await repository.claimPairAndCreateMatch(10_000), null);
});

test('settles a verified match atomically and updates both ratings and leaderboard rows', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedMatches', 'match-12345678', {
    matchId: 'match-12345678', playerAId: 'a', playerBId: 'b',
    ratingA: 1200, ratingB: 1200, mode: 'ranked-1v1', region: 'asia',
    status: 'created', createdAt: 10_000,
  });
  db.seed('rankedQueue', 'a', { status: 'matched', matchId: 'match-12345678' });
  db.seed('rankedQueue', 'b', { status: 'matched', matchId: 'match-12345678' });
  db.seed('players', 'a', { rating: 1200, displayName: 'A' });
  db.seed('players', 'b', { rating: 1200, displayName: 'B' });
  db.seed('leaderboard', 'a', { wins: 2, draws: 1, losses: 0, goalDifference: 3 });
  db.seed('leaderboard', 'b', { wins: 1, draws: 1, losses: 1, goalDifference: -1 });
  const repository = new FirestoreRankedRepository(db);
  const settlement = await repository.settleMatch('match-12345678', 2, 0, 20_000);
  assert.equal(settlement.outcome, 'team-a-win');
  assert.equal(db.read('rankedMatches', 'match-12345678')?.status, 'completed');
  assert.equal(db.read('rankedQueue', 'a'), undefined);
  assert.equal(db.read('rankedQueue', 'b'), undefined);
  assert.equal(db.read('rankedSettlements', 'match-12345678')?.settlementId, 'match-12345678');
  assert.equal(db.read('players', 'a')?.rating, settlement.playerA.ratingAfter);
  assert.equal(db.read('players', 'a')?.displayName, 'A');
  assert.equal(db.read('players', 'b')?.rating, settlement.playerB.ratingAfter);
  assert.equal(db.read('leaderboard', 'a')?.wins, 3);
  assert.equal(db.read('leaderboard', 'a')?.goalDifference, 5);
  assert.equal(db.read('leaderboard', 'b')?.losses, 2);
  assert.equal(db.read('leaderboard', 'b')?.goalDifference, -3);
});

test('returns the stored settlement on replay without applying ratings twice', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedMatches', 'match-replay-123', {
    matchId: 'match-replay-123', playerAId: 'a', playerBId: 'b',
    ratingA: 1200, ratingB: 1200, status: 'created', createdAt: 10_000,
  });
  db.seed('rankedQueue', 'a', { status: 'matched', matchId: 'match-replay-123' });
  db.seed('rankedQueue', 'b', { status: 'matched', matchId: 'match-replay-123' });
  db.seed('players', 'a', { rating: 1200 });
  db.seed('players', 'b', { rating: 1200 });
  const repository = new FirestoreRankedRepository(db);
  const first = await repository.settleMatch('match-replay-123', 1, 0, 20_000);
  const ratingAfterFirst = db.read('players', 'a')?.rating;
  const replay = await repository.settleMatch('match-replay-123', 1, 0, 20_000);
  assert.deepEqual(replay, first);
  assert.equal(db.read('players', 'a')?.rating, ratingAfterFirst);
  assert.equal(db.read('leaderboard', 'a')?.wins, 1);
});

test('refuses settlement when rating snapshots differ from current profile ratings', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedMatches', 'match-stale-123', {
    matchId: 'match-stale-123', playerAId: 'a', playerBId: 'b',
    ratingA: 1200, ratingB: 1200, status: 'created', createdAt: 10_000,
  });
  db.seed('rankedQueue', 'a', { status: 'matched', matchId: 'match-stale-123' });
  db.seed('rankedQueue', 'b', { status: 'matched', matchId: 'match-stale-123' });
  db.seed('players', 'a', { rating: 1201 });
  db.seed('players', 'b', { rating: 1200 });
  const repository = new FirestoreRankedRepository(db);
  await assert.rejects(repository.settleMatch('match-stale-123', 1, 0, 20_000), /rating snapshots/);
  assert.equal(db.read('rankedMatches', 'match-stale-123')?.status, 'created');
  assert.equal(db.read('rankedSettlements', 'match-stale-123'), undefined);
});

test('refuses an already completed match when its settlement record is missing', async () => {
  const db = new MemoryFirestore();
  db.seed('rankedMatches', 'match-complete-123', {
    matchId: 'match-complete-123', playerAId: 'a', playerBId: 'b',
    ratingA: 1200, ratingB: 1200, status: 'completed', createdAt: 10_000,
  });
  const repository = new FirestoreRankedRepository(db);
  await assert.rejects(repository.settleMatch('match-complete-123', 1, 0, 20_000), /not eligible/);
});
