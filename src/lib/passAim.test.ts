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
