import test from 'node:test';
import assert from 'node:assert/strict';
import { settleVerifiedRankedMatch, type VerifiedRankedMatch } from './rankedSettlement';

const match = (overrides: Partial<VerifiedRankedMatch> = {}): VerifiedRankedMatch => ({
  matchId: 'ranked-match-0001',
  playerAId: 'player-a',
  playerBId: 'player-b',
  ratingA: 1200,
  ratingB: 1200,
  goalsA: 2,
  goalsB: 1,
  startedAt: 1_000,
  completedAt: 91_000,
  ...overrides,
});

test('derives the ranked outcome from the verified final score', () => {
  const result = settleVerifiedRankedMatch(match());
  assert.equal(result.outcome, 'team-a-win');
  assert.deepEqual(result.score, { teamA: 2, teamB: 1 });
  assert.equal(result.settlementId, 'ranked-match-0001');
});

test('produces a zero-sum rating update and post-match divisions', () => {
  const result = settleVerifiedRankedMatch(match());
  assert.equal(result.playerA.ratingChange + result.playerB.ratingChange, 0);
  assert.equal(result.playerA.ratingAfter, 1216);
  assert.equal(result.playerB.ratingAfter, 1184);
  assert.equal(result.playerA.divisionAfter, 'Gold');
  assert.equal(result.playerB.divisionAfter, 'Gold');
});

test('draws do not change equal player ratings', () => {
  const result = settleVerifiedRankedMatch(match({ goalsA: 3, goalsB: 3 }));
  assert.equal(result.outcome, 'draw');
  assert.equal(result.playerA.ratingAfter, 1200);
  assert.equal(result.playerB.ratingAfter, 1200);
});

test('uses the match ID as a stable idempotency key', () => {
  const first = settleVerifiedRankedMatch(match());
  const retry = settleVerifiedRankedMatch(match());
  assert.equal(first.settlementId, retry.settlementId);
  assert.deepEqual(first, retry);
});

test('rejects missing or duplicate player identities', () => {
  assert.throws(() => settleVerifiedRankedMatch(match({ playerAId: '' })), TypeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ playerBId: 'player-a' })), TypeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ matchId: 'short' })), TypeError);
});

test('rejects malformed score values', () => {
  assert.throws(() => settleVerifiedRankedMatch(match({ goalsA: -1 })), RangeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ goalsB: 100 })), RangeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ goalsA: 1.5 })), RangeError);
});

test('rejects invalid match timestamps and implausible durations', () => {
  assert.throws(() => settleVerifiedRankedMatch(match({ completedAt: 1_000 })), RangeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ startedAt: 0 })), RangeError);
  assert.throws(() => settleVerifiedRankedMatch(match({ completedAt: 20_000_000 })), RangeError);
});

test('rejects ratings outside the competitive range', () => {
  assert.throws(() => settleVerifiedRankedMatch(match({ ratingA: 99 })), RangeError);
});
