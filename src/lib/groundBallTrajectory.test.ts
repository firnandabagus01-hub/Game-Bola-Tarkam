import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSurfaceGroundDrag,
  predictGroundBallFlightTime,
  predictGroundBallPosition,
} from './groundBallTrajectory';

test('surface drag is deterministic and remains inside the pitch profile range', () => {
  const first = getSurfaceGroundDrag(7.25, -4.5);
  const second = getSurfaceGroundDrag(7.25, -4.5);
  assert.equal(first, second);
  assert.ok(first >= 1.18 && first <= 1.38);
});

test('position prediction does not move the ball when elapsed time is zero', () => {
  assert.deepEqual(predictGroundBallPosition(2, -3, 8, 4, 0), {
    x: 2, z: -3, vx: 8, vz: 4,
  });
});

test('rolling prediction advances the ball and reduces its velocity', () => {
  const result = predictGroundBallPosition(0, 0, 10, 0, 0.5);
  assert.ok(result.x > 0 && result.x < 5);
  assert.ok(result.vx > 0 && result.vx < 10);
  assert.equal(result.vz, 0);
});

test('flight time increases with target distance along the same path', () => {
  const shortPass = predictGroundBallFlightTime(0, 0, 1, 0, 18, 5);
  const longPass = predictGroundBallFlightTime(0, 0, 1, 0, 18, 9);
  assert.ok(shortPass >= 0.06);
  assert.ok(longPass > shortPass && longPass < 1.8);
});

test('unreachable distance is capped at the prediction horizon', () => {
  assert.equal(predictGroundBallFlightTime(0, 0, 1, 0, 0.2, 100), 1.8);
});

test('ground position prediction safely bounds infinite time and invalid values', () => {
  const capped = predictGroundBallPosition(0, 0, 1, 0, Number.POSITIVE_INFINITY);
  assert.deepEqual(capped, { x: 0, z: 0, vx: 1, vz: 0 });
  const invalid = predictGroundBallPosition(Number.NaN, 0, 1, 0, Number.NaN);
  assert.deepEqual(invalid, { x: 0, z: 0, vx: 1, vz: 0 });
});

test('flight-time prediction rejects invalid inputs and caps infinite horizons', () => {
  assert.equal(predictGroundBallFlightTime(0, 0, 1, 0, 18, 100, Number.POSITIVE_INFINITY), 1.8);
  assert.equal(predictGroundBallFlightTime(0, 0, 1, 0, 18, 100, 25), 10);
  assert.equal(predictGroundBallFlightTime(0, 0, 1, 0, 18, 100, -4), 0);
  assert.equal(predictGroundBallFlightTime(0, 0, Number.NaN, 0, 18, 5), 1.8);
  assert.equal(predictGroundBallFlightTime(0, 0, 1, 0, 18, Number.NaN), 1.8);
});

test('surface drag has a finite neutral fallback for invalid coordinates', () => {
  assert.equal(getSurfaceGroundDrag(Number.NaN, 0), 1.28);
  assert.equal(getSurfaceGroundDrag(0, Number.POSITIVE_INFINITY), 1.28);
});
