import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlayerSeparationCorrection } from './playerCollision';

test('players at the exact same position separate in a stable two-dimensional direction', () => {
  const first = getPlayerSeparationCorrection(0, 0, 0, 0, 2, 7);
  const second = getPlayerSeparationCorrection(0, 0, 0, 0, 2, 7);
  assert.deepEqual(first, second);
  assert.ok(first);
  assert.ok(Math.abs(first.aDx) + Math.abs(first.aDz) > 0);
  assert.ok(Math.abs(first.bDx) + Math.abs(first.bDz) > 0);
  assert.ok(Math.abs(first.aDx) + Math.abs(first.bDx) > 0.01);
  assert.ok(Math.abs(first.aDz) + Math.abs(first.bDz) > 0.01);
});

test('separation is symmetric when pair order is reversed', () => {
  const forward = getPlayerSeparationCorrection(1, 2, 1, 2, 2, 7);
  const reverse = getPlayerSeparationCorrection(1, 2, 1, 2, 7, 2);
  assert.ok(forward && reverse);
  assert.ok(Math.abs(forward.aDx - reverse.bDx) < 1e-9);
  assert.ok(Math.abs(forward.aDz - reverse.bDz) < 1e-9);
  assert.ok(Math.abs(forward.bDx - reverse.aDx) < 1e-9);
  assert.ok(Math.abs(forward.bDz - reverse.aDz) < 1e-9);
});

test('nearby players receive equal and opposite corrections', () => {
  const correction = getPlayerSeparationCorrection(0, 0, 0.5, 0.2, 1, 2);
  assert.ok(correction);
  assert.ok(Math.abs(correction.aDx + correction.bDx) < 1e-9);
  assert.ok(Math.abs(correction.aDz + correction.bDz) < 1e-9);
});

test('players already far enough apart are not moved', () => {
  assert.equal(getPlayerSeparationCorrection(0, 0, 1, 0, 1, 2), null);
});

test('invalid coordinates and invalid radii are safely ignored', () => {
  assert.equal(getPlayerSeparationCorrection(Number.NaN, 0, 0, 0, 1, 2), null);
  assert.equal(getPlayerSeparationCorrection(0, 0, 0, 0, 1, 2, Number.NaN), null);
  assert.equal(getPlayerSeparationCorrection(0, 0, 0, 0, 1, 2, -1), null);
});

import { getTackleImpactImpulse } from './playerCollision.js';

test('tackle recoil scales with contact speed instead of using one fixed force', () => {
  const soft = getTackleImpactImpulse(4);
  const committed = getTackleImpactImpulse(14);
  const hard = getTackleImpactImpulse(24);
  assert.ok(soft.horizontal < committed.horizontal);
  assert.ok(committed.horizontal < hard.horizontal);
  assert.ok(soft.vertical < committed.vertical);
  assert.ok(committed.vertical < hard.vertical);
});

test('tackle recoil remains bounded and safely ignores invalid speeds', () => {
  const max = getTackleImpactImpulse(1000);
  assert.equal(max.horizontal, 6.2);
  assert.equal(max.vertical, 0.78);
  assert.deepEqual(getTackleImpactImpulse(Number.NaN), { horizontal: 0, vertical: 0 });
  assert.deepEqual(getTackleImpactImpulse(-2), { horizontal: 0, vertical: 0 });
});
