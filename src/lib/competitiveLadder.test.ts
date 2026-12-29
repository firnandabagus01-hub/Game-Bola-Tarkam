import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCompetitiveDivision,
  getMatchmakingRatingWindow,
  rankCompetitiveStandings,
} from './competitiveLadder';

test('maps every rating boundary to the expected division', () => {
  assert.equal(getCompetitiveDivision(100), 'Bronze');
  assert.equal(getCompetitiveDivision(799), 'Bronze');
  assert.equal(getCompetitiveDivision(800), 'Silver');
  assert.equal(getCompetitiveDivision(1100), 'Gold');
  assert.equal(getCompetitiveDivision(1400), 'Platinum');
  assert.equal(getCompetitiveDivision(1700), 'Diamond');
  assert.equal(getCompetitiveDivision(2000), 'Elite');
  assert.equal(getCompetitiveDivision(2300), 'Legend');
  assert.equal(getCompetitiveDivision(3000), 'Legend');
});

test('rejects ratings outside the supported range', () => {
  assert.throws(() => getCompetitiveDivision(99), RangeError);
  assert.throws(() => getCompetitiveDivision(3001), RangeError);
  assert.throws(() => getCompetitiveDivision(1200.5), RangeError);
});

test('starts matchmaking with a narrow rating window', () => {
  assert.deepEqual(getMatchmakingRatingWindow(1200, 0), {
    minRating: 1100,
    maxRating: 1300,
  });
});

test('widens matchmaking window in timed steps and caps its range', () => {
  assert.deepEqual(getMatchmakingRatingWindow(1200, 20), {
    minRating: 1000,
    maxRating: 1400,
  });
  assert.deepEqual(getMatchmakingRatingWindow(1200, 120), {
    minRating: 700,
    maxRating: 1700,
  });
});

test('clamps matchmaking bounds at minimum and maximum ratings', () => {
  assert.deepEqual(getMatchmakingRatingWindow(150, 0), {
    minRating: 100,
    maxRating: 250,
  });
  assert.deepEqual(getMatchmakingRatingWindow(2950, 0), {
    minRating: 2850,
    maxRating: 3000,
  });
});

test('rejects invalid queue time and expansion configuration', () => {
  assert.throws(() => getMatchmakingRatingWindow(1200, -1), RangeError);
  assert.throws(() => getMatchmakingRatingWindow(1200, 10, 200, 0), RangeError);
  assert.throws(() => getMatchmakingRatingWindow(1200, 10, 200, 10, 50, 100), RangeError);
});

test('ranks by rating, then wins, goal difference, and stable player ID', () => {
  const input = [
    { playerId: 'z', displayName: 'Zed', rating: 1500, wins: 8, goalDifference: 10 },
    { playerId: 'b', displayName: 'Bee', rating: 1600, wins: 4, goalDifference: 2 },
    { playerId: 'c', displayName: 'Cee', rating: 1500, wins: 8, goalDifference: 12 },
    { playerId: 'a', displayName: 'Aye', rating: 1500, wins: 8, goalDifference: 12 },
  ];
  const ranked = rankCompetitiveStandings(input);
  assert.deepEqual(ranked.map((entry) => entry.playerId), ['b', 'a', 'c', 'z']);
  assert.equal(input[0].playerId, 'z', 'input order must not be mutated');
});

test('rejects duplicate IDs and invalid leaderboard data', () => {
  const entry = { playerId: 'same', displayName: 'Player', rating: 1200, wins: 1, goalDifference: 0 };
  assert.throws(() => rankCompetitiveStandings([entry, entry]), TypeError);
  assert.throws(() => rankCompetitiveStandings([{ ...entry, rating: 99 }]), TypeError);
  assert.throws(() => rankCompetitiveStandings([{ ...entry, wins: -1 }]), TypeError);
});
