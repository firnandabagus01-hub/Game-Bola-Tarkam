import test from 'node:test';
import assert from 'node:assert/strict';
import { limitTeammateSpacingOffset, MAX_TEAMMATE_SPACING_OFFSET } from './teammateSpacing';

test('teammate spacing leaves small corrections unchanged', () => {
  assert.deepEqual(limitTeammateSpacingOffset(1.2, -0.8), { x: 1.2, z: -0.8 });
});

test('teammate spacing caps accumulated repulsion without changing direction', () => {
  const result = limitTeammateSpacingOffset(10, 10);
  assert.ok(Math.abs(Math.hypot(result.x, result.z) - MAX_TEAMMATE_SPACING_OFFSET) < 1e-9);
  assert.ok(result.x > 0 && result.z > 0);
  assert.ok(Math.abs(result.x - result.z) < 1e-9);
});

test('invalid teammate spacing values return a neutral correction', () => {
  assert.deepEqual(limitTeammateSpacingOffset(Number.NaN, 2), { x: 0, z: 0 });
  assert.deepEqual(limitTeammateSpacingOffset(2, 3, Number.POSITIVE_INFINITY), { x: 0, z: 0 });
});
