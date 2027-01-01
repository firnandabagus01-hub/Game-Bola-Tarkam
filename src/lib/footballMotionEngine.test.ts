import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyKickMotion,
  computeDribbleBallAnchor,
  computeFirstTouchBodyPose,
  computeTurnRate,
  evaluateLocomotion,
  planKeeperDistribution,
} from './footballMotionEngine';

test('evaluateLocomotion selects runBack when backpedaling to eliminate moonwalk', () => {
  const res = evaluateLocomotion({
    velX: -3.2,
    velZ: 0,
    facingX: 1,
    facingZ: 0,
    accelSmoothed: 0,
    turnRateRadPerSec: 0,
    hasBall: false,
  });
  assert.equal(res.state, 'backpedal');
  assert.equal(res.clipKey, 'runBack');
  assert.ok(res.playbackSpeed >= 0.72 && res.playbackSpeed <= 1.52);
});

test('evaluateLocomotion detects idle, walk, jog, run, sprint, strafe, accel, decel, and banked turns', () => {
  const idle = evaluateLocomotion({ velX: 0.05, velZ: 0.05, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(idle.state, 'idle');

  const walk = evaluateLocomotion({ velX: 1.8, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(walk.state, 'walk');
  assert.equal(walk.clipKey, 'walk');

  const jog = evaluateLocomotion({ velX: 3.4, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(jog.state, 'jog');

  const run = evaluateLocomotion({ velX: 5.2, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(run.state, 'run');
  assert.equal(run.clipKey, 'run');

  const sprint = evaluateLocomotion({ velX: 7.4, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(sprint.state, 'sprint');
  assert.ok(sprint.targetLeanX > run.targetLeanX);

  const strafe = evaluateLocomotion({ velX: 0, velZ: -3.0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(strafe.state, 'strafe_left');

  const accel = evaluateLocomotion({ velX: 4.5, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 4.0, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(accel.state, 'accel');
  assert.ok(accel.targetLeanX >= 0.24);

  const decel = evaluateLocomotion({ velX: 3.8, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: -4.2, turnRateRadPerSec: 0, hasBall: false });
  assert.equal(decel.state, 'decel');
  assert.ok(decel.targetLeanX < 0);

  const turn = evaluateLocomotion({ velX: 5.0, velZ: 0, facingX: 1, facingZ: 0, accelSmoothed: 0, turnRateRadPerSec: 5.0, hasBall: true });
  assert.equal(turn.state, 'turn');
  assert.ok(turn.targetBankZ < -0.05);
});

test('computeDribbleBallAnchor synchronizes left/right boot offset and sprint push-ahead with stride phase', () => {
  const slowR = computeDribbleBallAnchor(1.5, Math.PI * 0.5, 0.165);
  const slowL = computeDribbleBallAnchor(1.5, -Math.PI * 0.5, 0.165);
  const fast = computeDribbleBallAnchor(7.2, Math.PI * 0.5, 0.165);

  assert.equal(slowR.dominantFoot, 'right');
  assert.equal(slowL.dominantFoot, 'left');
  assert.ok(slowR.lateralOffset > 0 && slowL.lateralOffset < 0);
  assert.ok(fast.forwardOffset > slowR.forwardOffset, 'Sprint dribble should push the ball further ahead into stride');
  assert.ok(fast.forwardOffset >= 0.30 && fast.forwardOffset <= 0.65);
});

test('computeFirstTouchBodyPose cushions chest backward, bends knees on thigh touch, and arches for head', () => {
  const chest = computeFirstTouchBodyPose('chest', 0.5);
  const thigh = computeFirstTouchBodyPose('thigh', 0.5);
  const head = computeFirstTouchBodyPose('head', 0.5);
  const rest = computeFirstTouchBodyPose('chest', 1.0);

  assert.ok(chest.rotX < -0.15);
  assert.ok(thigh.hipOffsetY < -0.03);
  assert.ok(head.hipOffsetY > 0.1);
  assert.ok(Math.abs(rest.rotX) < 1e-6);
});

test('classifyKickMotion separates short pass, long pass, lob pass, power shot, accurate shot, and running shot', () => {
  assert.equal(classifyKickMotion(11, 0.5, false, 2.0).style, 'short_pass');
  assert.equal(classifyKickMotion(19, 1.0, false, 2.0).style, 'long_pass');
  assert.equal(classifyKickMotion(16, 6.0, false, 2.0).style, 'lob_pass');
  assert.equal(classifyKickMotion(26, 2.0, true, 2.5).style, 'power_shot');
  assert.equal(classifyKickMotion(19, 1.5, true, 2.0).style, 'accurate_shot');
  assert.equal(classifyKickMotion(25, 2.0, true, 6.2).style, 'running_shot');
});

test('planKeeperDistribution chooses low throw/roll for nearby open teammates and punt for distant targets', () => {
  const close = planKeeperDistribution(10.5, true);
  assert.equal(close.kind, 'throw_roll');
  assert.ok(close.lift < 2.5);

  const far = planKeeperDistribution(26.0, true);
  assert.equal(far.kind, 'long_punt');
  assert.ok(far.speed > close.speed);

  const pressured = planKeeperDistribution(10.5, false);
  assert.equal(pressured.kind, 'long_punt');
});

test('computeTurnRate handles wrap-around angles safely across -PI/+PI', () => {
  const rate = computeTurnRate(0, -1, 0.2, -0.98, 0.05);
  assert.ok(Number.isFinite(rate) && Math.abs(rate) > 1 && Math.abs(rate) < 10);
  const zeroDt = computeTurnRate(1, 0, 0, 1, 0);
  assert.equal(zeroDt, 0);
});
