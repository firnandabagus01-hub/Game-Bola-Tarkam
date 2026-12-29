import test from 'node:test';
import assert from 'node:assert/strict';
import { getGroundedKeeperDiveOffset, getKeeperDiveBodyRoll, getKeeperDiveLateralOffset, shouldGoalkeeperDiveAtShot } from './goalkeeperMotion';

test('keeper dive compresses toward the pitch instead of lifting the torso', () => {
  for (const extension of [0, 0.1, 0.5, 1]) {
    for (const reach of [0, 0.5, 1]) {
      assert.ok(getGroundedKeeperDiveOffset(extension, reach) <= 0);
    }
  }
});

test('keeper torso returns to rest at the start and end of the dive', () => {
  assert.equal(getGroundedKeeperDiveOffset(0, 1), 0);
  assert.equal(getGroundedKeeperDiveOffset(1e-9, 0.4) < 0, true);
});

test('higher saves do not lift the keeper root', () => {
  assert.ok(getGroundedKeeperDiveOffset(1, 1) < getGroundedKeeperDiveOffset(1, 0));
});

test('invalid animation inputs safely fall back to a grounded neutral pose', () => {
  assert.equal(getGroundedKeeperDiveOffset(Number.NaN, Number.POSITIVE_INFINITY), 0);
  assert.ok(getGroundedKeeperDiveOffset(2, -1) <= 0);
});

test('fallback rig uses a separately bounded, lower body compression', () => {
  assert.ok(getGroundedKeeperDiveOffset(1, 1, 0.035, 0.015) < 0);
  assert.ok(getGroundedKeeperDiveOffset(1, 1, 0.035, 0.015) > getGroundedKeeperDiveOffset(1, 1));
});

 
test('keeper dives deterministically for fast shots outside standing reach', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.42, lateralOffset: 2.1, ballHeight: 0.8, planarSpeed: 18 }), true);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.42, lateralOffset: 0.5, ballHeight: 0.8, planarSpeed: 18 }), false);
});

test('keeper reacts to high shots with a smaller lateral reach threshold', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.5, lateralOffset: 0.9, ballHeight: 2.1, planarSpeed: 22 }), true);
});

test('keeper does not waste a dive on slow, distant, or out-of-mouth shots', () => {
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 1.2, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 18 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.4, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 5 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: 0.4, lateralOffset: 4.8, ballHeight: 0.8, planarSpeed: 18 }), false);
  assert.equal(shouldGoalkeeperDiveAtShot({ timeToGoalLine: Number.NaN, lateralOffset: 2.0, ballHeight: 0.8, planarSpeed: 18 }), false);
});


test('keeper dive travels sideways instead of hinging heavily over planted feet', () => {
  assert.equal(getKeeperDiveLateralOffset(0, 0, 1), 0);
  assert.ok(getKeeperDiveLateralOffset(0.5, 0, 1) > 0.3);
  assert.ok(getKeeperDiveLateralOffset(1, 0, 1) > 0.7);
  assert.ok(getKeeperDiveLateralOffset(1, 0, -1) < -0.7);
});

test('keeper lateral travel settles smoothly during recovery', () => {
  assert.ok(getKeeperDiveLateralOffset(0, 1, 1) > 0.7);
  assert.equal(getKeeperDiveLateralOffset(0, 0, 1), 0);
});

test('keeper dive roll stays athletic and returns to neutral', () => {
  assert.equal(getKeeperDiveBodyRoll(0, 0, 1), 0);
  assert.ok(Math.abs(getKeeperDiveBodyRoll(0.5, 0, 1)) <= 0.34);
  assert.equal(getKeeperDiveBodyRoll(1, 0, 1), 0);
  assert.ok(Math.abs(getKeeperDiveBodyRoll(0, 1, 1)) <= 0.1);
});
