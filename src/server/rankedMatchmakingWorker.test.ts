import test from 'node:test';
import assert from 'node:assert/strict';
import { createRankedMatchmakingWorker } from './rankedMatchmakingWorker';

test('worker creates matches sequentially and stops when the queue is empty', async () => {
  const results = [
    { matchId: 'ranked-match-0001' },
    { matchId: 'ranked-match-0002' },
    null,
  ];
  const calls: number[] = [];
  const worker = createRankedMatchmakingWorker({
    async matchNext(now: number) {
      calls.push(now);
      return results.shift() ?? null;
    },
  });
  const result = await worker.runBatch({ now: 50_000, maxMatches: 5 });
  assert.deepEqual(result, {
    matchesCreated: 2,
    matchIds: ['ranked-match-0001', 'ranked-match-0002'],
    stoppedBecauseQueueWasEmpty: true,
  });
  assert.deepEqual(calls, [50_000, 50_000, 50_000]);
});

test('worker respects the configured batch limit without an extra queue claim', async () => {
  let calls = 0;
  const worker = createRankedMatchmakingWorker({
    async matchNext() {
      calls += 1;
      return { matchId: `ranked-match-${String(calls).padStart(4, '0')}` };
    },
  });
  const result = await worker.runBatch({ now: 60_000, maxMatches: 2 });
  assert.equal(result.matchesCreated, 2);
  assert.equal(result.stoppedBecauseQueueWasEmpty, false);
  assert.equal(calls, 2);
});

test('worker rejects invalid time and unsafe batch sizes', async () => {
  const worker = createRankedMatchmakingWorker({ async matchNext() { return null; } });
  await assert.rejects(worker.runBatch({ now: 0 }), /positive server timestamp/);
  await assert.rejects(worker.runBatch({ now: 10_000, maxMatches: 0 }), /batch size/);
  await assert.rejects(worker.runBatch({ now: 10_000, maxMatches: 26 }), /batch size/);
});

test('worker fails closed when a repository repeats a match ID in one batch', async () => {
  let calls = 0;
  const worker = createRankedMatchmakingWorker({
    async matchNext() {
      calls += 1;
      return { matchId: 'ranked-match-duplicate' };
    },
  });
  await assert.rejects(
    worker.runBatch({ now: 70_000, maxMatches: 3 }),
    /duplicate match ID/,
  );
  assert.equal(calls, 2);
});
