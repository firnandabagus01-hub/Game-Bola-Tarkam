import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeFallPose, FALL_STYLES, pickFallStyle } from './fallPhysics.js';

describe('pickFallStyle', () => {
  it('picks forward slides/tumbles from behind, sideways wipeouts from the side, and slorotan from front', () => {
    const behind = pickFallStyle(-0.7, 0);
    assert.ok(behind === 'ndelosor' || behind === 'njungkel');
    const side = pickFallStyle(0.05, 1);
    assert.equal(side, 'gelapan');
    const front = pickFallStyle(0.8, 2);
    assert.equal(front, 'slorotan');
  });
});

describe('computeFallPose', () => {
  it('drops the player hips toward the turf mid-fall and recovers smoothly at progress 1', () => {
    for (const style of FALL_STYLES) {
      const mid = computeFallPose(style, 0.5);
      const end = computeFallPose(style, 1.0);
      assert.ok(mid.hipYOffset < -0.35, `Expected ${style} to drop hips toward turf, got ${mid.hipYOffset}`);
      assert.ok(Math.abs(end.hipYOffset) < 0.01, `Expected ${style} to recover height`);
      assert.ok(Math.abs(end.rotX) < 0.01 && Math.abs(end.rotZ) < 0.01, `Expected ${style} to recover upright`);
    }
  });

  it('produces forward shift for ndelosor and backward skid for slorotan', () => {
    assert.ok(computeFallPose('ndelosor', 0.45).bodyShiftZ > 0.2);
    assert.ok(computeFallPose('slorotan', 0.45).bodyShiftZ < -0.15);
  });

  it('handles non-finite input safely', () => {
    const safe = computeFallPose('ndelosor', Number.NaN);
    assert.equal(safe.hipYOffset, 0);
  });
});

test('somersault recovery starts from the same angle as the impact phase', () => {
  const atBoundary = computeFallPose('njungkel', 0.68);
  const justAfter = computeFallPose('njungkel', 0.680001);
  assert.ok(Math.abs(atBoundary.rotX - justAfter.rotX) < 0.001);
  const recovered = computeFallPose('njungkel', 1);
  assert.ok(Math.abs(recovered.rotX) < 0.001);
});
