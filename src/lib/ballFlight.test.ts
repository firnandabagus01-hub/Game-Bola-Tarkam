import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_GRAVITY, getBallHeightAtTime, getBallTimeToHeight, predictAirBallPosition } from './ballFlight';

test('airborne ball flight uses standard pitch gravity', () => {
  assert.equal(BALL_GRAVITY, 9.81);
});

test('same-height launch returns the full up-and-down flight time', () => {
  const time = getBallTimeToHeight(0.19, 5, 0.19);
  assert.ok(time !== null);
  assert.ok(Math.abs(time - (10 / BALL_GRAVITY)) < 1e-12);
});

test('descending ball reaches a lower interception height at the expected time', () => {
  const time = getBallTimeToHeight(2.02, 3.9, 0.45);
  assert.ok(time !== null && time > 1.0 && time < 1.2);
});

test('already descending ball returns its positive remaining time', () => {
  const time = getBallTimeToHeight(0.5, -3, 0.2);
  assert.ok(time !== null && time > 0 && time < 0.2);
});

test('unreachable heights and invalid values are rejected', () => {
  assert.equal(getBallTimeToHeight(0, 1, 2), null);
  assert.equal(getBallTimeToHeight(Number.NaN, 1, 0), null);
  assert.equal(getBallTimeToHeight(1, 1, 0, 0), null);
});


test('goalkeeper can project the ball height at the interception line', () => {
  const height = getBallHeightAtTime(2.4, 1.2, 0.4);
  assert.ok(height !== null);
  assert.ok(Math.abs(height - (2.4 + 1.2 * 0.4 - 0.5 * BALL_GRAVITY * 0.16)) < 1e-12);
});

test('height projection rejects invalid time and gravity', () => {
  assert.equal(getBallHeightAtTime(1, 2, -0.1), null);
  assert.equal(getBallHeightAtTime(1, 2, 0.1, 0), null);
});


test('airborne prediction follows gravity and quadratic air drag', () => {
  const result = predictAirBallPosition(0, 2, 0, 12, 3, 0, 0.5);
  assert.ok(result.x > 4.5 && result.x < 6);
  assert.ok(result.vx > 0 && result.vx < 12);
  assert.ok(Math.abs(result.vy - (3 - BALL_GRAVITY * 0.5)) < 1e-9);
});

test('airborne prediction includes spin and bounds invalid horizons', () => {
  const straight = predictAirBallPosition(0, 2, 0, 12, 2, 0, 0.5);
  const curved = predictAirBallPosition(0, 2, 0, 12, 2, 0, 0.5, 0, 8, 0);
  assert.notEqual(curved.z, straight.z);
  assert.deepEqual(
    predictAirBallPosition(0, 2, 0, 12, 2, 0, Number.POSITIVE_INFINITY),
    predictAirBallPosition(0, 2, 0, 12, 2, 0, 0),
  );
});


test('full ball trajectory transitions from flight into an uneven-pitch bounce and roll', async () => {
  const { predictBallTrajectoryPosition } = await import('./ballFlight');
  const result = predictBallTrajectoryPosition(0, 0.7, 0, 8, -2, 0, 0.8);
  assert.ok(result.y !== undefined && result.y >= 0.12);
  assert.ok(result.vx > 0 && result.vx < 8);
  assert.ok(Number.isFinite(result.x));
});

test('full ball trajectory keeps ground contact stable after settling', async () => {
  const { predictBallTrajectoryPosition } = await import('./ballFlight');
  const result = predictBallTrajectoryPosition(0, 0.25, 0, 4, 0, 0, 1.2);
  assert.equal(result.y, 0.12);
  assert.ok(result.vx < 4);
});
