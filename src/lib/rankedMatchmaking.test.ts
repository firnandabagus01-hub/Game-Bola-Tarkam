import test from 'node:test';
import assert from 'node:assert/strict';
import { findRankedMatchPair, type RankedQueueEntry } from './rankedMatchmaking';

const entry = (
  playerId: string,
  rating: number,
  queuedAt: number,
  region = 'asia',
): RankedQueueEntry => ({ playerId, rating, queuedAt, mode: 'ranked-1v1', region });

test('pairs players inside both players rating windows', () => {
  const pair = findRankedMatchPair([
    entry('a', 1200, 1_000),
    entry('b', 1275, 2_000),
  ], 3_000);
  assert.equal(pair?.playerA.playerId, 'a');
  assert.equal(pair?.playerB.playerId, 'b');
  assert.equal(pair?.ratingGap, 75);
});

test('does not match players outside a mutual rating window', () => {
  assert.equal(findRankedMatchPair([
    entry('a', 1000, 1_000),
    entry('b', 1400, 1_000),
  ], 1_000), null);
});

test('uses queue age to expand the search range for both players', () => {
  const pair = findRankedMatchPair([
    entry('a', 1000, 0),
    entry('b', 1400, 0),
  ], 60_000);
  assert.ok(pair);
  assert.equal(pair?.ratingGap, 400);
});

test('rejects duplicate queue entries for the same account ID', () => {
  assert.throws(() => findRankedMatchPair([
    entry('same', 1200, 0),
    entry('same', 1200, 1),
  ], 2_000), TypeError);
});

test('does not cross matchmaking regions', () => {
  assert.equal(findRankedMatchPair([
    entry('a', 1200, 0, 'asia'),
    entry('b', 1200, 0, 'europe'),
  ], 1_000), null);
});

test('selects the closest eligible rating for the oldest queued player', () => {
  const pair = findRankedMatchPair([
    entry('oldest', 1200, 0),
    entry('farther', 1290, 100),
    entry('closest', 1210, 200),
  ], 1_000);
  assert.equal(pair?.playerA.playerId, 'oldest');
  assert.equal(pair?.playerB.playerId, 'closest');
});

test('returns null when fewer than two eligible players are queued', () => {
  assert.equal(findRankedMatchPair([entry('solo', 1200, 0)], 1_000), null);
});

test('rejects invalid timestamps, ratings, and duplicate queue identities', () => {
  assert.throws(() => findRankedMatchPair([entry('a', 1200, 2_000)], 1_000), TypeError);
  assert.throws(() => findRankedMatchPair([entry('a', 99, 0)], 1_000), TypeError);
  assert.throws(() => findRankedMatchPair([
    entry('a', 1200, 0), entry('a', 1200, 1),
  ], 1_000), TypeError);
  assert.throws(() => findRankedMatchPair([], -1), RangeError);
});
