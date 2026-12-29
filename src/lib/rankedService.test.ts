import test from 'node:test';
import assert from 'node:assert/strict';
import { RankedService, type RankedQueueTicket, type RankedServiceDependencies } from './rankedService';
import type { RankedMatchPair } from './rankedMatchmaking';

function setup(overrides: Partial<RankedServiceDependencies> = {}) {
  const tickets = new Map<string, RankedQueueTicket>();
  const calls = { createMatch: 0, remove: '' };
  const dependencies: RankedServiceDependencies = {
    loadProfile: async (uid) => ({ uid, rating: 1250, region: 'asia', rankedEligible: true }),
    enqueueIfAbsent: async (ticket) => {
      const current = tickets.get(ticket.playerId);
      if (current) return current;
      tickets.set(ticket.playerId, ticket);
      return ticket;
    },
    removeByPlayerId: async (uid) => {
      calls.remove = uid;
      return tickets.delete(uid);
    },
    loadQueueState: async (uid) => {
      const ticket = tickets.get(uid);
      return ticket
        ? { status: 'queued' as const, playerId: uid, rating: ticket.rating, region: ticket.region, queuedAt: ticket.queuedAt, mode: ticket.mode }
        : { status: 'not_queued' as const };
    },
    claimPairAndCreateMatch: async () => null,
    ...overrides,
  };
  return { service: new RankedService(dependencies), tickets, calls };
}

test('queue identity, rating, region, and timestamp come from trusted server context', async () => {
  const { service, tickets } = setup();
  const result = await service.enqueue({ uid: 'firebase-uid-1' }, 'ranked-1v1', 10_000);
  assert.equal(result.playerId, 'firebase-uid-1');
  assert.equal(result.rating, 1250);
  assert.equal(result.region, 'asia');
  assert.equal(result.queuedAt, 10_000);
  assert.equal(tickets.size, 1);
});

test('rejects an ineligible or missing trusted profile', async () => {
  const { service } = setup({ loadProfile: async () => null });
  await assert.rejects(
    service.enqueue({ uid: 'unknown' }, 'ranked-1v1', 10_000),
    /not eligible/,
  );
});

test('rejects invalid trusted profile data', async () => {
  const { service } = setup({
    loadProfile: async (uid) => ({ uid, rating: 99, region: 'asia', rankedEligible: true }),
  });
  await assert.rejects(
    service.enqueue({ uid: 'player' }, 'ranked-1v1', 10_000),
    /profile is invalid/,
  );
});

test('rejects missing identity and client-selected unsupported mode', async () => {
  const { service } = setup();
  await assert.rejects(service.enqueue({ uid: '' }, 'ranked-1v1', 10_000), /identity/);
  await assert.rejects(
    service.enqueue({ uid: 'player' }, 'ranked-1v1' as 'ranked-1v1', 0),
    /timestamp/,
  );
});

test('cancel removes only the authenticated principal queue entry', async () => {
  const { service, tickets, calls } = setup();
  await service.enqueue({ uid: 'player-a' }, 'ranked-1v1', 10_000);
  await service.cancel({ uid: 'player-a' });
  assert.equal(calls.remove, 'player-a');
  assert.equal(tickets.has('player-a'), false);
});

test('queue state is read only for the authenticated player identity', async () => {
  const { service, tickets } = setup();
  await service.enqueue({ uid: 'verified-player' }, 'ranked-1v1', 12_000);
  const state = await service.queueState({ uid: 'verified-player' });
  assert.deepEqual(state, {
    status: 'queued',
    playerId: 'verified-player',
    rating: 1250,
    region: 'asia',
    queuedAt: 12_000,
    mode: 'ranked-1v1',
  });
  assert.equal((await service.queueState({ uid: 'other-player' })).status, 'not_queued');
  assert.equal(tickets.size, 1);
  await assert.rejects(service.queueState({ uid: '' }), /identity/);
});

test('trusted matcher atomically claims a pair and creates its match record', async () => {
  const pair: RankedMatchPair = {
    playerA: { playerId: 'a', rating: 1200, queuedAt: 1, mode: 'ranked-1v1', region: 'asia' },
    playerB: { playerId: 'b', rating: 1210, queuedAt: 2, mode: 'ranked-1v1', region: 'asia' },
    ratingGap: 10,
    waitSecondsA: 1,
    waitSecondsB: 1,
  };
  const { service, calls } = setup({ claimPairAndCreateMatch: async () => {
    calls.createMatch += 1;
    return { pair, matchId: 'trusted-match-123' };
  } });
  const match = await service.matchNext(2_000);
  assert.equal(match?.matchId, 'trusted-match-123');
  assert.equal(calls.createMatch, 1);
});

test('returns no match when the durable queue has no claimable pair', async () => {
  const { service, calls } = setup();
  assert.equal(await service.matchNext(2_000), null);
  assert.equal(calls.createMatch, 0);
});
