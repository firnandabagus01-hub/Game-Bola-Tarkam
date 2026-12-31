import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPassAimMinDot,
  isPassTargetInAimCone,
  isPassTargetInWideFallbackCone,
  isAvailableToReceive,
  shouldLoftThroughPass,
  shouldLoftStandardPass,
} from './passTargeting';

test('normal passes require a deliberate forward passing lane', () => {
  assert.equal(getPassAimMinDot(), 0.46);
  assert.equal(isPassTargetInAimCone(0.8), true);
  assert.equal(isPassTargetInAimCone(0.45), false);
});

test('through passes allow a slightly wider lead lane without accepting sideways targets', () => {
  assert.equal(getPassAimMinDot(true), 0.36);
  assert.equal(isPassTargetInAimCone(0.4, true), true);
  assert.equal(isPassTargetInAimCone(0.2, true), false);
});

test('wide fallback cone accepts open diagonal teammates without blindly kicking backwards', () => {
  assert.equal(isPassTargetInWideFallbackCone(0.25), true);
  assert.equal(isPassTargetInWideFallbackCone(-0.2), false);
  assert.equal(isPassTargetInWideFallbackCone(Number.NaN), false);
});

test('invalid alignment values never select a pass receiver', () => {
  assert.equal(isPassTargetInAimCone(Number.NaN), false);
  assert.equal(isPassTargetInAimCone(Number.POSITIVE_INFINITY), false);
});

test('a pass receiver must be free to move and not locked in a slide', () => {
  assert.equal(isAvailableToReceive(0, 0), true);
  assert.equal(isAvailableToReceive(0.2, 0), false);
  assert.equal(isAvailableToReceive(0, 0.3), false);
  assert.equal(isAvailableToReceive(Number.NaN, 0), false);
});


test('blocked standard through-ball lanes automatically lift over defenders', () => {
  assert.equal(shouldLoftThroughPass(false, false, true), true);
  assert.equal(shouldLoftThroughPass(false, false, false), false);
});

test('accurate through balls stay grounded unless a lob is explicitly requested', () => {
  assert.equal(shouldLoftThroughPass(false, true, true), false);
  assert.equal(shouldLoftThroughPass(true, true, true), true);
});

test('standard pass height respects explicit low and lob input before auto-loft', () => {
  assert.equal(shouldLoftStandardPass(30, true, true, true), false);
  assert.equal(shouldLoftStandardPass(10, false, true, false), true);
  assert.equal(shouldLoftStandardPass(10, true, false, false), true);
  assert.equal(shouldLoftStandardPass(22, false, false, false), true);
  assert.equal(shouldLoftStandardPass(10, false, false, false), false);
});

test('invalid standard pass distance does not trigger automatic loft', () => {
  assert.equal(shouldLoftStandardPass(Number.NaN, false), false);
});
