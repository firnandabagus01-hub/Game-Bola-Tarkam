import test from 'node:test';
import assert from 'node:assert/strict';
import { computeActiveOffBallOffset, evaluateTeammateCallForBall } from './offBallMovement';

test('open outfield teammate ahead with clear lane calls for a pass', () => {
  assert.equal(
    evaluateTeammateCallForBall({
      isSameTeamAttacking: true,
      isBallCarrier: false,
      isKeeper: false,
      isAvailable: true,
      distanceToCarrier: 10.5,
      forwardGain: 6.2,
      nearestOpponentDist: 4.5,
      laneBlocked: false,
    }),
    true
  );
});

test('teammate stops calling when marked tightly, blocked, keeper, or carrying ball', () => {
  assert.equal(
    evaluateTeammateCallForBall({
      isSameTeamAttacking: true,
      isBallCarrier: false,
      isKeeper: false,
      isAvailable: true,
      distanceToCarrier: 10.5,
      forwardGain: 6.2,
      nearestOpponentDist: 1.5,
      laneBlocked: false,
    }),
    false
  );
  assert.equal(
    evaluateTeammateCallForBall({
      isSameTeamAttacking: true,
      isBallCarrier: false,
      isKeeper: false,
      isAvailable: true,
      distanceToCarrier: 10.5,
      forwardGain: 6.2,
      nearestOpponentDist: 4.5,
      laneBlocked: true,
    }),
    false
  );
  assert.equal(
    evaluateTeammateCallForBall({
      isSameTeamAttacking: true,
      isBallCarrier: false,
      isKeeper: true,
      isAvailable: true,
      distanceToCarrier: 10.5,
      forwardGain: 6.2,
      nearestOpponentDist: 6.5,
      laneBlocked: false,
    }),
    false
  );
});

test('active off-ball offset shifts sideways when lane is blocked and peels away from marker', () => {
  const blocked = computeActiveOffBallOffset({
    role: 'STRIKER',
    attackDir: 1,
    time: 1.2,
    playerId: 3,
    playerX: 4,
    playerZ: 0,
    carrierX: -5,
    carrierZ: 0,
    nearestOppX: 2.5,
    nearestOppZ: 0.4,
    nearestOppDist: 1.6,
    laneBlocked: true,
  });
  assert.equal(blocked.urgentRun, true);
  assert.ok(Math.hypot(blocked.dx, blocked.dz) > 2.5);
});


test('combined off-ball cues stay within the maximum target offset', () => {
  const offset = computeActiveOffBallOffset({
    role: 'STRIKER',
    attackDir: 1,
    time: 1.2,
    playerId: 3,
    playerX: 4,
    playerZ: 0,
    carrierX: -5,
    carrierZ: 0,
    nearestOppX: 2.5,
    nearestOppZ: 0.4,
    nearestOppDist: 0.1,
    laneBlocked: true,
  });
  assert.ok(Math.hypot(offset.dx, offset.dz) <= 5.2 + 1e-9);
  assert.equal(offset.urgentRun, true);
});

test('invalid off-ball movement coordinates safely return no offset', () => {
  const offset = computeActiveOffBallOffset({
    role: 'WINGER',
    attackDir: 1,
    time: Number.NaN,
    playerId: 3,
    playerX: 4,
    playerZ: 0,
    carrierX: -5,
    carrierZ: 0,
    nearestOppX: 2.5,
    nearestOppZ: 0.4,
    nearestOppDist: 1.6,
    laneBlocked: true,
  });
  assert.deepEqual(offset, { dx: 0, dz: 0, urgentRun: false });
});
