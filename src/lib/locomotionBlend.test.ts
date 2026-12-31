import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getLocomotionBlend } from './locomotionBlend.js';
describe('getLocomotionBlend', () => {
  it('keeps a stationary player in idle', () => assert.deepEqual(getLocomotionBlend(0), { idle: 1, walk: 0, run: 0 }));
  it('blends continuously from idle into walking', () => {
    const a = getLocomotionBlend(0.7), b = getLocomotionBlend(0.71);
    assert.ok(a.idle > b.idle && a.walk < b.walk);
    assert.ok(Math.abs(b.idle + b.walk + b.run - 1) < 1e-9);
  });
  it('blends continuously from walking into running', () => {
    const a = getLocomotionBlend(4.0), b = getLocomotionBlend(4.01);
    assert.ok(a.walk > b.walk && a.run < b.run);
    assert.ok(Math.abs(b.idle + b.walk + b.run - 1) < 1e-9);
  });
  it('returns safe idle weights for invalid speeds', () => {
    assert.deepEqual(getLocomotionBlend(Number.NaN), { idle: 1, walk: 0, run: 0 });
    assert.deepEqual(getLocomotionBlend(Number.POSITIVE_INFINITY), { idle: 1, walk: 0, run: 0 });
  });
});
