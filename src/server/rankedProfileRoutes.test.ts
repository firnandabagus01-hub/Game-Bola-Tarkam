import test from 'node:test';
import assert from 'node:assert/strict';
import express, { type RequestHandler } from 'express';
import type { AddressInfo } from 'node:net';
import { createRankedRouter } from './rankedRoutes';
import type { RankedService } from '../lib/rankedService';

test('profile provisioning uses verified UID and ignores client competitive fields', async () => {
  let provisioned: { uid: string; now: number } | undefined;
  const service = {
    async enqueue() { throw new Error('not used'); },
    async cancel() { return false; },
  } as unknown as RankedService;
  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.rankedPrincipal = { uid: 'verified-firebase-uid' };
    next();
  };
  const app = express();
  app.use(express.json());
  app.use('/api/ranked', createRankedRouter(authenticate, service, async (uid, now) => {
    provisioned = { uid, now };
    return {
      created: true,
      profile: { uid, rating: 1000, region: 'asia', rankedEligible: false },
    };
  }));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try {
    const before = Date.now();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/ranked/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        uid: 'attacker-selected-uid',
        rating: 3000,
        region: 'forged-region',
        rankedEligible: true,
      }),
    });
    const profile = await response.json() as {
      uid: string; rating: number; region: string; rankedEligible: boolean;
    };
    const after = Date.now();

    assert.equal(response.status, 201);
    assert.deepEqual(profile, {
      uid: 'verified-firebase-uid',
      rating: 1000,
      region: 'asia',
      rankedEligible: false,
    });
    assert.equal(provisioned?.uid, 'verified-firebase-uid');
    assert.ok(provisioned!.now >= before && provisioned!.now <= after);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});

test('profile provisioning fails closed when no trusted provisioner is configured', async () => {
  const service = {
    async enqueue() { throw new Error('not used'); },
    async cancel() { return false; },
  } as unknown as RankedService;
  const authenticate: RequestHandler = (_req, res, next) => {
    res.locals.rankedPrincipal = { uid: 'verified-player' };
    next();
  };
  const app = express();
  app.use('/api/ranked', createRankedRouter(authenticate, service));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/ranked/profile`, {
      method: 'POST',
    });
    assert.equal(response.status, 503);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve()),
    );
  }
});
