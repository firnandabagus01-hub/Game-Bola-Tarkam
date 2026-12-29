import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createRankedWorkerRouter } from './rankedWorkerRoutes';

const TOKEN = 'test-ranked-worker-token-0123456789abcdef';

test('private matchmaking trigger requires service bearer authentication', async () => {
  let calls = 0;
  let received: { now: number; maxMatches?: number } | undefined;
  const worker = {
    async runBatch(options: { now: number; maxMatches?: number }) {
      calls += 1;
      received = options;
      return { matchesCreated: 2, matchIds: ['private-a', 'private-b'], stoppedBecauseQueueWasEmpty: true };
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/internal/ranked', createRankedWorkerRouter(TOKEN, worker));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${address.port}/internal/ranked/matchmaking/run`;

  try {
    const missing = await fetch(url, { method: 'POST' });
    assert.equal(missing.status, 401);
    const wrong = await fetch(url, {
      method: 'POST',
      headers: { authorization: 'Bearer wrong-ranked-worker-token-0123456789' },
    });
    assert.equal(wrong.status, 401);
    assert.equal(calls, 0);

    const before = Date.now();
    const accepted = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json',
      },
      // Caller cannot expand the work batch or select the server clock.
      body: JSON.stringify({ now: 1, maxMatches: 25 }),
    });
    const after = Date.now();
    assert.equal(accepted.status, 200);
    assert.deepEqual(await accepted.json(), {
      matchesCreated: 2,
      stoppedBecauseQueueWasEmpty: true,
    });
    assert.equal(calls, 1);
    assert.ok(received && received.now >= before && received.now <= after);
    assert.equal(received?.maxMatches, 10);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});

test('private matchmaking trigger rejects weak configured secrets', () => {
  assert.throws(
    () => createRankedWorkerRouter('short-secret', { async runBatch() {
      return { matchesCreated: 0, matchIds: [], stoppedBecauseQueueWasEmpty: true };
    } }),
    /at least 32 characters/,
  );
});

test('worker failures return a generic unavailable response', async () => {
  const app = express();
  app.use('/internal/ranked', createRankedWorkerRouter(TOKEN, {
    async runBatch() { throw new Error('private Firestore diagnostic'); },
  }));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/internal/ranked/matchmaking/run`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}` },
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: 'Ranked matchmaking worker is temporarily unavailable.',
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});
