import test from 'node:test';
import assert from 'node:assert/strict';
import { getDribbleDistanceDelta } from './dribbleDistance';

test('same player movement contributes the real ground distance', () => {
  assert.equal(getDribbleDistanceDelta(2, 2, 0, 0, 3, 4, true), 5);
});

test('switching controlled players never adds the gap between their positions', () => {
  assert.equal(getDribbleDistanceDelta(2, 7, -20, 0, 20, 0, true), 0);
});

test('standing, losing possession and invalid coordinates add no dribble distance', () => {
  assert.equal(getDribbleDistanceDelta(2, 2, 0, 0, 3, 4, false), 0);
  assert.equal(getDribbleDistanceDelta(2, 2, Number.NaN, 0, 3, 4, true), 0);
});
