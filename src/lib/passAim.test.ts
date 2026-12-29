import test from 'node:test';
import assert from 'node:assert/strict';
import { screenSwipeToPitchAim } from './passAim';

test('screen-right maps to positive pitch X', () => assert.deepEqual(screenSwipeToPitchAim(100, 0), { x: 1, z: 0 }));
test('screen-left maps to negative pitch X', () => assert.deepEqual(screenSwipeToPitchAim(-100, 0), { x: -1, z: 0 }));
test('screen-up maps away from the camera on negative Z', () => assert.deepEqual(screenSwipeToPitchAim(0, -100), { x: 0, z: -1 }));
test('screen-down maps toward the camera on positive Z', () => assert.deepEqual(screenSwipeToPitchAim(0, 100), { x: 0, z: 1 }));
test('diagonal swipes are normalized', () => {
  const aim = screenSwipeToPitchAim(3, -4);
  assert.ok(Math.abs(Math.hypot(aim.x, aim.z) - 1) < 1e-12);
  assert.ok(aim.x > 0 && aim.z < 0);
});
test('near-zero swipe produces no aim', () => assert.deepEqual(screenSwipeToPitchAim(0, 0), { x: 0, z: 0 }));

import { getThroughGestureMode } from './passAim';

test('tap selects a ground through pass', () => assert.equal(getThroughGestureMode(0, 100), 'ground'));
test('a directional swipe selects an accurate ground lead pass', () => assert.equal(getThroughGestureMode(64, 180), 'accurate'));
test('hold then swipe selects a lofted through pass', () => assert.equal(getThroughGestureMode(64, 420), 'lob'));
test('a long hold without a swipe remains a ground pass', () => assert.equal(getThroughGestureMode(12, 500), 'ground'));
test('invalid gesture measurements safely fall back to ground', () => assert.equal(getThroughGestureMode(Number.NaN, 500), 'ground'));


test('camera-relative swipe follows the rotated pitch view instead of fixed screen axes', () => {
  const basis = { rightX: 0, rightZ: -1, upX: 1, upZ: 0 };
  assert.deepEqual(screenSwipeToPitchAim(100, 0, basis), { x: 0, z: -1 });
  assert.deepEqual(screenSwipeToPitchAim(0, -100, basis), { x: 1, z: 0 });
});

test('invalid swipe values safely produce no aim', () => {
  assert.deepEqual(screenSwipeToPitchAim(Number.NaN, 10), { x: 0, z: 0 });
});
