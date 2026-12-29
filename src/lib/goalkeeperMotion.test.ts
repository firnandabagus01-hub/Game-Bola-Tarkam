import test from 'node:test';
import assert from 'node:assert/strict';
import { getGroundedKeeperDiveOffset } from './goalkeeperMotion';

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
