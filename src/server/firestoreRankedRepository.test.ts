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
  set(reference: RankedFirestoreDocumentReference, data: Stored) {
    const collectionName = (reference as { collectionName?: string }).collectionName ?? '';
    const values = this.collections.get(collectionName);
    if (!values) throw new Error('Unknown collection reference');
    values.set(reference.id, { ...data });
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
  const repository = new FirestoreRankedRepository(db);
  assert.equal(await repository.claimPairAndCreateMatch(10_000), null);
});
