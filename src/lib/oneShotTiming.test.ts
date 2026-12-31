import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getOneShotHoldDuration } from './oneShotTiming.js';

describe('getOneShotHoldDuration', () => {
  it('keeps a kick active for most of its authored clip', () => {
    assert.ok(getOneShotHoldDuration('kickR', 0.9, 1.48) > 0.38);
    assert.ok(getOneShotHoldDuration('kickL', 0.9, 1.6) > 0.26);
  });
  it('uses safe bounds for very long and very short clips', () => {
    assert.equal(getOneShotHoldDuration('kickR', 10, 1), 0.95);
    assert.equal(getOneShotHoldDuration('slide', 0.01, 1), 0.18);
  });
  it('rejects invalid clip timing', () => {
    assert.equal(getOneShotHoldDuration('kickR', Number.NaN, 1), 0);
    assert.equal(getOneShotHoldDuration('kickR', 1, 0), 0);
  });
});
