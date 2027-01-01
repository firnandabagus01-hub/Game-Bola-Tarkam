import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAnimationRigCompatibility, canonicalHumanoidBone } from './characterAnimationRetarget';

test('canonicalizes common Mixamo and Bip02 humanoid names', () => {
  assert.equal(canonicalHumanoidBone('mixamorigHips'), 'hips');
  assert.equal(canonicalHumanoidBone('Bip02 Pelvis'), 'hips');
  assert.equal(canonicalHumanoidBone('mixamorigLeftForeArm'), 'leftforearm');
  assert.equal(canonicalHumanoidBone('Bip02 R UpperArm'), 'rightupperarm');
  assert.equal(canonicalHumanoidBone('mixamorigRightFoot'), 'rightfoot');
});

test('reports compatible body joints without claiming a retarget has happened', () => {
  const result = auditAnimationRigCompatibility(
    'legacy',
    ['mixamorigHips', 'mixamorigSpine', 'mixamorigLeftArm', 'mixamorigRightArm'],
    ['Bip02 Pelvis', 'Bip02 Spine', 'Bip02 L UpperArm', 'Bip02 R UpperArm', 'Bip02 Head'],
    12,
  );
  assert.equal(result.matchedBones, 4);
  assert.equal(result.targetBones, 5);
  assert.deepEqual(result.unmatchedTarget, ['Bip02 Head']);
  assert.equal(result.sourceAnimations, 12);
});
