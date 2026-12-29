import test from 'node:test';
import assert from 'node:assert/strict';
import express, { type RequestHandler } from 'express';
import type { AddressInfo } from 'node:net';
import { createRankedRouter } from './rankedRoutes';
import type { RankedService } from '../lib/rankedService';

test('Ranked routes use the verified UID and server timestamp, not client identity fields', async () => {
  let enqueueInput: { uid: string; mode: string; now: number } | undefined;
  let cancelledUid = '';
  let queueStateUid = '';
  const service = {
    async enqueue(principal: { uid: string }, mode: 'ranked-1v1', now: number) {
      enqueueInput = { uid: principal.uid, mode, now };
      return {
        playerId: principal.uid, rating: 1200, region: 'asia',
        queuedAt: now, mode,
      };
    },
    async queueState(principal: { uid: string }) {
      queueStateUid = principal.uid;
      return { status: 'matched', playerId: principal.uid, matchId: 'trusted-match-123', matchedAt: 30_000, mode: 'ranked-1v1' };
    },
    async cancel(principal: { uid: string }) {
      cancelledUid = principal.uid;
      return true;
    },
  } as unknown as RankedService;

  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.rankedPrincipal = { uid: 'verified-player-1' };
    next();
  };
  const app = express();
  app.use(express.json());
  app.use('/api/ranked', createRankedRouter(authenticate, service));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${address.port}/api/ranked`;

  try {
    const before = Date.now();
    const queued = await fetch(`${base}/queue`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode: 'ranked-1v1', playerId: 'attacker-chosen-id', rating: 3000,
        region: 'forged-region', queuedAt: 1,
      }),
    });
    const queueBody = await queued.json() as { playerId: string; rating: number; region: string; queuedAt: number };
    const after = Date.now();

    assert.equal(queued.status, 202);
    assert.equal(queueBody.playerId, 'verified-player-1');
    assert.equal(queueBody.rating, 1200);
    assert.equal(queueBody.region, 'asia');
    assert.ok(queueBody.queuedAt >= before && queueBody.queuedAt <= after);
    assert.equal(enqueueInput?.uid, 'verified-player-1');
    assert.equal(enqueueInput?.mode, 'ranked-1v1');
    assert.ok(Number.isSafeInteger(enqueueInput?.now));

    const queueState = await fetch(`${base}/queue`);
    assert.equal(queueState.status, 200);
    assert.deepEqual(await queueState.json(), {
      status: 'matched',
      playerId: 'verified-player-1',
      matchId: 'trusted-match-123',
      matchedAt: 30_000,
      mode: 'ranked-1v1',
    });
    assert.equal(queueStateUid, 'verified-player-1');

    const cancelled = await fetch(`${base}/queue`, { method: 'DELETE' });
    assert.equal(cancelled.status, 200);
    assert.deepEqual(await cancelled.json(), { cancelled: true });
    assert.equal(cancelledUid, 'verified-player-1');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});

test('Ranked queue route rejects unsupported modes before calling the service', async () => {
  let called = false;
  const service = {
    async enqueue() { called = true; throw new Error('must not run'); },
    async cancel() { return false; },
  } as unknown as RankedService;
  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.rankedPrincipal = { uid: 'verified-player-2' };
    next();
  };
  const app = express();
  app.use(express.json());
  app.use('/api/ranked', createRankedRouter(authenticate, service));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/ranked/queue`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'ranked-2v2' }),
    });
    assert.equal(response.status, 400);
    assert.equal(called, false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});
