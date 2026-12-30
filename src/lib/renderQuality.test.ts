import test from 'node:test';
import assert from 'node:assert/strict';
import { getRenderQualityProfile } from './renderQuality';

test('landscape phones with coarse pointer use mobile GPU settings regardless of width', () => {
  const profile = getRenderQualityProfile({ isSoftwareGl: false, viewportWidth: 914, devicePixelRatio: 2.625, isCoarsePointer: true });
  assert.equal(profile.isCompactViewport, true);
  assert.equal(profile.antialias, false);
  assert.equal(profile.maxPixelRatio, 1.25);
  assert.equal(profile.minPixelRatio, 0.78);
});
test('desktop retains antialiasing and higher render resolution', () => {
  const profile = getRenderQualityProfile({ isSoftwareGl: false, viewportWidth: 1440, devicePixelRatio: 2, isCoarsePointer: false });
  assert.equal(profile.isCompactViewport, false);
  assert.equal(profile.antialias, true);
  assert.equal(profile.maxPixelRatio, 1.5);
  assert.equal(profile.minPixelRatio, 0.9);
});
test('software rendering is capped and antialiasing remains disabled', () => {
  const profile = getRenderQualityProfile({ isSoftwareGl: true, viewportWidth: 914, devicePixelRatio: 1, isCoarsePointer: true });
  assert.equal(profile.antialias, false);
  assert.equal(profile.maxPixelRatio, 0.9);
  assert.equal(profile.minPixelRatio, 0.65);
});
test('invalid device pixel ratio falls back safely', () => {
  const profile = getRenderQualityProfile({ isSoftwareGl: false, viewportWidth: 390, devicePixelRatio: Number.NaN, isCoarsePointer: true });
  assert.equal(profile.maxPixelRatio, 1);
  assert.equal(profile.minPixelRatio, 0.78);
});
