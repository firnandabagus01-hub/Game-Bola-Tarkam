import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveFacingDirection } from './playerMovement.js';

describe('resolveFacingDirection', () => {
  it('keeps the player facing actual travel while momentum is still carrying them forward', () => {
    const facing = resolveFacingDirection(5, 0, -1, 0);
    assert.ok(facing);
    assert.ok(facing.x > 0.99);
    assert.ok(Math.abs(facing.z) < 0.001);
  });

  it('uses new movement intent near standstill so the player can turn before accelerating', () => {
    const facing = resolveFacingDirection(0.2, 0, 0, -1);
    assert.ok(facing);
    assert.ok(Math.abs(facing.x) < 0.001);
    assert.ok(facing.z < -0.99);
  });

  it('normalizes diagonal travel and intent', () => {
    const moving = resolveFacingDirection(3, 4, -1, 0);
    assert.ok(moving);
    assert.ok(Math.abs(moving.x - 0.6) < 0.001);
    assert.ok(Math.abs(moving.z - 0.8) < 0.001);
    const stopped = resolveFacingDirection(0, 0, 3, 4);
    assert.ok(stopped);
    assert.ok(Math.abs(stopped.x - 0.6) < 0.001);
    assert.ok(Math.abs(stopped.z - 0.8) < 0.001);
  });

  it('returns null when neither movement nor intent provides a direction', () => {
    assert.equal(resolveFacingDirection(0, 0, 0, 0), null);
    assert.equal(resolveFacingDirection(Number.NaN, 0, 1, 0), null);
  });
});
