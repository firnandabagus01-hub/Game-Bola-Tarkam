import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCompetitiveRatingChange } from './competitiveRating';

test('equal-rated teams exchange 16 points for a decisive standard-K match', () => {
  assert.deepEqual(
    calculateCompetitiveRatingChange(1200, 1200, 'team-a-win'),
    { teamA: 16, teamB: -16, expectedA: 0.5, expectedB: 0.5 },
  );
});

test('a draw gives no rating change to equal-rated teams', () => {
  const result = calculateCompetitiveRatingChange(1500, 1500, 'draw');
  assert.equal(result.teamA, 0);
  assert.equal(result.teamB, 0);
});

test('an underdog win earns more than a favorite win against the same opponent', () => {
  const underdog = calculateCompetitiveRatingChange(1000, 1600, 'team-a-win');
  const favorite = calculateCompetitiveRatingChange(1600, 1000, 'team-a-win');
  assert.ok(underdog.teamA > favorite.teamA);
  assert.equal(underdog.teamA + underdog.teamB, 0);
});

test('a favorite loses rating after drawing with a lower-rated opponent', () => {
  const result = calculateCompetitiveRatingChange(1800, 1200, 'draw');
  assert.ok(result.teamA < 0);
  assert.ok(result.teamB > 0);
});

test('swapping teams and outcome preserves the exact opposite update', () => {
  const forward = calculateCompetitiveRatingChange(1340, 1510, 'team-a-win');
  const reverse = calculateCompetitiveRatingChange(1510, 1340, 'team-b-win');
  assert.equal(forward.teamA, reverse.teamB);
  assert.equal(forward.teamB, reverse.teamA);
});

test('rejects ratings outside the supported range and non-integer ratings', () => {
  assert.throws(() => calculateCompetitiveRatingChange(99, 1200, 'draw'), RangeError);
  assert.throws(() => calculateCompetitiveRatingChange(1200.5, 1200, 'draw'), RangeError);
  assert.throws(() => calculateCompetitiveRatingChange(3001, 1200, 'draw'), RangeError);
});

test('rejects invalid K-factors', () => {
  assert.throws(() => calculateCompetitiveRatingChange(1200, 1200, 'draw', 7), RangeError);
  assert.throws(() => calculateCompetitiveRatingChange(1200, 1200, 'draw', 65), RangeError);
});
