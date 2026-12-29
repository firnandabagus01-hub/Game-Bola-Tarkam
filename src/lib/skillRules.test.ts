import test from 'node:test';
import assert from 'node:assert/strict';
import { canPerformBicycleKick, BICYCLE_KICK_MIN_BALL_HEIGHT, BICYCLE_KICK_MAX_DISTANCE } from './skillRules';

test('bicycle kick requires an airborne ball within playing reach', () => {
  assert.equal(canPerformBicycleKick(BICYCLE_KICK_MIN_BALL_HEIGHT, 1.2), true);
  assert.equal(canPerformBicycleKick(0.19, 1.2), false);
  assert.equal(canPerformBicycleKick(1.1, BICYCLE_KICK_MAX_DISTANCE + 0.1), false);
});

test('invalid aerial-kick measurements are rejected', () => {
  assert.equal(canPerformBicycleKick(Number.NaN, 1), false);
  assert.equal(canPerformBicycleKick(1, Number.POSITIVE_INFINITY), false);
  assert.equal(canPerformBicycleKick(1, -0.1), false);
});
