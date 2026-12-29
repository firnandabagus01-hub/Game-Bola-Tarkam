import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createFirebaseAdminRankedRuntime } from './firebaseAdminRankedRuntime';

const firestore = {
  collection: () => ({ doc: () => ({ id: 'unused' }), orderBy: () => ({ limit: () => ({}) }) }),
  runTransaction: async () => { throw new Error('Firestore must not be reached without authentication.'); },
};

test('rejects an Admin SDK initialized for a different Firebase project', () => {
  assert.throws(
    () => createFirebaseAdminRankedRuntime({
      initializedProjectId: 'another-project',
      expectedProjectId: 'tarkam-sore',
      auth: { verifyIdToken: async () => ({ uid: 'player-1' }) },
      firestore,
    }),
    /does not match/,
  );
});

test('creates a router that requires a verified Firebase bearer token', async () => {
  const runtime = createFirebaseAdminRankedRuntime({
    initializedProjectId: 'tarkam-sore',
    expectedProjectId: 'tarkam-sore',
    auth: { verifyIdToken: async () => ({ uid: 'player-1' }) },
    firestore,
  });
  const app = express();
  app.use('/api/ranked', runtime.router);
  const server = app.listen(0);
  try {
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const response = await fetch(`http://127.0.0.1:${address.port}/api/ranked/queue`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'ranked-1v1', playerId: 'forged-player' }),
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Authentication required.' });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});
