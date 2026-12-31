import test from 'node:test';
import assert from 'node:assert/strict';
import { getFirstTouchSettleHeight } from './firstTouch';

test('chest touch starts at contact height and settles smoothly to the ground', () => {
  assert.equal(getFirstTouchSettleHeight(1.3, 0, 0.42), 1.3);
  assert.ok(getFirstTouchSettleHeight(1.3, 0.21, 0.42) < 1.3);
  assert.equal(getFirstTouchSettleHeight(1.3, 0.42, 0.42), 0.25);
});

test('thigh touch settles from a lower contact height than chest touch', () => {
  assert.ok(getFirstTouchSettleHeight(0.8, 0, 0.3) < getFirstTouchSettleHeight(1.3, 0, 0.42));
  assert.equal(getFirstTouchSettleHeight(0.8, 0.3, 0.3), 0.25);
});

test('settle progress is clamped and invalid values fail safely', () => {
  assert.equal(getFirstTouchSettleHeight(1.2, -1, 0.3), 1.2);
  assert.equal(getFirstTouchSettleHeight(1.2, 1, 0.3), 0.25);
  assert.equal(getFirstTouchSettleHeight(Number.NaN, 0.1, 0.3), 0.25);
  assert.equal(getFirstTouchSettleHeight(1.2, 0.1, 0), 0.25);
});
